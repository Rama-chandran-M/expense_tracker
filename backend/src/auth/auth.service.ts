import {
  ConflictException,
  Injectable,
  OnModuleInit,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { User, UserDocument } from './schemas/user.schema';
import { SignUpDto } from './dto/signup.dto';
import { SignInDto } from './dto/signin.dto';
import { hashPin, signJwt, verifyPin } from './token.util';

export interface PublicUser {
  id: string;
  name: string;
  username: string;
  createdAt: Date;
}

export interface AuthResponse {
  accessToken: string;
  user: PublicUser;
}

@Injectable()
export class AuthService implements OnModuleInit {
  constructor(
    @InjectModel(User.name)
    private readonly userModel: Model<UserDocument>,
    private readonly config: ConfigService,
  ) {}

  async onModuleInit(): Promise<void> {
    try {
      await this.userModel.collection.dropIndex('email_1');
    } catch {
      // Ignore if legacy email unique index does not exist
    }
  }

  async signUp(dto: SignUpDto): Promise<AuthResponse> {
    const username = dto.username.trim().toLowerCase();
    const existing = await this.userModel.findOne({ username }).exec();
    if (existing) {
      throw new ConflictException('This username is already taken');
    }

    const pinHash = await hashPin(dto.pin);
    const savedUser = await this.userModel.create({
      name: dto.name.trim(),
      username,
      pinHash,
    });

    return this.buildAuthResponse(savedUser);
  }

  async signIn(dto: SignInDto): Promise<AuthResponse> {
    const username = dto.username.trim().toLowerCase();
    const user = await this.userModel
      .findOne({ username })
      .select('+pinHash')
      .exec();

    if (!user || !user.pinHash) {
      throw new UnauthorizedException('Invalid username or PIN');
    }

    const valid = await verifyPin(dto.pin, user.pinHash);
    if (!valid) {
      throw new UnauthorizedException('Invalid username or PIN');
    }

    return this.buildAuthResponse(user);
  }

  async getProfile(userId: string): Promise<PublicUser> {
    const user = await this.userModel.findById(userId).exec();
    if (!user) {
      throw new UnauthorizedException('User account no longer exists');
    }
    return this.toPublicUser(user);
  }

  private buildAuthResponse(user: UserDocument): AuthResponse {
    const id = String(user._id);
    const secret = this.config.get<string>(
      'JWT_SECRET',
      'expense-tracker-dev-secret-change-in-prod',
    );
    const expiresInSeconds = Number(
      this.config.get<string>('JWT_EXPIRES_IN_SECONDS', '604800'),
    );
    const accessToken = signJwt(
      { sub: id, username: user.username, name: user.name },
      secret,
      expiresInSeconds,
    );

    return {
      accessToken,
      user: this.toPublicUser(user),
    };
  }

  private toPublicUser(user: UserDocument): PublicUser {
    return {
      id: String(user._id),
      name: user.name,
      username: user.username,
      createdAt: user.createdAt,
    };
  }
}
