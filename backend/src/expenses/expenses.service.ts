import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { Expense } from './entities/expense.entity';
import { Category } from '../categories/entities/category.entity';
import { Subcategory } from '../categories/entities/subcategory.entity';
import { CreateExpenseDto } from './dto/create-expense.dto';
import { UpdateExpenseDto } from './dto/update-expense.dto';
import { QueryExpensesDto } from './dto/query-expenses.dto';
import { SummaryQueryDto } from './dto/summary-query.dto';
import {
  ExpensePeriod,
  getPeriodRange,
  parseIsoDate,
} from '../common/date-range.util';

export interface SubcategoryBreakdownItem {
  subcategoryId: number | null;
  subcategoryName: string;
  total: number;
  count: number;
}

export interface CategoryBreakdownItem {
  categoryId: number;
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

@Injectable()
export class ExpensesService {
  constructor(
    @InjectRepository(Expense)
    private readonly expensesRepo: Repository<Expense>,
    @InjectRepository(Category)
    private readonly categoriesRepo: Repository<Category>,
    @InjectRepository(Subcategory)
    private readonly subcategoriesRepo: Repository<Subcategory>,
  ) {}

  async create(userId: number, dto: CreateExpenseDto): Promise<Expense> {
    this.validateCalendarDate(dto.expenseDate);
    const category = await this.ensureCategoryExists(userId, dto.categoryId);
    const subcategory =
      dto.subcategoryId !== undefined
        ? await this.ensureSubcategoryMatchesCategory(
            dto.subcategoryId,
            category.id,
            userId,
          )
        : null;

    const expense = this.expensesRepo.create({
      userId,
      title: dto.title.trim(),
      amount: roundMoney(dto.amount),
      expenseDate: dto.expenseDate,
      categoryId: category.id,
      category,
      subcategoryId: subcategory ? subcategory.id : null,
      subcategory,
      notes: dto.notes?.trim() ? dto.notes.trim() : null,
    });

    const saved = await this.expensesRepo.save(expense);
    return this.findOne(userId, saved.id);
  }

  async findAll(userId: number, query: QueryExpensesDto): Promise<Expense[]> {
    const qb = this.expensesRepo
      .createQueryBuilder('expense')
      .leftJoinAndSelect('expense.category', 'category')
      .leftJoinAndSelect('expense.subcategory', 'subcategory')
      .where('expense.userId = :userId', { userId })
      .orderBy('expense.expenseDate', 'DESC')
      .addOrderBy('expense.id', 'DESC');

    if (query.period && query.period !== 'all') {
      const range = this.resolvePeriodRange(query.period, query.date);
      qb.andWhere('expense.expenseDate BETWEEN :startDate AND :endDate', {
        startDate: range.startDate,
        endDate: range.endDate,
      });
    }

    if (query.categoryId !== undefined) {
      qb.andWhere('expense.categoryId = :categoryId', {
        categoryId: query.categoryId,
      });
    }

    if (query.subcategoryId !== undefined) {
      qb.andWhere('expense.subcategoryId = :subcategoryId', {
        subcategoryId: query.subcategoryId,
      });
    }

    if (query.search?.trim()) {
      const term = `%${query.search.trim().toLowerCase()}%`;
      qb.andWhere(
        '(LOWER(expense.title) LIKE :term OR LOWER(COALESCE(expense.notes, "")) LIKE :term OR LOWER(COALESCE(subcategory.name, "")) LIKE :term)',
        { term },
      );
    }

    return qb.getMany();
  }

  async findOne(userId: number, id: number): Promise<Expense> {
    const expense = await this.expensesRepo.findOne({
      where: { id, userId },
    });
    if (!expense) {
      throw new NotFoundException(`Expense #${id} not found`);
    }
    return expense;
  }

