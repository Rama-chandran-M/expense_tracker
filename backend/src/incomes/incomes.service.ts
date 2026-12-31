import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { FilterQuery, Model, Types } from 'mongoose';
import {
  Income,
  IncomeDocument,
  IncomeFrequency,
} from './schemas/income.schema';
import {
  IncomeSource,
  IncomeSourceDocument,
} from './schemas/income-source.schema';
import { CreateIncomeDto } from './dto/create-income.dto';
import { UpdateIncomeDto } from './dto/update-income.dto';
import { QueryIncomesDto } from './dto/query-incomes.dto';
import { IncomeSummaryQueryDto } from './dto/income-summary-query.dto';
import {
  ExpensePeriod,
  getPeriodRange,
  parseIsoDate,
} from '../common/date-range.util';

export interface IncomeSourceSummaryItem {
  id: string;
  name: string;
  color: string;
  icon: string;
}

export interface IncomeResponse {
  id: string;
  title: string;
  amount: number;
  incomeDate: string;
  frequency: IncomeFrequency;
  notes: string | null;
  sourceId: string;
  source: IncomeSourceSummaryItem | null;
  userId: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface IncomeSourceBreakdownItem {
  sourceId: string;
  sourceName: string;
  color: string;
  icon: string;
  total: number;
  count: number;
  percentage: number;
}

export interface IncomeTimelinePoint {
  key: string;
  label: string;
  total: number;
  count: number;
}

export interface IncomeSummaryResponse {
  period: ExpensePeriod;
  range: {
    startDate: string;
    endDate: string;
    label: string;
  };
  totalAmount: number;
  incomeCount: number;
  averageIncome: number;
  previousPeriodTotal: number;
  recurringTotal: number;
  oneTimeTotal: number;
  bySource: IncomeSourceBreakdownItem[];
  timeline: IncomeTimelinePoint[];
}

function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

@Injectable()
export class IncomesService {
  constructor(
    @InjectModel(Income.name)
    private readonly incomeModel: Model<IncomeDocument>,
    @InjectModel(IncomeSource.name)
    private readonly sourceModel: Model<IncomeSourceDocument>,
  ) {}

  async create(
    userId: string,
    dto: CreateIncomeDto,
  ): Promise<IncomeResponse> {
    this.validateCalendarDate(dto.incomeDate);
    const userObjId = new Types.ObjectId(userId);
    const source = await this.ensureSourceExists(userObjId, dto.sourceId);

    const saved = await this.incomeModel.create({
      userId: userObjId,
      title: dto.title.trim(),
      amount: roundMoney(dto.amount),
      incomeDate: dto.incomeDate,
      frequency: dto.frequency ?? 'one-time',
      sourceId: source._id,
      notes: dto.notes?.trim() ? dto.notes.trim() : null,
    });

    return this.findOne(userId, String(saved._id));
  }

  async findAll(
    userId: string,
    query: QueryIncomesDto,
  ): Promise<IncomeResponse[]> {
    const userObjId = new Types.ObjectId(userId);
    const filter: FilterQuery<IncomeDocument> = { userId: userObjId };

    if (query.period && query.period !== 'all') {
      const range = this.resolvePeriodRange(query.period, query.date);
      filter.incomeDate = { $gte: range.startDate, $lte: range.endDate };
    }

    if (query.sourceId !== undefined) {
      filter.sourceId = new Types.ObjectId(query.sourceId);
    }

    if (query.frequency !== undefined) {
      filter.frequency = query.frequency;
    }

    if (query.search?.trim()) {
      const regex = new RegExp(escapeRegex(query.search.trim()), 'i');
      filter.$or = [{ title: regex }, { notes: regex }];
    }

    const incomes = await this.incomeModel
      .find(filter)
      .sort({ incomeDate: -1, _id: -1 })
      .lean()
      .exec();

    return this.hydrateIncomes(userObjId, incomes);
  }

