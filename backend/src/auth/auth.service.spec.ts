import {
  ConflictException,
  UnauthorizedException,
} from '@nestjs/common';
import { AuthService } from './auth.service';
import { hashPassword, signJwt, verifyJwt, verifyPassword } from './token.util';

describe('token.util', () => {
  it('hashes and verifies passwords with scrypt', async () => {
    const hash = await hashPassword('super-secret-123');
    expect(hash).toContain(':');
    await expect(verifyPassword('super-secret-123', hash)).resolves.toBe(true);
    await expect(verifyPassword('wrong-password', hash)).resolves.toBe(false);
  });

  it('signs and verifies HS256 JWT tokens', () => {
    const token = signJwt(
      { sub: 7, email: 'alex@example.com', name: 'Alex' },
      'unit-test-secret',
      3600,
    );
    const payload = verifyJwt(token, 'unit-test-secret');
    expect(payload.sub).toBe(7);
    expect(payload.email).toBe('alex@example.com');
    expect(() => verifyJwt(token, 'wrong-secret')).toThrow(
      'Invalid token signature',
    );
  });
});

describe('AuthService', () => {
  const mockConfig = {
    get: jest.fn((key: string, fallback: string) =>
      key === 'JWT_SECRET' ? 'test-secret' : fallback,
    ),
  };

  it('signs up a new user, attaches orphaned rows for first user, and seeds defaults', async () => {
    const usersRepo = {
      findOne: jest.fn().mockResolvedValue(null),
      count: jest.fn().mockResolvedValue(0),
      create: jest.fn((v) => v),
      save: jest.fn(async (v) => ({
        id: 1,
        createdAt: new Date('2026-12-10T00:00:00Z'),
        ...v,
      })),
    };
    const categoriesRepo = { update: jest.fn().mockResolvedValue({}) };
    const expensesRepo = { update: jest.fn().mockResolvedValue({}) };
    const categoriesService = {
      seedDefaultsForUser: jest.fn().mockResolvedValue(undefined),
    };

    const service = new AuthService(
      usersRepo as any,
      categoriesRepo as any,
      expensesRepo as any,
      categoriesService as any,
      mockConfig as any,
    );

    const res = await service.signUp({
      name: 'Ram',
      email: 'Ram@Example.com',
      password: 'password123',
    });

    expect(res.user).toMatchObject({
      id: 1,
      name: 'Ram',
      email: 'ram@example.com',
    });
    expect(res.accessToken.split('.')).toHaveLength(3);
    expect(categoriesRepo.update).toHaveBeenCalledTimes(1);
    expect(expensesRepo.update).toHaveBeenCalledTimes(1);
    expect(categoriesService.seedDefaultsForUser).toHaveBeenCalledWith(1);
  });

  it('throws ConflictException when email already exists', async () => {
    const usersRepo = {
      findOne: jest.fn().mockResolvedValue({ id: 2, email: 'ram@example.com' }),
    };
    const service = new AuthService(
      usersRepo as any,
      {} as any,
      {} as any,
      {} as any,
      mockConfig as any,
    );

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
    const qb = {
      addSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      getOne: jest.fn().mockResolvedValue({
        id: 5,
        name: 'Ram',
        email: 'ram@example.com',
        passwordHash,
        createdAt: new Date('2026-12-10T00:00:00Z'),
      }),
    };
    const usersRepo = { createQueryBuilder: jest.fn(() => qb) };
    const service = new AuthService(
      usersRepo as any,
      {} as any,
      {} as any,
      {} as any,
      mockConfig as any,
    );

    const ok = await service.signIn({
      email: 'ram@example.com',
      password: 'correct-pass',
    });
    expect(ok.user.id).toBe(5);
    expect(ok.accessToken).toBeTruthy();

    await expect(
      service.signIn({
        email: 'ram@example.com',
        password: 'wrong-pass',
      }),
    ).rejects.toThrow(UnauthorizedException);
  });
});
