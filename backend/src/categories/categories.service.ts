import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Category } from './entities/category.entity';
import { Subcategory } from './entities/subcategory.entity';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';
import { CreateSubcategoryDto } from './dto/create-subcategory.dto';
import { UpdateSubcategoryDto } from './dto/update-subcategory.dto';
import { Expense } from '../expenses/entities/expense.entity';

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
export class CategoriesService {
  constructor(
    @InjectRepository(Category)
    private readonly categoriesRepo: Repository<Category>,
    @InjectRepository(Subcategory)
    private readonly subcategoriesRepo: Repository<Subcategory>,
    @InjectRepository(Expense)
    private readonly expensesRepo: Repository<Expense>,
  ) {}

  async seedDefaultsForUser(userId: number): Promise<void> {
    for (const item of DEFAULT_CATEGORIES) {
      let category = await this.findByNameInsensitive(userId, item.name);
      if (!category) {
        category = await this.categoriesRepo.save(
          this.categoriesRepo.create({
            userId,
            name: item.name,
            color: item.color,
            icon: item.icon,
          }),
        );
      }
      await this.seedSubcategoriesForCategory(category.id, item.subcategories);
    }
  }

  async findAll(userId: number): Promise<Category[]> {
    const categories = await this.categoriesRepo.find({
      where: { userId },
      relations: { subcategories: true },
      order: { name: 'ASC' },
    });
    for (const cat of categories) {
      cat.subcategories = (cat.subcategories ?? []).sort((a, b) =>
        a.name.localeCompare(b.name),
      );
    }
    return categories;
  }

  async findOne(userId: number, id: number): Promise<Category> {
    const category = await this.categoriesRepo.findOne({
      where: { id, userId },
      relations: { subcategories: true },
    });
    if (!category) {
      throw new NotFoundException(`Category #${id} not found`);
    }
    category.subcategories = (category.subcategories ?? []).sort((a, b) =>
      a.name.localeCompare(b.name),
    );
    return category;
  }

  async create(userId: number, dto: CreateCategoryDto): Promise<Category> {
    const trimmedName = dto.name.trim();
    const existing = await this.findByNameInsensitive(userId, trimmedName);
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
      await this.seedSubcategoriesForCategory(saved.id, uniqueSubNames);
    }

    return this.findOne(userId, saved.id);
  }

  async update(
    userId: number,
    id: number,
    dto: UpdateCategoryDto,
  ): Promise<Category> {
    const category = await this.findOne(userId, id);

    if (dto.name !== undefined) {
      const trimmedName = dto.name.trim();
      const existing = await this.findByNameInsensitive(userId, trimmedName);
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
    const category = await this.findOne(userId, id);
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
  ): Promise<Subcategory> {
    const category = await this.findOne(userId, categoryId);
    const trimmedName = dto.name.trim();
    const existing = await this.findSubcategoryByNameInsensitive(
      category.id,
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
    });
    return this.subcategoriesRepo.save(subcategory);
  }

  async updateSubcategory(
    userId: number,
    categoryId: number,
    subcategoryId: number,
    dto: UpdateSubcategoryDto,
  ): Promise<Subcategory> {
    const category = await this.findOne(userId, categoryId);
    const subcategory = await this.subcategoriesRepo.findOne({
      where: { id: subcategoryId, categoryId: category.id },
    });
    if (!subcategory) {
      throw new NotFoundException(
        `Subcategory #${subcategoryId} not found under category #${categoryId}`,
      );
    }

    const trimmedName = dto.name.trim();
    const existing = await this.findSubcategoryByNameInsensitive(
      category.id,
      trimmedName,
    );
    if (existing && existing.id !== subcategory.id) {
      throw new ConflictException(
        `Subcategory "${trimmedName}" already exists under "${category.name}"`,
      );
    }

    subcategory.name = trimmedName;
    return this.subcategoriesRepo.save(subcategory);
  }

  async removeSubcategory(
    userId: number,
    categoryId: number,
    subcategoryId: number,
  ): Promise<{ deleted: true; id: number }> {
    await this.findOne(userId, categoryId);
    const subcategory = await this.subcategoriesRepo.findOne({
      where: { id: subcategoryId, categoryId },
    });
    if (!subcategory) {
      throw new NotFoundException(
        `Subcategory #${subcategoryId} not found under category #${categoryId}`,
      );
    }

    const expenseCount = await this.expensesRepo.count({
      where: { subcategoryId: subcategory.id, userId },
    });
    if (expenseCount > 0) {
      throw new ConflictException(
        `Cannot delete "${subcategory.name}" because ${expenseCount} expense(s) use it`,
      );
    }

    await this.subcategoriesRepo.delete(subcategory.id);
    return { deleted: true, id: subcategory.id };
  }

  private async seedSubcategoriesForCategory(
    categoryId: number,
    names: string[],
  ): Promise<void> {
    for (const rawName of names) {
      const name = rawName.trim();
      if (!name) continue;
      const existing = await this.findSubcategoryByNameInsensitive(
        categoryId,
        name,
      );
      if (!existing) {
        await this.subcategoriesRepo.save(
          this.subcategoriesRepo.create({ name, categoryId }),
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

  private async findByNameInsensitive(
    userId: number,
    name: string,
  ): Promise<Category | null> {
    return this.categoriesRepo
      .createQueryBuilder('category')
      .where('category.userId = :userId', { userId })
      .andWhere('LOWER(category.name) = LOWER(:name)', { name })
      .getOne();
  }

  private async findSubcategoryByNameInsensitive(
    categoryId: number,
    name: string,
  ): Promise<Subcategory | null> {
    return this.subcategoriesRepo
      .createQueryBuilder('subcategory')
      .where('subcategory.categoryId = :categoryId', { categoryId })
      .andWhere('LOWER(subcategory.name) = LOWER(:name)', { name })
      .getOne();
  }
}