  async findOne(userId: string, id: string): Promise<IncomeResponse> {
    const userObjId = new Types.ObjectId(userId);
    const income = await this.incomeModel
      .findOne({ _id: new Types.ObjectId(id), userId: userObjId })
      .lean()
      .exec();

    if (!income) {
      throw new NotFoundException(`Income #${id} not found`);
    }

    const [hydrated] = await this.hydrateIncomes(userObjId, [income]);
    return hydrated;
  }

  async update(
    userId: string,
    id: string,
    dto: UpdateIncomeDto,
  ): Promise<IncomeResponse> {
    const userObjId = new Types.ObjectId(userId);
    const income = await this.incomeModel
      .findOne({ _id: new Types.ObjectId(id), userId: userObjId })
      .exec();

    if (!income) {
      throw new NotFoundException(`Income #${id} not found`);
    }

    if (dto.incomeDate !== undefined) {
      this.validateCalendarDate(dto.incomeDate);
      income.incomeDate = dto.incomeDate;
    }

    if (
      dto.sourceId !== undefined &&
      dto.sourceId !== String(income.sourceId)
    ) {
      const source = await this.ensureSourceExists(userObjId, dto.sourceId);
      income.sourceId = source._id;
    }

    if (dto.title !== undefined) {
      income.title = dto.title.trim();
    }

    if (dto.amount !== undefined) {
      income.amount = roundMoney(dto.amount);
    }

    if (dto.frequency !== undefined) {
      income.frequency = dto.frequency;
    }

    if (dto.notes !== undefined) {
      income.notes = dto.notes.trim() ? dto.notes.trim() : null;
    }

    await income.save();
    return this.findOne(userId, id);
  }

  async remove(
    userId: string,
    id: string,
  ): Promise<{ deleted: true; id: string }> {
    const userObjId = new Types.ObjectId(userId);
    const result = await this.incomeModel
      .deleteOne({ _id: new Types.ObjectId(id), userId: userObjId })
      .exec();

    if (result.deletedCount === 0) {
      throw new NotFoundException(`Income #${id} not found`);
    }
    return { deleted: true, id };
  }

  async getSummary(
    userId: string,
    query: IncomeSummaryQueryDto,
  ): Promise<IncomeSummaryResponse> {
    const userObjId = new Types.ObjectId(userId);
    const period: ExpensePeriod = query.period ?? 'month';
    const range = this.resolvePeriodRange(period, query.date);

    const currentFilter: FilterQuery<IncomeDocument> = {
      userId: userObjId,
      incomeDate: { $gte: range.startDate, $lte: range.endDate },
    };

    const prevFilter: FilterQuery<IncomeDocument> = {
      userId: userObjId,
      incomeDate: {
        $gte: range.previousStartDate,
        $lte: range.previousEndDate,
      },
    };

    if (query.sourceId !== undefined) {
      const sourceObjId = new Types.ObjectId(query.sourceId);
      currentFilter.sourceId = sourceObjId;
      prevFilter.sourceId = sourceObjId;
    }

    const [rawIncomes, prevIncomes] = await Promise.all([
      this.incomeModel
        .find(currentFilter)
        .sort({ incomeDate: 1 })
        .lean()
        .exec(),
      this.incomeModel.find(prevFilter).select('amount').lean().exec(),
    ]);

    const incomes = await this.hydrateIncomes(userObjId, rawIncomes);

    let totalAmount = 0;
    let recurringTotal = 0;
    let oneTimeTotal = 0;
    const sourceMap = new Map<string, IncomeSourceBreakdownItem>();
    const bucketMap = new Map<string, IncomeTimelinePoint>();

    for (const bucket of range.buckets) {
      bucketMap.set(bucket.key, {
        key: bucket.key,
        label: bucket.label,
        total: 0,
        count: 0,
      });
    }

    for (const inc of incomes) {
      const amt = Number(inc.amount);
      totalAmount += amt;

      if (inc.frequency === 'one-time') {
        oneTimeTotal += amt;
      } else {
        recurringTotal += amt;
      }

      const bucketKey =
        period === 'year' ? inc.incomeDate.slice(0, 7) : inc.incomeDate;
      const bucket = bucketMap.get(bucketKey);
      if (bucket) {
        bucket.total = roundMoney(bucket.total + amt);
        bucket.count += 1;
      }

      const existingSource = sourceMap.get(inc.sourceId);
      if (existingSource) {
        existingSource.total = roundMoney(existingSource.total + amt);
        existingSource.count += 1;
      } else {
        sourceMap.set(inc.sourceId, {
          sourceId: inc.sourceId,
          sourceName: inc.source?.name ?? 'Other Income',
          color: inc.source?.color ?? '#10b981',
          icon: inc.source?.icon ?? 'coins',
          total: roundMoney(amt),
          count: 1,
          percentage: 0,
        });
      }
    }

    totalAmount = roundMoney(totalAmount);
    recurringTotal = roundMoney(recurringTotal);
    oneTimeTotal = roundMoney(oneTimeTotal);

    const incomeCount = incomes.length;
    const averageIncome =
      incomeCount > 0 ? roundMoney(totalAmount / incomeCount) : 0;

    const previousPeriodTotal = roundMoney(
      prevIncomes.reduce((sum, inc) => sum + Number(inc.amount), 0),
    );

    const bySource = Array.from(sourceMap.values())
      .map((item) => ({
        ...item,
        percentage:
          totalAmount > 0 ? roundMoney((item.total / totalAmount) * 100) : 0,
      }))
      .sort((a, b) => b.total - a.total);

    return {
      period,
      range: {
        startDate: range.startDate,
        endDate: range.endDate,
        label: range.label,
      },
      totalAmount,
      incomeCount,
      averageIncome,
      previousPeriodTotal,
      recurringTotal,
      oneTimeTotal,
      bySource,
      timeline: Array.from(bucketMap.values()),
    };
  }

