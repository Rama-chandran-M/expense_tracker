import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Types } from 'mongoose';
import { IncomeSourcesService } from './income-sources.service';
import { IncomesService } from './incomes.service';

describe('IncomeSourcesService (MongoDB)', () => {
  const USER_ID = new Types.ObjectId().toString();

  function chainResult<T>(value: T) {
    return {
      sort: jest.fn().mockReturnThis(),
      lean: jest.fn().mockReturnThis(),
      exec: jest.fn().mockResolvedValue(value),
    };
  }

  it('creates a custom income source for the user', async () => {
    const srcId = new Types.ObjectId();
    const sourceModel = {
      findOne: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue(null) }),
      create: jest.fn().mockResolvedValue({
        _id: srcId,
        name: 'Consulting',
        color: '#10b981',
        icon: 'laptop',
        userId: new Types.ObjectId(USER_ID),
        createdAt: new Date(),
      }),
    };
    const service = new IncomeSourcesService(sourceModel as any, {} as any);

    const created = await service.create(USER_ID, {
      name: '  Consulting  ',
      color: '#10b981',
      icon: 'laptop',
    });

    expect(created.id).toBe(String(srcId));
    expect(created.name).toBe('Consulting');
    expect(created.isDefault).toBe(false);
  });

  it('prevents duplicate income source names', async () => {
    const sourceModel = {
      findOne: jest.fn().mockReturnValue({
        exec: jest.fn().mockResolvedValue({ _id: new Types.ObjectId(), userId: null }),
      }),
    };
    const service = new IncomeSourcesService(sourceModel as any, {} as any);

    await expect(service.create(USER_ID, { name: 'salary' })).rejects.toThrow(
      ConflictException,
    );
  });

  it('forbids deleting a default income source', async () => {
    const srcId = new Types.ObjectId().toString();
    const sourceModel = {
      findOne: jest.fn().mockReturnValue(
        chainResult({ _id: new Types.ObjectId(srcId), name: 'Salary', userId: null }),
      ),
    };
    const service = new IncomeSourcesService(sourceModel as any, {} as any);

    await expect(service.remove(USER_ID, srcId)).rejects.toThrow(
      ForbiddenException,
    );
  });
});

describe('IncomesService (MongoDB)', () => {
  const USER_ID = new Types.ObjectId().toString();

  function chainResult<T>(value: T) {
    return {
      sort: jest.fn().mockReturnThis(),
      select: jest.fn().mockReturnThis(),
      lean: jest.fn().mockReturnThis(),
      exec: jest.fn().mockResolvedValue(value),
    };
  }

  it('computes income summary, recurring split, and source breakdown', async () => {
    const salaryId = new Types.ObjectId();
    const freelanceId = new Types.ObjectId();

    const currentIncomes = [
      {
        _id: new Types.ObjectId(),
        userId: new Types.ObjectId(USER_ID),
        title: 'Monthly Salary',
        amount: 50000,
        incomeDate: '2026-12-01',
        frequency: 'monthly' as const,
        notes: null,
        sourceId: salaryId,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        _id: new Types.ObjectId(),
        userId: new Types.ObjectId(USER_ID),
        title: 'Landing Page Gig',
        amount: 10000,
        incomeDate: '2026-12-10',
        frequency: 'one-time' as const,
        notes: null,
        sourceId: freelanceId,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ];

    const incomeModel = {
      find: jest
        .fn()
        .mockReturnValueOnce(chainResult(currentIncomes))
        .mockReturnValueOnce(chainResult([{ amount: 45000 }])),
    };

    const sourceModel = {
      find: jest.fn().mockReturnValue(
        chainResult([
          { _id: salaryId, name: 'Salary', color: '#10b981', icon: 'briefcase' },
          { _id: freelanceId, name: 'Freelance', color: '#06b6d4', icon: 'laptop' },
        ]),
      ),
    };

    const service = new IncomesService(incomeModel as any, sourceModel as any);

    const summary = await service.getSummary(USER_ID, {
      period: 'month',
      date: '2026-12-14',
    });

    expect(summary.totalAmount).toBe(60000);
    expect(summary.recurringTotal).toBe(50000);
    expect(summary.oneTimeTotal).toBe(10000);
    expect(summary.previousPeriodTotal).toBe(45000);
    expect(summary.bySource[0].sourceName).toBe('Salary');
  });

  it('throws NotFoundException when creating income for unknown source', async () => {
    const sourceModel = {
      findOne: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue(null) }),
    };
    const service = new IncomesService({} as any, sourceModel as any);

    await expect(
      service.create(USER_ID, {
        title: 'Bonus',
        amount: 5000,
        incomeDate: '2026-12-14',
        sourceId: new Types.ObjectId().toString(),
      }),
    ).rejects.toThrow(NotFoundException);
  });
});
