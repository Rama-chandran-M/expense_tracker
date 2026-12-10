import { BadRequestException, NotFoundException } from '@nestjs/common';
import { ExpensesService } from './expenses.service';

describe('ExpensesService', () => {
  const USER_ID = 42;

  function makeQueryBuilder(results: unknown[]) {
    const qb = {
      leftJoinAndSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      addOrderBy: jest.fn().mockReturnThis(),
      getMany: jest.fn().mockResolvedValue(results),
    };
    return qb;
  }

  it('aggregates week-wise summary with category and subcategory breakdown', async () => {
    const currentExpenses = [
      {
        id: 1,
        userId: USER_ID,
        title: 'Snacks at cafe',
        amount: 120,
        expenseDate: '2026-12-07',
        categoryId: 10,
        category: {
          id: 10,
          name: 'Food & Dining',
          color: '#f97316',
          icon: 'utensils',
        },
        subcategoryId: 101,
        subcategory: { id: 101, name: 'Snacks', categoryId: 10 },
      },
      {
        id: 2,
        userId: USER_ID,
        title: 'Full Tank',
        amount: 480,
        expenseDate: '2026-12-09',
        categoryId: 20,
        category: { id: 20, name: 'Bike', color: '#3b82f6', icon: 'bike' },
        subcategoryId: 201,
        subcategory: { id: 201, name: 'Petrol', categoryId: 20 },
      },
    ];
    const prevExpenses = [{ id: 3, amount: 300 }];

    const expensesRepo = {
      createQueryBuilder: jest
        .fn()
        .mockReturnValueOnce(makeQueryBuilder(currentExpenses))
        .mockReturnValueOnce(makeQueryBuilder(prevExpenses)),
    };
    const categoriesRepo = { findOne: jest.fn() };
    const subcategoriesRepo = { findOne: jest.fn() };

    const service = new ExpensesService(
      expensesRepo as any,
      categoriesRepo as any,
      subcategoriesRepo as any,
    );

    const summary = await service.getSummary(USER_ID, {
      period: 'week',
      date: '2026-12-09',
    });

    expect(summary.totalAmount).toBe(600);
    expect(summary.expenseCount).toBe(2);
    expect(summary.averageExpense).toBe(300);
    expect(summary.previousPeriodTotal).toBe(300);
    expect(summary.byCategory[0].categoryName).toBe('Bike');
    expect(summary.byCategory[0].percentage).toBe(80);
    expect(summary.byCategory[0].subcategories[0]).toEqual({
      subcategoryId: 201,
      subcategoryName: 'Petrol',
      total: 480,
      count: 1,
    });
    expect(summary.timeline.find((b) => b.key === '2026-12-07')?.total).toBe(120);
    expect(summary.timeline.find((b) => b.key === '2026-12-09')?.total).toBe(480);
  });

  it('throws NotFoundException if category does not exist for user on create', async () => {
    const expensesRepo = { create: jest.fn(), save: jest.fn() };
    const categoriesRepo = { findOne: jest.fn().mockResolvedValue(null) };
    const subcategoriesRepo = { findOne: jest.fn() };
    const service = new ExpensesService(
      expensesRepo as any,
      categoriesRepo as any,
      subcategoriesRepo as any,
    );

    await expect(
      service.create(USER_ID, {
        title: 'Dinner',
        amount: 250,
        expenseDate: '2026-12-09',
        categoryId: 99,
      }),
    ).rejects.toThrow(NotFoundException);
  });

  it('throws BadRequestException if subcategory belongs to a different category', async () => {
    const expensesRepo = { create: jest.fn(), save: jest.fn() };
    const categoriesRepo = {
      findOne: jest
        .fn()
        .mockResolvedValue({ id: 1, userId: USER_ID, name: 'Bike' }),
    };
    const subcategoriesRepo = {
      findOne: jest
        .fn()
        .mockResolvedValue({ id: 50, name: 'Movies', categoryId: 3 }),
    };
    const service = new ExpensesService(
      expensesRepo as any,
      categoriesRepo as any,
      subcategoriesRepo as any,
    );

    await expect(
      service.create(USER_ID, {
        title: 'Petrol',
        amount: 200,
        expenseDate: '2026-12-09',
        categoryId: 1,
        subcategoryId: 50,
      }),
    ).rejects.toThrow(BadRequestException);
  });
});
