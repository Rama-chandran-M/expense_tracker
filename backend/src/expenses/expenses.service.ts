import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { FilterQuery, Model, Types } from 'mongoose';
import { Expense, ExpenseDocument } from './schemas/expense.schema';
import {
  Category,
  CategoryDocument,
} from '../categories/schemas/category.schema';
import {
  Subcategory,
  SubcategoryDocument,
} from '../categories/schemas/subcategory.schema';
import { CreateExpenseDto } from './dto/create-expense.dto';
import { UpdateExpenseDto } from './dto/update-expense.dto';
import { QueryExpensesDto } from './dto/query-expenses.dto';
import { SummaryQueryDto } from './dto/summary-query.dto';
import {
  ExpensePeriod,
  getPeriodRange,
  parseIsoDate,
} from '../common/date-range.util';

export interface ExpenseCategorySummary {
  id: string;
  name: string;
  color: string;
  icon: string;
}

export interface ExpenseSubcategorySummary {
  id: string;
  name: string;
  categoryId: string;
}

export interface ExpenseResponse {
  id: string;
  title: string;
  amount: number;
  expenseDate: string;
  notes: string | null;
  categoryId: string;
  category: ExpenseCategorySummary | null;
  subcategoryId: string | null;
  subcategory: ExpenseSubcategorySummary | null;
  userId: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface SubcategoryBreakdownItem {
  subcategoryId: string | null;
  subcategoryName: string;
  total: number;
  count: number;
}

export interface CategoryBreakdownItem {
  categoryId: string;
  categoryName: string;
  color: string;
  icon: string;
  total: number;
  count: number;
  percentage: number;
  subcategories: SubcategoryBreakdownItem[];
}

export interface TimelinePoint {
  key: string;
  label: string;
  total: number;
  count: number;
}

export interface ExpenseSummaryResponse {
  period: ExpensePeriod;
  range: {
    startDate: string;
    endDate: string;
    label: string;
  };
  totalAmount: number;
  expenseCount: number;
  averageExpense: number;
  previousPeriodTotal: number;
  byCategory: CategoryBreakdownItem[];
  timeline: TimelinePoint[];
}

function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

@Injectable()
export class ExpensesService {
  constructor(
    @InjectModel(Expense.name)
    private readonly expenseModel: Model<ExpenseDocument>,
    @InjectModel(Category.name)
    private readonly categoryModel: Model<CategoryDocument>,
    @InjectModel(Subcategory.name)
    private readonly subcategoryModel: Model<SubcategoryDocument>,
  ) {}

  async create(
    userId: string,
    dto: CreateExpenseDto,
  ): Promise<ExpenseResponse> {
    this.validateCalendarDate(dto.expenseDate);
    const userObjId = new Types.ObjectId(userId);
    const category = await this.ensureCategoryExists(userObjId, dto.categoryId);
    const subcategory =
      dto.subcategoryId !== undefined
        ? await this.ensureSubcategoryMatchesCategory(
            dto.subcategoryId,
            category._id,
            userObjId,
          )
        : null;

    const saved = await this.expenseModel.create({
      userId: userObjId,
      title: dto.title.trim(),
      amount: roundMoney(dto.amount),
      expenseDate: dto.expenseDate,
      categoryId: category._id,
      subcategoryId: subcategory ? subcategory._id : null,
      notes: dto.notes?.trim() ? dto.notes.trim() : null,
    });

    return this.findOne(userId, String(saved._id));
  }

  async findAll(
    userId: string,
    query: QueryExpensesDto,
  ): Promise<ExpenseResponse[]> {
    const userObjId = new Types.ObjectId(userId);
    const filter: FilterQuery<ExpenseDocument> = { userId: userObjId };

    if (query.period && query.period !== 'all') {
      const range = this.resolvePeriodRange(query.period, query.date);
      filter.expenseDate = { $gte: range.startDate, $lte: range.endDate };
    }

    if (query.categoryId !== undefined) {
      filter.categoryId = new Types.ObjectId(query.categoryId);
    }

    if (query.subcategoryId !== undefined) {
      filter.subcategoryId = new Types.ObjectId(query.subcategoryId);
    }

    if (query.search?.trim()) {
      const regex = new RegExp(escapeRegex(query.search.trim()), 'i');
      const matchingSubs = await this.subcategoryModel
        .find({ userId: { $in: [null, userObjId] }, name: regex })
        .select('_id')
        .lean()
        .exec();
      const subIds = matchingSubs.map((s) => s._id);

      filter.$or = [
        { title: regex },
        { notes: regex },
        ...(subIds.length > 0 ? [{ subcategoryId: { $in: subIds } }] : []),
      ];
    }

    const expenses = await this.expenseModel
      .find(filter)
      .sort({ expenseDate: -1, _id: -1 })
      .lean()
      .exec();

    return this.hydrateExpenses(userObjId, expenses);
  }

