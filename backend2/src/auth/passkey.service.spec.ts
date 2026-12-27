import { BadRequestException, UnauthorizedException } from '@nestjs/common';
import { Types } from 'mongoose';
import { PasskeyService } from './passkey.service';

describe('PasskeyService', () => {
  const mockConfig = {
    get: jest.fn((key: string, fallback: string) => {
      if (key === 'WEBAUTHN_RP_NAME') return 'ExpensePulse';
      if (key === 'WEBAUTHN_RP_ID') return 'expensepulse.example.com';
      if (key === 'WEBAUTHN_ORIGINS') {
        return 'https://expensepulse.example.com,https://localhost';
      }
      return fallback;
    }),
  };

  function makeService(overrides?: {
    userModel?: any;
    credentialModel?: any;
    challengeModel?: any;
    authService?: any;
  }) {
    return new PasskeyService(
      overrides?.userModel ?? {},
      overrides?.credentialModel ?? {},
      overrides?.challengeModel ?? {},
      overrides?.authService ?? {},
      mockConfig as any,
    );
  }

  it('creates registration options and stores a TTL challenge', async () => {
    const userId = new Types.ObjectId();
    const userModel = {
      findById: jest.fn().mockReturnValue({
        exec: jest.fn().mockResolvedValue({
          _id: userId,
          name: 'Ram',
          email: 'ram@example.com',
        }),
      }),
    };
    const credentialModel = {
      find: jest.fn().mockReturnValue({
        exec: jest.fn().mockResolvedValue([
          { credentialId: 'existing-cred-id', transports: ['internal'] },
        ]),
      }),
    };
    const challengeModel = {
      create: jest.fn().mockResolvedValue({}),
    };

    const service = makeService({ userModel, credentialModel, challengeModel });
    const result = await service.createRegistrationOptions(String(userId));

    expect(result.challengeId).toBeTruthy();
    expect(result.options.rp.id).toBe('expensepulse.example.com');
    expect(result.options.rp.name).toBe('ExpensePulse');
    expect(result.options.user.name).toBe('ram@example.com');
    expect(result.options.authenticatorSelection?.userVerification).toBe(
      'required',
    );
    expect(result.options.authenticatorSelection?.residentKey).toBe('required');
    expect(result.options.excludeCredentials).toEqual([
      { id: 'existing-cred-id', transports: ['internal'], type: 'public-key' },
    ]);
    expect(challengeModel.create).toHaveBeenCalledWith(
      expect.objectContaining({
        challengeId: result.challengeId,
        challenge: result.options.challenge,
        type: 'registration',
        userId,
      }),
    );
  });

  it('rejects registration verification when challenge is missing or expired', async () => {
    const challengeModel = {
      findOneAndDelete: jest
        .fn()
        .mockReturnValue({ exec: jest.fn().mockResolvedValue(null) }),
    };
    const service = makeService({ challengeModel });

    await expect(
      service.verifyRegistration(
        new Types.ObjectId().toString(),
        'missing-id',
        {},
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('creates discoverable login options when email is omitted', async () => {
    const challengeModel = {
      create: jest.fn().mockResolvedValue({}),
    };
    const service = makeService({ challengeModel });

    const result = await service.createAuthenticationOptions();

    expect(result.challengeId).toBeTruthy();
    expect(result.options.rpId).toBe('expensepulse.example.com');
    expect(result.options.allowCredentials).toBeUndefined();
    expect(result.options.userVerification).toBe('required');
    expect(challengeModel.create).toHaveBeenCalledWith(
      expect.objectContaining({
        challengeId: result.challengeId,
        type: 'authentication',
      }),
    );
  });

  it('scopes login options to user credentials when email is provided', async () => {
    const userId = new Types.ObjectId();
    const userModel = {
      findOne: jest.fn().mockReturnValue({
        exec: jest.fn().mockResolvedValue({ _id: userId }),
      }),
    };
    const credentialModel = {
      find: jest.fn().mockReturnValue({
        exec: jest.fn().mockResolvedValue([
          { credentialId: 'cred-1', transports: ['internal'] },
        ]),
      }),
    };
    const challengeModel = {
      create: jest.fn().mockResolvedValue({}),
    };
    const service = makeService({ userModel, credentialModel, challengeModel });

    const result = await service.createAuthenticationOptions('RAM@Example.com');

    expect(result.options.allowCredentials).toEqual([
      { id: 'cred-1', transports: ['internal'], type: 'public-key' },
    ]);
  });

  it('rejects email-based login options when user has no passkeys', async () => {
    const userId = new Types.ObjectId();
    const userModel = {
      findOne: jest.fn().mockReturnValue({
        exec: jest.fn().mockResolvedValue({ _id: userId }),
      }),
    };
    const credentialModel = {
      find: jest.fn().mockReturnValue({
        exec: jest.fn().mockResolvedValue([]),
      }),
    };
    const service = makeService({ userModel, credentialModel });

    await expect(
      service.createAuthenticationOptions('ram@example.com'),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('rejects authentication verification when challenge is expired', async () => {
    const challengeModel = {
      findOneAndDelete: jest
        .fn()
        .mockReturnValue({ exec: jest.fn().mockResolvedValue(null) }),
    };
    const service = makeService({ challengeModel });

    await expect(
      service.verifyAuthentication('expired-challenge', {}),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('omits raw publicKey bytes from listCredentials output', async () => {
    const credId = new Types.ObjectId();
    const createdAt = new Date('2026-12-27T00:00:00Z');
    const credentialModel = {
      find: jest.fn().mockReturnValue({
        sort: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue([
            {
              _id: credId,
              credentialId: 'cred-abc',
              publicKey: 'SECRET-SHOULD-NOT-LEAK',
              deviceType: 'multiDevice',
              backedUp: true,
              transports: ['internal'],
              createdAt,
            },
          ]),
        }),
      }),
    };
    const service = makeService({ credentialModel });

    const list = await service.listCredentials(new Types.ObjectId().toString());

    expect(list).toEqual([
      {
        id: String(credId),
        credentialId: 'cred-abc',
        deviceType: 'multiDevice',
        backedUp: true,
        transports: ['internal'],
        createdAt,
      },
    ]);
    expect((list[0] as any).publicKey).toBeUndefined();
  });
});
