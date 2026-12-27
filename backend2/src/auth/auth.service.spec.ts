import {
  ConflictException,
  UnauthorizedException,
} from '@nestjs/common';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { Types } from 'mongoose';
import { AuthService } from './auth.service';
import { SignInDto } from './dto/signin.dto';
import { SignUpDto } from './dto/signup.dto';
import { hashPin, signJwt, verifyJwt, verifyPin } from './token.util';

describe('token.util', () => {
  it('hashes and verifies 4-digit PINs with scrypt', async () => {
    const hash = await hashPin('0429');
    await expect(verifyPin('0429', hash)).resolves.toBe(true);
    await expect(verifyPin('9999', hash)).resolves.toBe(false);
    await expect(verifyPin('0429', '')).resolves.toBe(false);
  });

  it('signs and verifies HS256 JWT tokens', () => {
    const userId = new Types.ObjectId().toString();
    const token = signJwt(
      { sub: userId, username: 'alex', name: 'Alex' },
      'unit-test-secret',
      3600,
    );
    const payload = verifyJwt(token, 'unit-test-secret');
    expect(payload.sub).toBe(userId);
    expect(payload.username).toBe('alex');
    expect(() => verifyJwt(token, 'wrong-secret')).toThrow(
      'Invalid token signature',
    );
  });
});

describe('Auth DTO validation', () => {
  it('accepts valid usernames and 4-digit PINs including leading zeros', async () => {
    const signUp = plainToInstance(SignUpDto, {
      name: 'Ram',
      username: 'ram_01.k',
      pin: '0042',
    });
    const signIn = plainToInstance(SignInDto, {
      username: 'ram_01.k',
      pin: '1234',
    });

    await expect(validate(signUp)).resolves.toHaveLength(0);
    await expect(validate(signIn)).resolves.toHaveLength(0);
  });

  it.each(['', 'ab', 'has space', 'bad@name', 'a'.repeat(41)])(
    'rejects invalid signup username %j',
    async (badUsername) => {
      const signUp = plainToInstance(SignUpDto, {
        name: 'Ram',
        username: badUsername,
        pin: '1234',
      });
      const signUpErrors = await validate(signUp);
      expect(signUpErrors.some((e) => e.property === 'username')).toBe(true);
    },
  );

  it.each(['', '123', '12345', '12ab', '12 4'])(
    'rejects invalid PIN %j',
    async (badPin) => {
      const signUp = plainToInstance(SignUpDto, {
        name: 'Ram',
        username: 'ram_01',
        pin: badPin,
      });
      const signIn = plainToInstance(SignInDto, {
        username: 'ram_01',
        pin: badPin,
      });

      const signUpErrors = await validate(signUp);
      const signInErrors = await validate(signIn);
      expect(signUpErrors.some((e) => e.property === 'pin')).toBe(true);
      expect(signInErrors.some((e) => e.property === 'pin')).toBe(true);
    },
  );
});

describe('AuthService (MongoDB)', () => {
  const mockConfig = {
    get: jest.fn((key: string, fallback: string) =>
      key === 'JWT_SECRET' ? 'test-secret' : fallback,
    ),
  };

  it('signs up a new user without copying or duplicating global default categories', async () => {
    const userId = new Types.ObjectId();
    const userModel = {
      findOne: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue(null) }),
      create: jest.fn().mockResolvedValue({
        _id: userId,
        name: 'Ram',
        username: 'ram_01',
        createdAt: new Date('2026-12-11T00:00:00Z'),
      }),
    };

    const service = new AuthService(userModel as any, mockConfig as any);

    const res = await service.signUp({
      name: 'Ram',
      username: 'Ram_01',
      pin: '1234',
    });

    expect(res.user.id).toBe(String(userId));
    expect(res.user.username).toBe('ram_01');
    expect(userModel.create).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Ram',
        username: 'ram_01',
        pinHash: expect.any(String),
      }),
    );
  });

  it('throws ConflictException when username already exists', async () => {
    const userModel = {
      findOne: jest.fn().mockReturnValue({
        exec: jest.fn().mockResolvedValue({ _id: new Types.ObjectId() }),
      }),
    };
    const service = new AuthService(userModel as any, mockConfig as any);

    await expect(
      service.signUp({
        name: 'Ram',
        username: 'ram_01',
        pin: '1234',
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('verifies PIN on sign in and rejects wrong PIN', async () => {
    const pinHash = await hashPin('4321');
    const userId = new Types.ObjectId();
    const userModel = {
      findOne: jest.fn().mockReturnValue({
        select: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue({
            _id: userId,
            name: 'Ram',
            username: 'ram_01',
            pinHash,
            createdAt: new Date('2026-12-11T00:00:00Z'),
          }),
        }),
      }),
    };
    const service = new AuthService(userModel as any, mockConfig as any);

    const ok = await service.signIn({
      username: 'ram_01',
      pin: '4321',
    });
    expect(ok.user.id).toBe(String(userId));

    await expect(
      service.signIn({
        username: 'ram_01',
        pin: '9999',
      }),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('rejects sign in when user record has no pinHash', async () => {
    const userModel = {
      findOne: jest.fn().mockReturnValue({
        select: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue({
            _id: new Types.ObjectId(),
            name: 'Ram',
            username: 'ram_01',
            createdAt: new Date('2026-12-11T00:00:00Z'),
          }),
        }),
      }),
    };
    const service = new AuthService(userModel as any, mockConfig as any);

    await expect(
      service.signIn({
        username: 'ram_01',
        pin: '1234',
      }),
    ).rejects.toThrow(UnauthorizedException);
  });
});