  private async hydrateIncomes(
    userObjId: Types.ObjectId,
    incomes: Array<{
      _id: unknown;
      title: string;
      amount: number;
      incomeDate: string;
      frequency?: IncomeFrequency;
      notes: string | null;
      sourceId: unknown;
      userId: unknown;
      createdAt: Date;
      updatedAt: Date;
    }>,
  ): Promise<IncomeResponse[]> {
    if (incomes.length === 0) return [];

    const sourceIds = Array.from(
      new Set(incomes.map((i) => String(i.sourceId))),
    ).map((id) => new Types.ObjectId(id));

    const sources = await this.sourceModel
      .find({ _id: { $in: sourceIds }, userId: { $in: [null, userObjId] } })
      .lean()
      .exec();

    const sourceMap = new Map<string, IncomeSourceSummaryItem>();
    for (const s of sources) {
      sourceMap.set(String(s._id), {
        id: String(s._id),
        name: s.name,
        color: s.color,
        icon: s.icon,
      });
    }

    return incomes.map((i) => {
      const sourceId = String(i.sourceId);
      return {
        id: String(i._id),
        title: i.title,
        amount: Number(i.amount),
        incomeDate: i.incomeDate,
        frequency: i.frequency ?? 'one-time',
        notes: i.notes ?? null,
        sourceId,
        source: sourceMap.get(sourceId) ?? null,
        userId: String(i.userId),
        createdAt: i.createdAt,
        updatedAt: i.updatedAt,
      };
    });
  }

  private resolvePeriodRange(period: ExpensePeriod, dateStr?: string) {
    try {
      return getPeriodRange(period, dateStr);
    } catch (err) {
      throw new BadRequestException((err as Error).message);
    }
  }

  private validateCalendarDate(dateStr: string): void {
    try {
      parseIsoDate(dateStr);
    } catch (err) {
      throw new BadRequestException((err as Error).message);
    }
  }

  private async ensureSourceExists(
    userObjId: Types.ObjectId,
    sourceId: string,
  ): Promise<IncomeSourceDocument> {
    const source = await this.sourceModel
      .findOne({
        _id: new Types.ObjectId(sourceId),
        userId: { $in: [null, userObjId] },
      })
      .exec();
    if (!source) {
      throw new NotFoundException(`Income source #${sourceId} not found`);
    }
    return source;
  }
}
