import {
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Category, CategoryDocument } from './schemas/category.schema';
import { Subcategory, SubcategoryDocument } from './schemas/subcategory.schema';
import { Expense, ExpenseDocument } from '../expenses/schemas/expense.schema';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';
import { CreateSubcategoryDto } from './dto/create-subcategory.dto';
import { UpdateSubcategoryDto } from './dto/update-subcategory.dto';

export interface SubcategoryResponse {
  id: string;
  name: string;
  categoryId: string;
  isDefault: boolean;
  createdAt: Date;
}

export interface CategoryResponse {
  id: string;
  name: string;
  color: string;
  icon: string;
  userId: string | null;
  isDefault: boolean;
  subcategories: SubcategoryResponse[];
  createdAt: Date;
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

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

@Injectable()
export class CategoriesService implements OnModuleInit {
  private readonly logger = new Logger(CategoriesService.name);
  private seedingPromise: Promise<void> | null = null;

  constructor(
    @InjectModel(Category.name)
    private readonly categoryModel: Model<CategoryDocument>,
    @InjectModel(Subcategory.name)
    private readonly subcategoryModel: Model<SubcategoryDocument>,
    @InjectModel(Expense.name)
    private readonly expenseModel: Model<ExpenseDocument>,
  ) {}

  async onModuleInit(): Promise<void> {
    try {
      // Drop legacy index without userId if it exists from earlier versions
      try {
        await this.subcategoryModel.collection.dropIndex('categoryId_1_name_1');
      } catch {
        // Ignore if index does not exist
      }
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
        let category = await this.categoryModel
          .findOne({
            userId: null,
            name: { $regex: new RegExp(`^${escapeRegex(item.name)}$`, 'i') },
          })
          .exec();

        if (!category) {
          category = await this.categoryModel.create({
            userId: null,
            name: item.name,
            color: item.color,
            icon: item.icon,
          });
        }

        await this.seedSubcategoriesForCategory(
          category._id,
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

  async findAll(userId: string): Promise<CategoryResponse[]> {
    const userObjId = new Types.ObjectId(userId);
    let categories = await this.categoryModel
      .find({ userId: { $in: [null, userObjId] } })
      .sort({ name: 1 })
      .lean()
      .exec();

    if (!categories.some((c) => c.userId === null || c.userId === undefined)) {
      await this.seedSharedDefaults();
      categories = await this.categoryModel
        .find({ userId: { $in: [null, userObjId] } })
        .sort({ name: 1 })
        .lean()
        .exec();
    }

    const categoryIds = categories.map((c) => c._id);
    const subcategories =
      categoryIds.length > 0
        ? await this.subcategoryModel
            .find({
              categoryId: { $in: categoryIds },
              userId: { $in: [null, userObjId] },
            })
            .sort({ name: 1 })
            .lean()
            .exec()
        : [];

    const subsByCat = new Map<string, SubcategoryResponse[]>();
    for (const sub of subcategories) {
      const catKey = String(sub.categoryId);
      const list = subsByCat.get(catKey) ?? [];
      list.push(this.toSubcategoryResponse(sub));
      subsByCat.set(catKey, list);
    }

    return categories.map((cat) =>
      this.toCategoryResponse(cat, subsByCat.get(String(cat._id)) ?? []),
    );
  }

  async findOne(userId: string, id: string): Promise<CategoryResponse> {
    const userObjId = new Types.ObjectId(userId);
    const catObjId = new Types.ObjectId(id);
    const category = await this.categoryModel
      .findOne({ _id: catObjId, userId: { $in: [null, userObjId] } })
      .lean()
      .exec();

    if (!category) {
      throw new NotFoundException(`Category #${id} not found`);
    }

    const subs = await this.subcategoryModel
      .find({
        categoryId: catObjId,
        userId: { $in: [null, userObjId] },
      })
      .sort({ name: 1 })
      .lean()
      .exec();

    return this.toCategoryResponse(
      category,
      subs.map((s) => this.toSubcategoryResponse(s)),
    );
  }

  async create(
    userId: string,
    dto: CreateCategoryDto,
  ): Promise<CategoryResponse> {
    const userObjId = new Types.ObjectId(userId);
    const trimmedName = dto.name.trim();
    const existing = await this.findVisibleByNameInsensitive(
      userObjId,
      trimmedName,
    );
    if (existing) {
      throw new ConflictException(`Category "${trimmedName}" already exists`);
    }

    const saved = await this.categoryModel.create({
      userId: userObjId,
      name: trimmedName,
      color: dto.color ?? '#6366f1',
      icon: dto.icon ?? 'tag',
    });

    const uniqueSubNames = this.dedupeSubcategoryNames(dto.subcategories ?? []);
    if (uniqueSubNames.length > 0) {
      await this.seedSubcategoriesForCategory(
        saved._id,
        userObjId,
        uniqueSubNames,
      );
    }

    return this.findOne(userId, String(saved._id));
  }

  async update(
    userId: string,
    id: string,
    dto: UpdateCategoryDto,
  ): Promise<CategoryResponse> {
    const userObjId = new Types.ObjectId(userId);
    const catObjId = new Types.ObjectId(id);
    const category = await this.categoryModel
      .findOne({ _id: catObjId, userId: { $in: [null, userObjId] } })
      .exec();

    if (!category) {
      throw new NotFoundException(`Category #${id} not found`);
    }

    if (category.userId === null) {
      throw new ForbiddenException('Default categories cannot be modified');
    }

    if (dto.name !== undefined) {
      const trimmedName = dto.name.trim();
      const existing = await this.findVisibleByNameInsensitive(
        userObjId,
        trimmedName,
      );
      if (existing && String(existing._id) !== id) {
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

    await category.save();
    return this.findOne(userId, id);
  }

  async remove(
    userId: string,
    id: string,
  ): Promise<{ deleted: true; id: string }> {
    const userObjId = new Types.ObjectId(userId);
    const catObjId = new Types.ObjectId(id);
    const category = await this.categoryModel
      .findOne({ _id: catObjId, userId: { $in: [null, userObjId] } })
      .lean()
      .exec();

    if (!category) {
      throw new NotFoundException(`Category #${id} not found`);
    }

    if (category.userId === null) {
      throw new ForbiddenException('Default categories cannot be deleted');
    }

    const expenseCount = await this.expenseModel.countDocuments({
      categoryId: catObjId,
      userId: userObjId,
    });
    if (expenseCount > 0) {
      throw new ConflictException(
        `Cannot delete "${category.name}" because ${expenseCount} expense(s) use it`,
      );
    }

    await this.subcategoryModel.deleteMany({
      categoryId: catObjId,
      userId: userObjId,
    });
    await this.categoryModel.deleteOne({ _id: catObjId, userId: userObjId });
    return { deleted: true, id };
  }

  async createSubcategory(
    userId: string,
    categoryId: string,
    dto: CreateSubcategoryDto,
  ): Promise<SubcategoryResponse> {
    const userObjId = new Types.ObjectId(userId);
    const catObjId = new Types.ObjectId(categoryId);
    const category = await this.findOne(userId, categoryId);

    const trimmedName = dto.name.trim();
    const existing = await this.findVisibleSubcategoryByNameInsensitive(
      catObjId,
      userObjId,
      trimmedName,
    );
    if (existing) {
      throw new ConflictException(
        `Subcategory "${trimmedName}" already exists under "${category.name}"`,
      );
    }

    const saved = await this.subcategoryModel.create({
      name: trimmedName,
      categoryId: catObjId,
      userId: userObjId,
    });
    return this.toSubcategoryResponse(saved);
  }

  async updateSubcategory(
    userId: string,
    categoryId: string,
    subcategoryId: string,
    dto: UpdateSubcategoryDto,
  ): Promise<SubcategoryResponse> {
    const userObjId = new Types.ObjectId(userId);
    const catObjId = new Types.ObjectId(categoryId);
    const subObjId = new Types.ObjectId(subcategoryId);
    const category = await this.findOne(userId, categoryId);

    const subcategory = await this.subcategoryModel
      .findOne({
        _id: subObjId,
        categoryId: catObjId,
        userId: { $in: [null, userObjId] },
      })
      .exec();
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
      catObjId,
      userObjId,
      trimmedName,
    );
    if (existing && String(existing._id) !== subcategoryId) {
      throw new ConflictException(
        `Subcategory "${trimmedName}" already exists under "${category.name}"`,
      );
    }

    subcategory.name = trimmedName;
    const saved = await subcategory.save();
    return this.toSubcategoryResponse(saved);
  }

  async removeSubcategory(
    userId: string,
    categoryId: string,
    subcategoryId: string,
  ): Promise<{ deleted: true; id: string }> {
    const userObjId = new Types.ObjectId(userId);
    const catObjId = new Types.ObjectId(categoryId);
    const subObjId = new Types.ObjectId(subcategoryId);
    await this.findOne(userId, categoryId);

    const subcategory = await this.subcategoryModel
      .findOne({
        _id: subObjId,
        categoryId: catObjId,
        userId: { $in: [null, userObjId] },
      })
      .lean()
      .exec();
    if (!subcategory) {
      throw new NotFoundException(
        `Subcategory #${subcategoryId} not found under category #${categoryId}`,
      );
    }

    if (subcategory.userId === null) {
      throw new ForbiddenException('Default subcategories cannot be deleted');
    }

    const expenseCount = await this.expenseModel.countDocuments({
      subcategoryId: subObjId,
      userId: userObjId,
    });
    if (expenseCount > 0) {
      throw new ConflictException(
        `Cannot delete "${subcategory.name}" because ${expenseCount} expense(s) use it`,
      );
    }

    await this.subcategoryModel.deleteOne({
      _id: subObjId,
      categoryId: catObjId,
      userId: userObjId,
    });
    return { deleted: true, id: subcategoryId };
  }

  private async seedSubcategoriesForCategory(
    categoryId: Types.ObjectId,
    userId: Types.ObjectId | null,
    names: string[],
  ): Promise<void> {
    for (const rawName of names) {
      const name = rawName.trim();
      if (!name) continue;
      const existing = await this.subcategoryModel
        .findOne({
          categoryId,
          userId,
          name: { $regex: new RegExp(`^${escapeRegex(name)}$`, 'i') },
        })
        .exec();
      if (!existing) {
        await this.subcategoryModel.create({
          name,
          categoryId,
          userId,
        });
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
    userId: Types.ObjectId,
    name: string,
  ): Promise<CategoryDocument | null> {
    return this.categoryModel
      .findOne({
        userId: { $in: [null, userId] },
        name: { $regex: new RegExp(`^${escapeRegex(name)}$`, 'i') },
      })
      .exec();
  }

  private async findVisibleSubcategoryByNameInsensitive(
    categoryId: Types.ObjectId,
    userId: Types.ObjectId,
    name: string,
  ): Promise<SubcategoryDocument | null> {
    return this.subcategoryModel
      .findOne({
        categoryId,
        userId: { $in: [null, userId] },
        name: { $regex: new RegExp(`^${escapeRegex(name)}$`, 'i') },
      })
      .exec();
  }

  private toSubcategoryResponse(sub: {
    _id: unknown;
    name: string;
    categoryId: unknown;
    userId?: unknown;
    createdAt: Date;
  }): SubcategoryResponse {
    return {
      id: String(sub._id),
      name: sub.name,
      categoryId: String(sub.categoryId),
      isDefault: sub.userId === null || sub.userId === undefined,
      createdAt: sub.createdAt,
    };
  }

  private toCategoryResponse(
    cat: {
      _id: unknown;
      name: string;
      color: string;
      icon: string;
      userId: unknown;
      createdAt: Date;
    },
    subcategories: SubcategoryResponse[],
  ): CategoryResponse {
    const isDefault = cat.userId === null || cat.userId === undefined;
    return {
      id: String(cat._id),
      name: cat.name,
      color: cat.color,
      icon: cat.icon,
      userId: isDefault ? null : String(cat.userId),
      isDefault,
      subcategories,
      createdAt: cat.createdAt,
    };
  }
}
