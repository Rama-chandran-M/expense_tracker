import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Types } from 'mongoose';
import { ExpensesService } from './expenses.service';

describe('ExpensesService (MongoDB)', () => {
  const USER_ID = new Types.ObjectId().toString();

  function chainResult<T>(value: T) {
    return {
      sort: jest.fn().mockReturnThis(),
      select: jest.fn().mockReturnThis(),
      lean: jest.fn().mockReturnThis(),
      exec: jest.fn().mockResolvedValue(value),
    };
  }

  it('aggregates week-wise summary with category and subcategory breakdown', async () => {
    const cat1Id = new Types.ObjectId();
    const cat2Id = new Types.ObjectId();
    const sub1Id = new Types.ObjectId();
    const sub2Id = new Types.ObjectId();

    const currentExpenses = [
      {
        _id: new Types.ObjectId(),
        userId: new Types.ObjectId(USER_ID),
        title: 'Snacks at cafe',
        amount: 120,
        expenseDate: '2026-12-07',
        notes: null,
        categoryId: cat1Id,
        subcategoryId: sub1Id,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        _id: new Types.ObjectId(),
        userId: new Types.ObjectId(USER_ID),
        title: 'Full Tank',
        amount: 480,
        expenseDate: '2026-12-09',
        notes: null,
        categoryId: cat2Id,
        subcategoryId: sub2Id,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ];

    const expenseModel = {
      find: jest
        .fn()
        .mockReturnValueOnce(chainResult(currentExpenses))
        .mockReturnValueOnce(chainResult([{ amount: 300 }])),
    };

    const categoryModel = {
      find: jest.fn().mockReturnValue(
        chainResult([
          {
            _id: cat1Id,
            name: 'Food & Dining',
            color: '#f97316',
            icon: 'utensils',
          },
          { _id: cat2Id, name: 'Bike', color: '#3b82f6', icon: 'bike' },
        ]),
      ),
    };

    const subcategoryModel = {
      find: jest.fn().mockReturnValue(
        chainResult([
          { _id: sub1Id, name: 'Snacks', categoryId: cat1Id },
          { _id: sub2Id, name: 'Petrol', categoryId: cat2Id },
        ]),
      ),
    };

    const service = new ExpensesService(
      expenseModel as any,
      categoryModel as any,
      subcategoryModel as any,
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
      subcategoryId: String(sub2Id),
      subcategoryName: 'Petrol',
      total: 480,
      count: 1,
    });
  });

  it('throws NotFoundException if category does not exist on create', async () => {
    const categoryModel = {
      findOne: jest.fn().mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      }),
    };
    const service = new ExpensesService(
      {} as any,
      categoryModel as any,
      {} as any,
    );

    await expect(
      service.create(USER_ID, {
        title: 'Dinner',
        amount: 250,
        expenseDate: '2026-12-09',
        categoryId: new Types.ObjectId().toString(),
      }),
    ).rejects.toThrow(NotFoundException);
  });

  it('throws BadRequestException if subcategory belongs to another category', async () => {
    const catId = new Types.ObjectId();
    const otherCatId = new Types.ObjectId();
    const categoryModel = {
      findOne: jest.fn().mockReturnValue({
        exec: jest.fn().mockResolvedValue({ _id: catId, name: 'Bike' }),
      }),
    };
    const subcategoryModel = {
      findOne: jest.fn().mockReturnValue({
        exec: jest
          .fn()
          .mockResolvedValue({ name: 'Movies', categoryId: otherCatId }),
      }),
    };
    const service = new ExpensesService(
      {} as any,
      categoryModel as any,
      subcategoryModel as any,
    );

    await expect(
      service.create(USER_ID, {
        title: 'Petrol',
        amount: 200,
        expenseDate: '2026-12-09',
        categoryId: String(catId),
        subcategoryId: new Types.ObjectId().toString(),
      }),
    ).rejects.toThrow(BadRequestException);
  });
});
