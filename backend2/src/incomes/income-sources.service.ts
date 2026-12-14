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
import {
  IncomeSource,
  IncomeSourceDocument,
} from './schemas/income-source.schema';
import { Income, IncomeDocument } from './schemas/income.schema';
import { CreateIncomeSourceDto } from './dto/create-income-source.dto';

export interface IncomeSourceResponse {
  id: string;
  name: string;
  color: string;
  icon: string;
  userId: string | null;
  isDefault: boolean;
  createdAt: Date;
}

const DEFAULT_INCOME_SOURCES: Array<{
  name: string;
  color: string;
  icon: string;
}> = [
  { name: 'Salary', color: '#10b981', icon: 'briefcase' },
  { name: 'Freelance', color: '#06b6d4', icon: 'laptop' },
  { name: 'Business', color: '#3b82f6', icon: 'building' },
  { name: 'Investments', color: '#8b5cf6', icon: 'trending-up' },
  { name: 'Rental', color: '#f59e0b', icon: 'home' },
  { name: 'Gifts & Bonus', color: '#ec4899', icon: 'gift' },
  { name: 'Refunds', color: '#14b8a6', icon: 'rotate-ccw' },
  { name: 'Other Income', color: '#64748b', icon: 'coins' },
];

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

@Injectable()
export class IncomeSourcesService implements OnModuleInit {
  private readonly logger = new Logger(IncomeSourcesService.name);
  private seedingPromise: Promise<void> | null = null;

  constructor(
    @InjectModel(IncomeSource.name)
    private readonly sourceModel: Model<IncomeSourceDocument>,
    @InjectModel(Income.name)
    private readonly incomeModel: Model<IncomeDocument>,
  ) {}

  async onModuleInit(): Promise<void> {
    try {
      await this.seedSharedDefaults();
    } catch (err) {
      this.logger.warn(
        `Skipped default income source seeding during init: ${(err as Error).message}`,
      );
    }
  }

  async seedSharedDefaults(): Promise<void> {
    if (this.seedingPromise) {
      return this.seedingPromise;
    }

    this.seedingPromise = (async () => {
      for (const item of DEFAULT_INCOME_SOURCES) {
        const existing = await this.sourceModel
          .findOne({
            userId: null,
            name: { $regex: new RegExp(`^${escapeRegex(item.name)}$`, 'i') },
          })
          .exec();

        if (!existing) {
          await this.sourceModel.create({
            userId: null,
            name: item.name,
            color: item.color,
            icon: item.icon,
          });
        }
      }
    })();

    try {
      await this.seedingPromise;
    } finally {
      this.seedingPromise = null;
    }
  }

  async findAll(userId: string): Promise<IncomeSourceResponse[]> {
    const userObjId = new Types.ObjectId(userId);
    let sources = await this.sourceModel
      .find({ userId: { $in: [null, userObjId] } })
      .sort({ name: 1 })
      .lean()
      .exec();

    if (!sources.some((s) => s.userId === null || s.userId === undefined)) {
      await this.seedSharedDefaults();
      sources = await this.sourceModel
        .find({ userId: { $in: [null, userObjId] } })
        .sort({ name: 1 })
        .lean()
        .exec();
    }

    return sources.map((s) => this.toResponse(s));
  }

  async create(
    userId: string,
    dto: CreateIncomeSourceDto,
  ): Promise<IncomeSourceResponse> {
    const userObjId = new Types.ObjectId(userId);
    const trimmedName = dto.name.trim();
    const existing = await this.sourceModel
      .findOne({
        userId: { $in: [null, userObjId] },
        name: { $regex: new RegExp(`^${escapeRegex(trimmedName)}$`, 'i') },
      })
      .exec();

    if (existing) {
      throw new ConflictException(
        `Income source "${trimmedName}" already exists`,
      );
    }

    const saved = await this.sourceModel.create({
      userId: userObjId,
      name: trimmedName,
      color: dto.color ?? '#10b981',
      icon: dto.icon ?? 'coins',
    });

    return this.toResponse(saved);
  }

  async remove(
    userId: string,
    id: string,
  ): Promise<{ deleted: true; id: string }> {
    const userObjId = new Types.ObjectId(userId);
    const sourceObjId = new Types.ObjectId(id);
    const source = await this.sourceModel
      .findOne({ _id: sourceObjId, userId: { $in: [null, userObjId] } })
      .lean()
      .exec();

    if (!source) {
      throw new NotFoundException(`Income source #${id} not found`);
    }

    if (source.userId === null || source.userId === undefined) {
      throw new ForbiddenException('Default income sources cannot be deleted');
    }

    const usageCount = await this.incomeModel.countDocuments({
      sourceId: sourceObjId,
      userId: userObjId,
    });
    if (usageCount > 0) {
      throw new ConflictException(
        `Cannot delete "${source.name}" because ${usageCount} income entry(s) use it`,
      );
    }

    await this.sourceModel.deleteOne({ _id: sourceObjId, userId: userObjId });
    return { deleted: true, id };
  }

  private toResponse(src: {
    _id: unknown;
    name: string;
    color: string;
    icon: string;
    userId?: unknown;
    createdAt: Date;
  }): IncomeSourceResponse {
    const isDefault = src.userId === null || src.userId === undefined;
    return {
      id: String(src._id),
      name: src.name,
      color: src.color,
      icon: src.icon,
      userId: isDefault ? null : String(src.userId),
      isDefault,
      createdAt: src.createdAt,
    };
  }
}