  async findOne(userId: string, id: string): Promise<ExpenseResponse> {
    const userObjId = new Types.ObjectId(userId);
    const expense = await this.expenseModel
      .findOne({ _id: new Types.ObjectId(id), userId: userObjId })
      .lean()
      .exec();

    if (!expense) {
      throw new NotFoundException(`Expense #${id} not found`);
    }

    const [hydrated] = await this.hydrateExpenses(userObjId, [expense]);
    return hydrated;
  }

  async update(
    userId: string,
    id: string,
    dto: UpdateExpenseDto,
  ): Promise<ExpenseResponse> {
    const userObjId = new Types.ObjectId(userId);
    const expense = await this.expenseModel
      .findOne({ _id: new Types.ObjectId(id), userId: userObjId })
      .exec();

    if (!expense) {
      throw new NotFoundException(`Expense #${id} not found`);
    }

    if (dto.expenseDate !== undefined) {
      this.validateCalendarDate(dto.expenseDate);
      expense.expenseDate = dto.expenseDate;
    }

    let targetCategoryId = expense.categoryId;
    if (
      dto.categoryId !== undefined &&
      dto.categoryId !== String(expense.categoryId)
    ) {
      const category = await this.ensureCategoryExists(
        userObjId,
        dto.categoryId,
      );
      expense.categoryId = category._id;
      targetCategoryId = category._id;

      if (dto.subcategoryId === undefined) {
        expense.subcategoryId = null;
      }
    }

    if (dto.subcategoryId === null) {
      expense.subcategoryId = null;
    } else if (dto.subcategoryId !== undefined) {
      const subcategory = await this.ensureSubcategoryMatchesCategory(
        dto.subcategoryId,
        targetCategoryId,
        userObjId,
      );
      expense.subcategoryId = subcategory._id;
    }

    if (dto.title !== undefined) {
      expense.title = dto.title.trim();
    }

    if (dto.amount !== undefined) {
      expense.amount = roundMoney(dto.amount);
    }

    if (dto.notes !== undefined) {
      expense.notes = dto.notes.trim() ? dto.notes.trim() : null;
    }

    await expense.save();
    return this.findOne(userId, id);
  }

  async remove(
    userId: string,
    id: string,
  ): Promise<{ deleted: true; id: string }> {
    const userObjId = new Types.ObjectId(userId);
    const result = await this.expenseModel
      .deleteOne({ _id: new Types.ObjectId(id), userId: userObjId })
      .exec();

    if (result.deletedCount === 0) {
      throw new NotFoundException(`Expense #${id} not found`);
    }
    return { deleted: true, id };
  }

