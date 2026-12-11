import {
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { Category } from './entities/category.entity';
import { Subcategory } from './entities/subcategory.entity';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';
import { CreateSubcategoryDto } from './dto/create-subcategory.dto';
import { UpdateSubcategoryDto } from './dto/update-subcategory.dto';
import { Expense } from '../expenses/entities/expense.entity';

export interface SubcategoryWithFlag extends Subcategory {
  isDefault: boolean;
}

export interface CategoryWithFlag extends Omit<Category, 'subcategories'> {
  isDefault: boolean;
  subcategories: SubcategoryWithFlag[];
}

const DEFAULT_CATEGORIES: Array<{
  name: string;
  color: string;
  icon: string;
  subcategories: string[];
}> = [
  {
    name: 'Bike',
    color: '#3b82f6',
    icon: 'bike',
    subcategories: ['Petrol', 'Insurance', 'Other Expenses'],
  },
  {
    name: 'Food & Dining',
    color: '#f97316',
    icon: 'utensils',
    subcategories: ['Restaurant', 'Snacks', 'Others'],
  },
  {
    name: 'Entertainment',
    color: '#a855f7',
    icon: 'film',
    subcategories: ['Movies', 'Shuttle', 'Others'],
  },
  {
    name: 'Groceries',
    color: '#22c55e',
    icon: 'shopping-cart',
    subcategories: ['Vegetables & Fruits', 'Dairy & Pantry', 'Others'],
  },
  {
    name: 'Utilities',
    color: '#eab308',
    icon: 'zap',
    subcategories: ['Electricity', 'Internet & Mobile', 'Water', 'Others'],
  },
  {
    name: 'Healthcare',
    color: '#ef4444',
    icon: 'heart-pulse',
    subcategories: ['Doctor & Clinic', 'Pharmacy', 'Others'],
  },
];

@Injectable()
export class CategoriesService implements OnModuleInit {
  private readonly logger = new Logger(CategoriesService.name);
  private seedingPromise: Promise<void> | null = null;

  constructor(
    @InjectRepository(Category)
    private readonly categoriesRepo: Repository<Category>,
    @InjectRepository(Subcategory)
    private readonly subcategoriesRepo: Repository<Subcategory>,
    @InjectRepository(Expense)
    private readonly expensesRepo: Repository<Expense>,
  ) {}

  async onModuleInit(): Promise<void> {
    try {
      await this.seedSharedDefaults();
    } catch (err) {
      this.logger.warn(
        `Skipped default category seeding during init: ${(err as Error).message}`,
      );
    }
  }

  async seedSharedDefaults(): Promise<void> {
    if (this.seedingPromise) {
      return this.seedingPromise;
    }

    this.seedingPromise = (async () => {
      for (const item of DEFAULT_CATEGORIES) {
        let category = await this.categoriesRepo
          .createQueryBuilder('category')
          .where('category.userId IS NULL')
          .andWhere('LOWER(category.name) = LOWER(:name)', { name: item.name })
          .getOne();

        if (!category) {
          category = await this.categoriesRepo.save(
            this.categoriesRepo.create({
              userId: null,
              name: item.name,
              color: item.color,
              icon: item.icon,
            }),
          );
        }

        await this.seedSubcategoriesForCategory(
          category.id,
          null,
          item.subcategories,
        );
      }
    })();

    try {
      await this.seedingPromise;
    } finally {
      this.seedingPromise = null;
    }
  }

  async findAll(userId: number): Promise<CategoryWithFlag[]> {
    let categories = await this.categoriesRepo.find({
      where: [{ userId }, { userId: IsNull() }],
      relations: { subcategories: true },
      order: { name: 'ASC' },
    });

    if (!categories.some((c) => c.userId === null)) {
      await this.seedSharedDefaults();
      categories = await this.categoriesRepo.find({
        where: [{ userId }, { userId: IsNull() }],
        relations: { subcategories: true },
        order: { name: 'ASC' },
      });
    }

    return categories.map((cat) => this.formatCategory(cat, userId));
  }

  async findOne(userId: number, id: number): Promise<CategoryWithFlag> {
    const category = await this.categoriesRepo.findOne({
      where: [
        { id, userId },
        { id, userId: IsNull() },
      ],
      relations: { subcategories: true },
    });
    if (!category) {
      throw new NotFoundException(`Category #${id} not found`);
    }
    return this.formatCategory(category, userId);
  }

  async create(
    userId: number,
    dto: CreateCategoryDto,
  ): Promise<CategoryWithFlag> {
    const trimmedName = dto.name.trim();
    const existing = await this.findVisibleByNameInsensitive(
      userId,
      trimmedName,
    );
    if (existing) {
      throw new ConflictException(`Category "${trimmedName}" already exists`);
    }

    const category = this.categoriesRepo.create({
      userId,
      name: trimmedName,
      color: dto.color ?? '#6366f1',
      icon: dto.icon ?? 'tag',
    });

    const saved = await this.categoriesRepo.save(category);

    const uniqueSubNames = this.dedupeSubcategoryNames(dto.subcategories ?? []);
    if (uniqueSubNames.length > 0) {
      await this.seedSubcategoriesForCategory(saved.id, userId, uniqueSubNames);
    }

    return this.findOne(userId, saved.id);
  }

  async update(
    userId: number,
    id: number,
    dto: UpdateCategoryDto,
  ): Promise<CategoryWithFlag> {
    const category = await this.categoriesRepo.findOne({
      where: [
        { id, userId },
        { id, userId: IsNull() },
      ],
    });
    if (!category) {
      throw new NotFoundException(`Category #${id} not found`);
    }
    if (category.userId === null) {
      throw new ForbiddenException('Default categories cannot be modified');
    }

    if (dto.name !== undefined) {
      const trimmedName = dto.name.trim();
      const existing = await this.findVisibleByNameInsensitive(
        userId,
        trimmedName,
      );
      if (existing && existing.id !== id) {
        throw new ConflictException(`Category "${trimmedName}" already exists`);
      }
      category.name = trimmedName;
    }

    if (dto.color !== undefined) {
      category.color = dto.color;
    }

    if (dto.icon !== undefined) {
      category.icon = dto.icon;
    }

    await this.categoriesRepo.save(category);
    return this.findOne(userId, id);
  }

  async remove(
    userId: number,
    id: number,
  ): Promise<{ deleted: true; id: number }> {
    const category = await this.categoriesRepo.findOne({
      where: [
        { id, userId },
        { id, userId: IsNull() },
      ],
    });
    if (!category) {
      throw new NotFoundException(`Category #${id} not found`);
    }
    if (category.userId === null) {
      throw new ForbiddenException('Default categories cannot be deleted');
    }

    const expenseCount = await this.expensesRepo.count({
      where: { categoryId: category.id, userId },
    });

    if (expenseCount > 0) {
      throw new ConflictException(
        `Cannot delete "${category.name}" because ${expenseCount} expense(s) use it`,
      );
    }

    await this.categoriesRepo.delete({ id: category.id, userId });
    return { deleted: true, id: category.id };
  }

  async createSubcategory(
    userId: number,
    categoryId: number,
    dto: CreateSubcategoryDto,
  ): Promise<SubcategoryWithFlag> {
    const category = await this.findOne(userId, categoryId);
    const trimmedName = dto.name.trim();
    const existing = await this.findVisibleSubcategoryByNameInsensitive(
      category.id,
      userId,
      trimmedName,
    );
    if (existing) {
      throw new ConflictException(
        `Subcategory "${trimmedName}" already exists under "${category.name}"`,
      );
    }

    const subcategory = this.subcategoriesRepo.create({
      name: trimmedName,
      categoryId: category.id,
      userId,
    });
    const saved = await this.subcategoriesRepo.save(subcategory);
    return { ...saved, isDefault: false };
  }

  async updateSubcategory(
    userId: number,
    categoryId: number,
    subcategoryId: number,
    dto: UpdateSubcategoryDto,
  ): Promise<SubcategoryWithFlag> {
    const category = await this.findOne(userId, categoryId);
    const subcategory = await this.subcategoriesRepo.findOne({
      where: [
        { id: subcategoryId, categoryId: category.id, userId },
        { id: subcategoryId, categoryId: category.id, userId: IsNull() },
      ],
    });
    if (!subcategory) {
      throw new NotFoundException(
        `Subcategory #${subcategoryId} not found under category #${categoryId}`,
      );
    }
    if (subcategory.userId === null) {
      throw new ForbiddenException('Default subcategories cannot be modified');
    }

    const trimmedName = dto.name.trim();
    const existing = await this.findVisibleSubcategoryByNameInsensitive(
      category.id,
      userId,
      trimmedName,
    );
    if (existing && existing.id !== subcategory.id) {
      throw new ConflictException(
        `Subcategory "${trimmedName}" already exists under "${category.name}"`,
      );
    }

    subcategory.name = trimmedName;
    const saved = await this.subcategoriesRepo.save(subcategory);
    return { ...saved, isDefault: false };
  }

  async removeSubcategory(
    userId: number,
    categoryId: number,
    subcategoryId: number,
  ): Promise<{ deleted: true; id: number }> {
    await this.findOne(userId, categoryId);
    const subcategory = await this.subcategoriesRepo.findOne({
      where: [
        { id: subcategoryId, categoryId, userId },
        { id: subcategoryId, categoryId, userId: IsNull() },
      ],
    });
    if (!subcategory) {
      throw new NotFoundException(
        `Subcategory #${subcategoryId} not found under category #${categoryId}`,
      );
    }
    if (subcategory.userId === null) {
      throw new ForbiddenException('Default subcategories cannot be deleted');
    }

    const expenseCount = await this.expensesRepo.count({
      where: { subcategoryId: subcategory.id, userId },
    });
    if (expenseCount > 0) {
      throw new ConflictException(
        `Cannot delete "${subcategory.name}" because ${expenseCount} expense(s) use it`,
      );
    }

    await this.subcategoriesRepo.delete({ id: subcategory.id, userId });
    return { deleted: true, id: subcategory.id };
  }

  private formatCategory(cat: Category, userId: number): CategoryWithFlag {
    const visibleSubs = (cat.subcategories ?? [])
      .filter((s) => s.userId === null || s.userId === userId)
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((s) => ({
        ...s,
        isDefault: s.userId === null,
      }));

    return {
      ...cat,
      isDefault: cat.userId === null,
      subcategories: visibleSubs,
    };
  }

  private async seedSubcategoriesForCategory(
    categoryId: number,
    userId: number | null,
    names: string[],
  ): Promise<void> {
    for (const rawName of names) {
      const name = rawName.trim();
      if (!name) continue;
      const qb = this.subcategoriesRepo
        .createQueryBuilder('subcategory')
        .where('subcategory.categoryId = :categoryId', { categoryId })
        .andWhere('LOWER(subcategory.name) = LOWER(:name)', { name });

      if (userId === null) {
        qb.andWhere('subcategory.userId IS NULL');
      } else {
        qb.andWhere('subcategory.userId = :userId', { userId });
      }

      const existing = await qb.getOne();
      if (!existing) {
        await this.subcategoriesRepo.save(
          this.subcategoriesRepo.create({ name, categoryId, userId }),
        );
      }
    }
  }

  private dedupeSubcategoryNames(names: string[]): string[] {
    const seen = new Set<string>();
    const result: string[] = [];
    for (const raw of names) {
      const trimmed = raw.trim();
      const key = trimmed.toLowerCase();
      if (trimmed && !seen.has(key)) {
        seen.add(key);
        result.push(trimmed);
      }
    }
    return result;
  }

  private async findVisibleByNameInsensitive(
    userId: number,
    name: string,
  ): Promise<Category | null> {
    return this.categoriesRepo
      .createQueryBuilder('category')
      .where('(category.userId IS NULL OR category.userId = :userId)', {
        userId,
      })
      .andWhere('LOWER(category.name) = LOWER(:name)', { name })
      .getOne();
  }

  private async findVisibleSubcategoryByNameInsensitive(
    categoryId: number,
    userId: number,
    name: string,
  ): Promise<Subcategory | null> {
    return this.subcategoriesRepo
      .createQueryBuilder('subcategory')
      .where('subcategory.categoryId = :categoryId', { categoryId })
      .andWhere('(subcategory.userId IS NULL OR subcategory.userId = :userId)', {
        userId,
      })
      .andWhere('LOWER(subcategory.name) = LOWER(:name)', { name })
      .getOne();
  }
}
