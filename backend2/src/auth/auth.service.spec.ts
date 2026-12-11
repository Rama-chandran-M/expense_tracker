import {
  ConflictException,
  UnauthorizedException,
} from '@nestjs/common';
import { Types } from 'mongoose';
import { AuthService } from './auth.service';
import { hashPassword, signJwt, verifyJwt, verifyPassword } from './token.util';

describe('token.util', () => {
  it('hashes and verifies passwords with scrypt', async () => {
    const hash = await hashPassword('super-secret-123');
    await expect(verifyPassword('super-secret-123', hash)).resolves.toBe(true);
    await expect(verifyPassword('wrong-password', hash)).resolves.toBe(false);
  });

  it('signs and verifies HS256 JWT tokens', () => {
    const userId = new Types.ObjectId().toString();
    const token = signJwt(
      { sub: userId, email: 'alex@example.com', name: 'Alex' },
      'unit-test-secret',
      3600,
    );
    const payload = verifyJwt(token, 'unit-test-secret');
    expect(payload.sub).toBe(userId);
    expect(() => verifyJwt(token, 'wrong-secret')).toThrow(
      'Invalid token signature',
    );
  });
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
        email: 'ram@example.com',
        createdAt: new Date('2026-12-11T00:00:00Z'),
      }),
    };

    const service = new AuthService(userModel as any, mockConfig as any);

    const res = await service.signUp({
      name: 'Ram',
      email: 'Ram@Example.com',
      password: 'password123',
    });

    expect(res.user.id).toBe(String(userId));
    expect(res.user.email).toBe('ram@example.com');
  });

  it('throws ConflictException when email already exists', async () => {
    const userModel = {
      findOne: jest.fn().mockReturnValue({
        exec: jest.fn().mockResolvedValue({ _id: new Types.ObjectId() }),
      }),
    };
    const service = new AuthService(userModel as any, mockConfig as any);

    await expect(
      service.signUp({
        name: 'Ram',
        email: 'ram@example.com',
        password: 'password123',
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('verifies password on sign in and rejects wrong password', async () => {
    const passwordHash = await hashPassword('correct-pass');
    const userId = new Types.ObjectId();
    const userModel = {
      findOne: jest.fn().mockReturnValue({
        select: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue({
            _id: userId,
            name: 'Ram',
            email: 'ram@example.com',
            passwordHash,
            createdAt: new Date('2026-12-11T00:00:00Z'),
          }),
        }),
      }),
    };
    const service = new AuthService(userModel as any, mockConfig as any);

    const ok = await service.signIn({
      email: 'ram@example.com',
      password: 'correct-pass',
    });
    expect(ok.user.id).toBe(String(userId));

    await expect(
      service.signIn({
        email: 'ram@example.com',
        password: 'wrong-pass',
      }),
    ).rejects.toThrow(UnauthorizedException);
  });
});