  async update(
    userId: number,
    id: number,
    dto: UpdateExpenseDto,
  ): Promise<Expense> {
    const expense = await this.findOne(userId, id);

    if (dto.expenseDate !== undefined) {
      this.validateCalendarDate(dto.expenseDate);
      expense.expenseDate = dto.expenseDate;
    }

    let targetCategoryId = expense.categoryId;
    if (dto.categoryId !== undefined && dto.categoryId !== expense.categoryId) {
      const category = await this.ensureCategoryExists(userId, dto.categoryId);
      expense.categoryId = category.id;
      expense.category = category;
      targetCategoryId = category.id;

      if (dto.subcategoryId === undefined) {
        expense.subcategoryId = null;
        expense.subcategory = null;
      }
    }

    if (dto.subcategoryId === null) {
      expense.subcategoryId = null;
      expense.subcategory = null;
    } else if (dto.subcategoryId !== undefined) {
      const subcategory = await this.ensureSubcategoryMatchesCategory(
        dto.subcategoryId,
        targetCategoryId,
        userId,
      );
      expense.subcategoryId = subcategory.id;
      expense.subcategory = subcategory;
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

    await this.expensesRepo.save(expense);
    return this.findOne(userId, id);
  }

  async remove(
    userId: number,
    id: number,
  ): Promise<{ deleted: true; id: number }> {
    const expense = await this.findOne(userId, id);
    await this.expensesRepo.delete({ id: expense.id, userId });
    return { deleted: true, id: expense.id };
  }

  async getSummary(
    userId: number,
    query: SummaryQueryDto,
  ): Promise<ExpenseSummaryResponse> {
    const period: ExpensePeriod = query.period ?? 'month';
    const range = this.resolvePeriodRange(period, query.date);

    const currentQb = this.expensesRepo
      .createQueryBuilder('expense')
      .leftJoinAndSelect('expense.category', 'category')
      .leftJoinAndSelect('expense.subcategory', 'subcategory')
      .where('expense.userId = :userId', { userId })
      .andWhere('expense.expenseDate BETWEEN :startDate AND :endDate', {
        startDate: range.startDate,
        endDate: range.endDate,
      })
      .orderBy('expense.expenseDate', 'ASC');

    const prevQb = this.expensesRepo
      .createQueryBuilder('expense')
      .where('expense.userId = :userId', { userId })
      .andWhere('expense.expenseDate BETWEEN :prevStart AND :prevEnd', {
        prevStart: range.previousStartDate,
        prevEnd: range.previousEndDate,
      });

    if (query.categoryId !== undefined) {
      currentQb.andWhere('expense.categoryId = :categoryId', {
        categoryId: query.categoryId,
      });
      prevQb.andWhere('expense.categoryId = :categoryId', {
        categoryId: query.categoryId,
      });
    }

    if (query.subcategoryId !== undefined) {
      currentQb.andWhere('expense.subcategoryId = :subcategoryId', {
        subcategoryId: query.subcategoryId,
      });
      prevQb.andWhere('expense.subcategoryId = :subcategoryId', {
        subcategoryId: query.subcategoryId,
      });
    }

    const [expenses, prevExpenses] = await Promise.all([
      currentQb.getMany(),
      prevQb.getMany(),
    ]);

    let totalAmount = 0;
    const categoryMap = new Map<
      number,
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

      const subKey = exp.subcategoryId ? String(exp.subcategoryId) : 'general';
      const subName = exp.subcategory?.name ?? 'General';
      const existingSub = catEntry.subMap.get(subKey);
      if (existingSub) {
        existingSub.total = roundMoney(existingSub.total + amt);
        existingSub.count += 1;
      } else {
        catEntry.subMap.set(subKey, {
          subcategoryId: exp.subcategoryId ?? null,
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
    userId: number,
    categoryId: number,
  ): Promise<Category> {
    const category = await this.categoriesRepo.findOne({
      where: [
        { id: categoryId, userId },
        { id: categoryId, userId: IsNull() },
      ],
    });
    if (!category) {
      throw new NotFoundException(`Category #${categoryId} not found`);
    }
    return category;
  }

  private async ensureSubcategoryMatchesCategory(
    subcategoryId: number,
    categoryId: number,
    userId: number,
  ): Promise<Subcategory> {
    const subcategory = await this.subcategoriesRepo.findOne({
      where: [
        { id: subcategoryId, userId },
        { id: subcategoryId, userId: IsNull() },
      ],
    });
    if (!subcategory) {
      throw new NotFoundException(`Subcategory #${subcategoryId} not found`);
    }
    if (subcategory.categoryId !== categoryId) {
      throw new BadRequestException(
        `Subcategory "${subcategory.name}" does not belong to category #${categoryId}`,
      );
    }
    return subcategory;
  }
}
