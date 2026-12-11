import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Types } from 'mongoose';
import { CategoriesService } from './categories.service';

describe('CategoriesService (MongoDB)', () => {
  const USER_ID = new Types.ObjectId().toString();

  function chainResult<T>(value: T) {
    return {
      sort: jest.fn().mockReturnThis(),
      lean: jest.fn().mockReturnThis(),
      exec: jest.fn().mockResolvedValue(value),
    };
  }

  it('creates a new user-private category with optional subcategories', async () => {
    const catId = new Types.ObjectId();
    const subId = new Types.ObjectId();

    const categoryModel = {
      findOne: jest
        .fn()
        .mockReturnValueOnce({ exec: jest.fn().mockResolvedValue(null) })
        .mockReturnValueOnce(
          chainResult({
            _id: catId,
            name: 'Gym',
            color: '#3b82f6',
            icon: 'tag',
            userId: new Types.ObjectId(USER_ID),
            createdAt: new Date(),
          }),
        ),
      create: jest.fn().mockResolvedValue({ _id: catId }),
    };

    const subcategoryModel = {
      findOne: jest.fn().mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      }),
      create: jest.fn().mockResolvedValue({ _id: subId }),
      find: jest.fn().mockReturnValue(
        chainResult([
          {
            _id: subId,
            name: 'Membership',
            categoryId: catId,
            userId: new Types.ObjectId(USER_ID),
            createdAt: new Date(),
          },
        ]),
      ),
    };

    const expenseModel = { countDocuments: jest.fn() };

    const service = new CategoriesService(
      categoryModel as any,
      subcategoryModel as any,
      expenseModel as any,
    );

    const created = await service.create(USER_ID, {
      name: '  Gym  ',
      color: '#3b82f6',
      icon: 'tag',
      subcategories: ['Membership', 'membership'],
    });

    expect(subcategoryModel.create).toHaveBeenCalledTimes(1);
    expect(created.id).toBe(String(catId));
    expect(created.isDefault).toBe(false);
    expect(created.subcategories[0].isDefault).toBe(false);
  });

  it('throws ConflictException when creating duplicate of default or user category', async () => {
    const categoryModel = {
      findOne: jest.fn().mockReturnValue({
        exec: jest
          .fn()
          .mockResolvedValue({ _id: new Types.ObjectId(), userId: null }),
      }),
    };
    const service = new CategoriesService(
      categoryModel as any,
      {} as any,
      {} as any,
    );

    await expect(service.create(USER_ID, { name: 'bike' })).rejects.toThrow(
      ConflictException,
    );
  });

  it('forbids deleting a shared default category', async () => {
    const catId = new Types.ObjectId().toString();
    const categoryModel = {
      findOne: jest.fn().mockReturnValue(
        chainResult({
          _id: new Types.ObjectId(catId),
          name: 'Bike',
          userId: null,
        }),
      ),
    };
    const service = new CategoriesService(
      categoryModel as any,
      {} as any,
      {} as any,
    );

    await expect(service.remove(USER_ID, catId)).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('prevents deleting a user category in use by expenses', async () => {
    const catId = new Types.ObjectId().toString();
    const categoryModel = {
      findOne: jest.fn().mockReturnValue(
        chainResult({
          _id: new Types.ObjectId(catId),
          name: 'Gym',
          userId: new Types.ObjectId(USER_ID),
        }),
      ),
    };
    const expenseModel = {
      countDocuments: jest.fn().mockResolvedValue(2),
    };
    const service = new CategoriesService(
      categoryModel as any,
      {} as any,
      expenseModel as any,
    );

    await expect(service.remove(USER_ID, catId)).rejects.toThrow(
      ConflictException,
    );
  });

  it('throws NotFoundException when deleting missing category', async () => {
    const catId = new Types.ObjectId().toString();
    const categoryModel = {
      findOne: jest.fn().mockReturnValue(chainResult(null)),
    };
    const service = new CategoriesService(
      categoryModel as any,
      {} as any,
      {} as any,
    );

    await expect(service.remove(USER_ID, catId)).rejects.toThrow(
      NotFoundException,
    );
  });
});