  async getSummary(
    userId: string,
    query: SummaryQueryDto,
  ): Promise<ExpenseSummaryResponse> {
    const userObjId = new Types.ObjectId(userId);
    const period: ExpensePeriod = query.period ?? 'month';
    const range = this.resolvePeriodRange(period, query.date);

    const currentFilter: FilterQuery<ExpenseDocument> = {
      userId: userObjId,
      expenseDate: { $gte: range.startDate, $lte: range.endDate },
    };

    const prevFilter: FilterQuery<ExpenseDocument> = {
      userId: userObjId,
      expenseDate: {
        $gte: range.previousStartDate,
        $lte: range.previousEndDate,
      },
    };

    if (query.categoryId !== undefined) {
      const catObjId = new Types.ObjectId(query.categoryId);
      currentFilter.categoryId = catObjId;
      prevFilter.categoryId = catObjId;
    }

    if (query.subcategoryId !== undefined) {
      const subObjId = new Types.ObjectId(query.subcategoryId);
      currentFilter.subcategoryId = subObjId;
      prevFilter.subcategoryId = subObjId;
    }

    const [rawExpenses, prevExpenses] = await Promise.all([
      this.expenseModel
        .find(currentFilter)
        .sort({ expenseDate: 1 })
        .lean()
        .exec(),
      this.expenseModel.find(prevFilter).select('amount').lean().exec(),
    ]);

    const expenses = await this.hydrateExpenses(userObjId, rawExpenses);

    let totalAmount = 0;
    const categoryMap = new Map<
      string,
      CategoryBreakdownItem & {
        subMap: Map<string, SubcategoryBreakdownItem>;
      }
    >();
    const bucketMap = new Map<string, TimelinePoint>();

    for (const bucket of range.buckets) {
      bucketMap.set(bucket.key, {
        key: bucket.key,
        label: bucket.label,
        total: 0,
        count: 0,
      });
    }

    for (const exp of expenses) {
      const amt = Number(exp.amount);
      totalAmount += amt;

      const bucketKey =
        period === 'year' ? exp.expenseDate.slice(0, 7) : exp.expenseDate;
      const bucket = bucketMap.get(bucketKey);
      if (bucket) {
        bucket.total = roundMoney(bucket.total + amt);
        bucket.count += 1;
      }

      let catEntry = categoryMap.get(exp.categoryId);
      if (!catEntry) {
        catEntry = {
          categoryId: exp.categoryId,
          categoryName: exp.category?.name ?? 'Uncategorized',
          color: exp.category?.color ?? '#6366f1',
          icon: exp.category?.icon ?? 'tag',
          total: 0,
          count: 0,
          percentage: 0,
          subcategories: [],
          subMap: new Map(),
        };
        categoryMap.set(exp.categoryId, catEntry);
      }

      catEntry.total = roundMoney(catEntry.total + amt);
      catEntry.count += 1;

      const subKey = exp.subcategoryId ?? 'general';
      const subName = exp.subcategory?.name ?? 'General';
      const existingSub = catEntry.subMap.get(subKey);
      if (existingSub) {
        existingSub.total = roundMoney(existingSub.total + amt);
        existingSub.count += 1;
      } else {
        catEntry.subMap.set(subKey, {
          subcategoryId: exp.subcategoryId,
          subcategoryName: subName,
          total: roundMoney(amt),
          count: 1,
        });
      }
    }

    totalAmount = roundMoney(totalAmount);
    const expenseCount = expenses.length;
    const averageExpense =
      expenseCount > 0 ? roundMoney(totalAmount / expenseCount) : 0;

    const previousPeriodTotal = roundMoney(
      prevExpenses.reduce((sum, exp) => sum + Number(exp.amount), 0),
    );

    const byCategory: CategoryBreakdownItem[] = Array.from(categoryMap.values())
      .map(({ subMap, ...item }) => ({
        ...item,
        percentage:
          totalAmount > 0 ? roundMoney((item.total / totalAmount) * 100) : 0,
        subcategories: Array.from(subMap.values()).sort(
          (a, b) => b.total - a.total,
        ),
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
      expenseCount,
      averageExpense,
      previousPeriodTotal,
      byCategory,
      timeline: Array.from(bucketMap.values()),
    };
  }

  private async hydrateExpenses(
    userObjId: Types.ObjectId,
    expenses: Array<{
      _id: unknown;
      title: string;
      amount: number;
      expenseDate: string;
      notes: string | null;
      categoryId: unknown;
      subcategoryId: unknown;
      userId: unknown;
      createdAt: Date;
      updatedAt: Date;
    }>,
  ): Promise<ExpenseResponse[]> {
    if (expenses.length === 0) return [];

    const categoryIds = Array.from(
      new Set(expenses.map((e) => String(e.categoryId))),
    ).map((id) => new Types.ObjectId(id));

    const subcategoryIds = Array.from(
      new Set(
        expenses
          .map((e) => (e.subcategoryId ? String(e.subcategoryId) : null))
          .filter((v): v is string => v !== null),
      ),
    ).map((id) => new Types.ObjectId(id));

    const [categories, subcategories] = await Promise.all([
      this.categoryModel
        .find({ _id: { $in: categoryIds }, userId: { $in: [null, userObjId] } })
        .lean()
        .exec(),
      subcategoryIds.length > 0
        ? this.subcategoryModel
            .find({
              _id: { $in: subcategoryIds },
              userId: { $in: [null, userObjId] },
            })
            .lean()
            .exec()
        : Promise.resolve([]),
    ]);

    const catMap = new Map<string, ExpenseCategorySummary>();
    for (const c of categories) {
      catMap.set(String(c._id), {
        id: String(c._id),
        name: c.name,
        color: c.color,
        icon: c.icon,
      });
    }

    const subMap = new Map<string, ExpenseSubcategorySummary>();
    for (const s of subcategories) {
      subMap.set(String(s._id), {
        id: String(s._id),
        name: s.name,
        categoryId: String(s.categoryId),
      });
    }

    return expenses.map((e) => {
      const catId = String(e.categoryId);
      const subId = e.subcategoryId ? String(e.subcategoryId) : null;
      return {
        id: String(e._id),
        title: e.title,
        amount: Number(e.amount),
        expenseDate: e.expenseDate,
        notes: e.notes ?? null,
        categoryId: catId,
        category: catMap.get(catId) ?? null,
        subcategoryId: subId,
        subcategory: subId ? (subMap.get(subId) ?? null) : null,
        userId: String(e.userId),
        createdAt: e.createdAt,
        updatedAt: e.updatedAt,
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

  private async ensureCategoryExists(
    userObjId: Types.ObjectId,
    categoryId: string,
  ): Promise<CategoryDocument> {
    const category = await this.categoryModel
      .findOne({
        _id: new Types.ObjectId(categoryId),
        userId: { $in: [null, userObjId] },
      })
      .exec();
    if (!category) {
      throw new NotFoundException(`Category #${categoryId} not found`);
    }
    return category;
  }

  private async ensureSubcategoryMatchesCategory(
    subcategoryId: string,
    categoryObjId: Types.ObjectId,
    userObjId: Types.ObjectId,
  ): Promise<SubcategoryDocument> {
    const subcategory = await this.subcategoryModel
      .findOne({
        _id: new Types.ObjectId(subcategoryId),
        userId: { $in: [null, userObjId] },
      })
      .exec();
    if (!subcategory) {
      throw new NotFoundException(`Subcategory #${subcategoryId} not found`);
    }
    if (String(subcategory.categoryId) !== String(categoryObjId)) {
      throw new BadRequestException(
        `Subcategory "${subcategory.name}" does not belong to category #${String(categoryObjId)}`,
      );
    }
    return subcategory;
  }
}
