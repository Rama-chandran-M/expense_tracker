import { ConflictException, NotFoundException } from '@nestjs/common';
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

  it('creates a new category with optional subcategories when name is unique for user', async () => {
    const catRepo = createMockRepo();
    const subRepo = createMockRepo();
    const expRepo = createMockRepo();
    catRepo.findOne.mockResolvedValue({
      id: 1,
      userId: USER_ID,
      name: 'Bike',
      color: '#3b82f6',
      icon: 'bike',
      subcategories: [
        { id: 10, name: 'Insurance', categoryId: 1 },
        { id: 11, name: 'Petrol', categoryId: 1 },
      ],
    });
    const service = new CategoriesService(
      catRepo as any,
      subRepo as any,
      expRepo as any,
    );

    const created = await service.create(USER_ID, {
      name: '  Bike  ',
      color: '#3b82f6',
      icon: 'bike',
      subcategories: ['Petrol', 'Insurance', 'petrol'],
    });

    expect(subRepo.save).toHaveBeenCalledTimes(2);
    expect(created).toMatchObject({
      id: 1,
      userId: USER_ID,
      name: 'Bike',
      color: '#3b82f6',
      icon: 'bike',
    });
  });

  it('throws ConflictException when creating duplicate category', async () => {
    const catRepo = createMockRepo();
    catRepo._qb.getOne.mockResolvedValue({ id: 2, userId: USER_ID, name: 'Bike' });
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

  it('creates a subcategory under an existing category', async () => {
    const catRepo = createMockRepo();
    catRepo.findOne.mockResolvedValue({
      id: 1,
      userId: USER_ID,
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
      name: '  Petrol  ',
    });
    expect(sub).toMatchObject({ id: 1, name: 'Petrol', categoryId: 1 });
  });

  it('prevents deleting a category or subcategory that has expenses', async () => {
    const catRepo = createMockRepo();
    catRepo.findOne.mockResolvedValue({
      id: 3,
      userId: USER_ID,
      name: 'Food & Dining',
      subcategories: [],
    });
    const subRepo = createMockRepo();
    subRepo.findOne.mockResolvedValue({
      id: 7,
      name: 'Snacks',
      categoryId: 3,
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
