import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { CategoriesService } from './categories.service';

describe('CategoriesService', () => {
  const USER_ID = 42;

  const createMockRepo = () => {
    const qb = {
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      getOne: jest.fn().mockResolvedValue(null),
    };
    return {
      count: jest.fn().mockResolvedValue(0),
      find: jest.fn().mockResolvedValue([]),
      findOne: jest.fn().mockResolvedValue(null),
      create: jest.fn((v) => v),
      save: jest.fn(async (v) => ({ id: 1, ...v })),
      delete: jest.fn().mockResolvedValue({ affected: 1 }),
      createQueryBuilder: jest.fn(() => qb),
      _qb: qb,
    };
  };

  it('creates a new user-private category with optional subcategories', async () => {
    const catRepo = createMockRepo();
    const subRepo = createMockRepo();
    const expRepo = createMockRepo();
    catRepo.findOne.mockResolvedValue({
      id: 1,
      userId: USER_ID,
      name: 'Gym',
      color: '#3b82f6',
      icon: 'tag',
      subcategories: [
        { id: 10, name: 'Membership', categoryId: 1, userId: USER_ID },
      ],
    });
    const service = new CategoriesService(
      catRepo as any,
      subRepo as any,
      expRepo as any,
    );

    const created = await service.create(USER_ID, {
      name: '  Gym  ',
      color: '#3b82f6',
      icon: 'tag',
      subcategories: ['Membership', 'membership'],
    });

    expect(subRepo.save).toHaveBeenCalledTimes(1);
    expect(created).toMatchObject({
      id: 1,
      userId: USER_ID,
      name: 'Gym',
      isDefault: false,
    });
  });

  it('throws ConflictException when creating duplicate of default or user category', async () => {
    const catRepo = createMockRepo();
    catRepo._qb.getOne.mockResolvedValue({ id: 2, userId: null, name: 'Bike' });
    const subRepo = createMockRepo();
    const expRepo = createMockRepo();
    const service = new CategoriesService(
      catRepo as any,
      subRepo as any,
      expRepo as any,
    );

    await expect(service.create(USER_ID, { name: 'bike' })).rejects.toThrow(
      ConflictException,
    );
  });

  it('creates a user-private subcategory under a shared default category', async () => {
    const catRepo = createMockRepo();
    catRepo.findOne.mockResolvedValue({
      id: 1,
      userId: null,
      name: 'Bike',
      subcategories: [],
    });
    const subRepo = createMockRepo();
    const expRepo = createMockRepo();
    const service = new CategoriesService(
      catRepo as any,
      subRepo as any,
      expRepo as any,
    );

    const sub = await service.createSubcategory(USER_ID, 1, {
      name: '  Service  ',
    });
    expect(sub).toMatchObject({
      id: 1,
      name: 'Service',
      categoryId: 1,
      userId: USER_ID,
      isDefault: false,
    });
  });

  it('forbids deleting shared default categories or subcategories', async () => {
    const catRepo = createMockRepo();
    catRepo.findOne.mockResolvedValue({
      id: 1,
      userId: null,
      name: 'Bike',
      subcategories: [],
    });
    const subRepo = createMockRepo();
    subRepo.findOne.mockResolvedValue({
      id: 5,
      categoryId: 1,
      userId: null,
      name: 'Petrol',
    });
    const expRepo = createMockRepo();
    const service = new CategoriesService(
      catRepo as any,
      subRepo as any,
      expRepo as any,
    );

    await expect(service.remove(USER_ID, 1)).rejects.toThrow(
      ForbiddenException,
    );
    await expect(service.removeSubcategory(USER_ID, 1, 5)).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('prevents deleting a user category or subcategory that has expenses', async () => {
    const catRepo = createMockRepo();
    catRepo.findOne.mockResolvedValue({
      id: 3,
      userId: USER_ID,
      name: 'Gym',
      subcategories: [],
    });
    const subRepo = createMockRepo();
    subRepo.findOne.mockResolvedValue({
      id: 7,
      name: 'Supplements',
      categoryId: 3,
      userId: USER_ID,
    });
    const expRepo = createMockRepo();
    expRepo.count.mockResolvedValue(4);
    const service = new CategoriesService(
      catRepo as any,
      subRepo as any,
      expRepo as any,
    );

    await expect(service.remove(USER_ID, 3)).rejects.toThrow(
      ConflictException,
    );
    await expect(service.removeSubcategory(USER_ID, 3, 7)).rejects.toThrow(
      ConflictException,
    );
  });

  it('throws NotFoundException when deleting missing category', async () => {
    const catRepo = createMockRepo();
    const subRepo = createMockRepo();
    const expRepo = createMockRepo();
    const service = new CategoriesService(
      catRepo as any,
      subRepo as any,
      expRepo as any,
    );

    await expect(service.remove(USER_ID, 999)).rejects.toThrow(
      NotFoundException,
    );
  });
});
