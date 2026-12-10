import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { User } from './entities/user.entity';
import { SignUpDto } from './dto/signup.dto';
import { SignInDto } from './dto/signin.dto';
import { hashPassword, signJwt, verifyPassword } from './token.util';
import { CategoriesService } from '../categories/categories.service';
import { Category } from '../categories/entities/category.entity';
import { Expense } from '../expenses/entities/expense.entity';

export interface PublicUser {
  id: number;
  name: string;
  email: string;
  createdAt: Date;
}

export interface AuthResponse {
  accessToken: string;
  user: PublicUser;
}

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User)
    private readonly usersRepo: Repository<User>,
    @InjectRepository(Category)
    private readonly categoriesRepo: Repository<Category>,
    @InjectRepository(Expense)
    private readonly expensesRepo: Repository<Expense>,
    private readonly categoriesService: CategoriesService,
    private readonly config: ConfigService,
  ) {}

  async signUp(dto: SignUpDto): Promise<AuthResponse> {
    const email = dto.email.trim().toLowerCase();
    const existing = await this.usersRepo.findOne({ where: { email } });
    if (existing) {
      throw new ConflictException(
        'An account with this email already exists',
      );
    }

    const existingUsersCount = await this.usersRepo.count();
    const passwordHash = await hashPassword(dto.password);

    const user = this.usersRepo.create({
      name: dto.name.trim(),
      email,
      passwordHash,
    });
    const savedUser = await this.usersRepo.save(user);

    // If upgrading from a single-user DB before auth existed, attach orphaned rows to the first user
    if (existingUsersCount === 0) {
      await this.categoriesRepo.update(
        { userId: IsNull() },
        { userId: savedUser.id },
      );
      await this.expensesRepo.update(
        { userId: IsNull() },
        { userId: savedUser.id },
      );
    }

    await this.categoriesService.seedDefaultsForUser(savedUser.id);

    return this.buildAuthResponse(savedUser);
  }

  async signIn(dto: SignInDto): Promise<AuthResponse> {
    const email = dto.email.trim().toLowerCase();
    const user = await this.usersRepo
      .createQueryBuilder('user')
      .addSelect('user.passwordHash')
      .where('user.email = :email', { email })
      .getOne();

    if (!user) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const valid = await verifyPassword(dto.password, user.passwordHash);
    if (!valid) {
      throw new UnauthorizedException('Invalid email or password');
    }

    return this.buildAuthResponse(user);
  }

  async getProfile(userId: number): Promise<PublicUser> {
    const user = await this.usersRepo.findOne({ where: { id: userId } });
    if (!user) {
      throw new UnauthorizedException('User account no longer exists');
    }
    return this.toPublicUser(user);
  }

  private buildAuthResponse(user: User): AuthResponse {
    const secret = this.config.get<string>(
      'JWT_SECRET',
      'expense-tracker-dev-secret-change-in-prod',
    );
    const expiresInSeconds = Number(
      this.config.get<string>('JWT_EXPIRES_IN_SECONDS', '604800'),
    );
    const accessToken = signJwt(
      { sub: user.id, email: user.email, name: user.name },
      secret,
      expiresInSeconds,
    );

    return {
      accessToken,
      user: this.toPublicUser(user),
    };
  }

  private toPublicUser(user: User): PublicUser {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      createdAt: user.createdAt,
    };
  }
}
