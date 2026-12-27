import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
  type AuthenticationResponseJSON,
  type PublicKeyCredentialCreationOptionsJSON,
  type PublicKeyCredentialRequestOptionsJSON,
  type RegistrationResponseJSON,
} from '@simplewebauthn/server';
import { randomUUID } from 'node:crypto';
import { Model, Types } from 'mongoose';
import { AuthResponse, AuthService } from './auth.service';
import {
  PasskeyCredential,
  PasskeyCredentialDocument,
} from './schemas/passkey-credential.schema';
import { User, UserDocument } from './schemas/user.schema';
import {
  WebAuthnChallenge,
  WebAuthnChallengeDocument,
} from './schemas/webauthn-challenge.schema';

const CHALLENGE_TTL_MS = 5 * 60 * 1000;

export interface PasskeyCredentialSummary {
  id: string;
  credentialId: string;
  deviceType: 'singleDevice' | 'multiDevice';
  backedUp: boolean;
  transports: string[];
  createdAt: Date;
}

@Injectable()
export class PasskeyService {
  constructor(
    @InjectModel(User.name)
    private readonly userModel: Model<UserDocument>,
    @InjectModel(PasskeyCredential.name)
    private readonly credentialModel: Model<PasskeyCredentialDocument>,
    @InjectModel(WebAuthnChallenge.name)
    private readonly challengeModel: Model<WebAuthnChallengeDocument>,
    private readonly authService: AuthService,
    private readonly config: ConfigService,
  ) {}

  private get rpName(): string {
    return this.config.get<string>('WEBAUTHN_RP_NAME', 'ExpensePulse');
  }

  private get rpId(): string {
    return this.config.get<string>('WEBAUTHN_RP_ID', 'localhost').trim();
  }

  private get expectedOrigins(): string[] {
    const raw = this.config.get<string>(
      'WEBAUTHN_ORIGINS',
      'http://localhost:5173,https://localhost',
    );
    return raw
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean)
      .map((origin) =>
        origin.startsWith('http://') || origin.startsWith('https://')
          ? origin.replace(/\/+$/, '')
          : origin,
      );
  }

  async createRegistrationOptions(userId: string): Promise<{
    challengeId: string;
    options: PublicKeyCredentialCreationOptionsJSON;
  }> {
    const user = await this.userModel.findById(userId).exec();
    if (!user) {
      throw new UnauthorizedException('User account no longer exists');
    }

    const userObjectId = new Types.ObjectId(userId);
    const existingCreds = await this.credentialModel
      .find({ userId: userObjectId })
      .exec();

    const options = await generateRegistrationOptions({
      rpName: this.rpName,
      rpID: this.rpId,
      userID: new Uint8Array(Buffer.from(String(user._id), 'utf8')),
      userName: user.email,
      userDisplayName: user.name,
      attestationType: 'none',
      timeout: 60000,
      excludeCredentials: existingCreds.map((cred) => ({
        id: cred.credentialId,
        transports: cred.transports,
      })),
      authenticatorSelection: {
        authenticatorAttachment: 'platform',
        residentKey: 'required',
        requireResidentKey: true,
        userVerification: 'required',
      },
    });

    const challengeId = randomUUID();
    await this.challengeModel.create({
      challengeId,
      challenge: options.challenge,
      type: 'registration',
      userId: userObjectId,
      expiresAt: new Date(Date.now() + CHALLENGE_TTL_MS),
    });

    return { challengeId, options };
  }

  async verifyRegistration(
    userId: string,
    challengeId: string,
    response: Record<string, unknown>,
  ): Promise<{ verified: true; credentialId: string }> {
    const userObjectId = new Types.ObjectId(userId);
    const storedChallenge = await this.challengeModel
      .findOneAndDelete({
        challengeId,
        type: 'registration',
        userId: userObjectId,
        expiresAt: { $gt: new Date() },
      })
      .exec();

    if (!storedChallenge) {
      throw new BadRequestException(
        'Passkey registration challenge expired or invalid. Please try again.',
      );
    }

    let verification;
    try {
      verification = await verifyRegistrationResponse({
        response: response as unknown as RegistrationResponseJSON,
        expectedChallenge: storedChallenge.challenge,
        expectedOrigin: this.expectedOrigins,
        expectedRPID: this.rpId,
        requireUserVerification: true,
      });
    } catch (err) {
      throw new BadRequestException(
        `Passkey verification failed: ${(err as Error).message}`,
      );
    }

    if (!verification.verified || !verification.registrationInfo) {
      throw new BadRequestException('Passkey registration could not be verified.');
    }

    const { credential, credentialDeviceType, credentialBackedUp } =
      verification.registrationInfo;

    const existing = await this.credentialModel
      .findOne({ credentialId: credential.id })
      .exec();
    if (existing) {
      throw new ConflictException('This passkey is already registered.');
    }

    await this.credentialModel.create({
      userId: userObjectId,
      credentialId: credential.id,
      publicKey: Buffer.from(credential.publicKey).toString('base64url'),
      counter: credential.counter ?? 0,
      deviceType: credentialDeviceType,
      backedUp: credentialBackedUp,
      transports: credential.transports ?? [],
    });

    return { verified: true, credentialId: credential.id };
  }

  async createAuthenticationOptions(email?: string): Promise<{
    challengeId: string;
    options: PublicKeyCredentialRequestOptionsJSON;
  }> {
    let allowCredentials:
      | Array<{ id: string; transports?: string[] }>
      | undefined;

    if (email && email.trim()) {
      const normalized = email.trim().toLowerCase();
      const user = await this.userModel.findOne({ email: normalized }).exec();
      if (!user) {
        throw new UnauthorizedException(
          'No passkey is registered for this email address.',
        );
      }
      const creds = await this.credentialModel
        .find({ userId: user._id })
        .exec();
      if (creds.length === 0) {
        throw new UnauthorizedException(
          'Biometric sign-in is not enabled for this account yet. Sign in with password instead.',
        );
      }
      allowCredentials = creds.map((cred) => ({
        id: cred.credentialId,
        transports: cred.transports,
      }));
    }

    const options = await generateAuthenticationOptions({
      rpID: this.rpId,
      timeout: 60000,
      allowCredentials,
      userVerification: 'required',
    });

    const challengeId = randomUUID();
    await this.challengeModel.create({
      challengeId,
      challenge: options.challenge,
      type: 'authentication',
      expiresAt: new Date(Date.now() + CHALLENGE_TTL_MS),
    });

    return { challengeId, options };
  }

  async verifyAuthentication(
    challengeId: string,
    response: Record<string, unknown>,
  ): Promise<AuthResponse> {
    const storedChallenge = await this.challengeModel
      .findOneAndDelete({
        challengeId,
        type: 'authentication',
        expiresAt: { $gt: new Date() },
      })
      .exec();

    if (!storedChallenge) {
      throw new UnauthorizedException(
        'Passkey sign-in challenge expired or invalid. Please try again.',
      );
    }

    const authResponse = response as unknown as AuthenticationResponseJSON;
    if (!authResponse?.id) {
      throw new UnauthorizedException('Invalid passkey assertion payload.');
    }

    const credential = await this.credentialModel
      .findOne({ credentialId: authResponse.id })
      .exec();
    if (!credential) {
      throw new UnauthorizedException(
        'Passkey not recognized. Please sign in with email and password.',
      );
    }

    let verification;
    try {
      verification = await verifyAuthenticationResponse({
        response: authResponse,
        expectedChallenge: storedChallenge.challenge,
        expectedOrigin: this.expectedOrigins,
        expectedRPID: this.rpId,
        requireUserVerification: true,
        credential: {
          id: credential.credentialId,
          publicKey: new Uint8Array(
            Buffer.from(credential.publicKey, 'base64url'),
          ),
          counter: credential.counter,
          transports: credential.transports as never,
        },
      });
    } catch (err) {
      throw new UnauthorizedException(
        `Passkey authentication failed: ${(err as Error).message}`,
      );
    }

    if (!verification.verified) {
      throw new UnauthorizedException('Passkey signature verification failed.');
    }

    const newCounter = verification.authenticationInfo.newCounter;
    if (
      credential.counter > 0 &&
      newCounter > 0 &&
      newCounter <= credential.counter
    ) {
      throw new UnauthorizedException(
        'Passkey replay detected. Please sign in with email and password.',
      );
    }

    credential.counter = Math.max(credential.counter, newCounter);
    credential.backedUp = verification.authenticationInfo.credentialBackedUp;
    await credential.save();

    return this.authService.issueAuthResponse(String(credential.userId));
  }

  async listCredentials(userId: string): Promise<PasskeyCredentialSummary[]> {
    const creds = await this.credentialModel
      .find({ userId: new Types.ObjectId(userId) })
      .sort({ createdAt: -1 })
      .exec();

    return creds.map((cred) => ({
      id: String(cred._id),
      credentialId: cred.credentialId,
      deviceType: cred.deviceType,
      backedUp: cred.backedUp,
      transports: cred.transports,
      createdAt: cred.createdAt,
    }));
  }

  async deleteCredential(
    userId: string,
    id: string,
  ): Promise<{ deleted: true; id: string }> {
    if (!Types.ObjectId.isValid(id)) {
      throw new NotFoundException('Passkey credential not found');
    }
    const deleted = await this.credentialModel
      .findOneAndDelete({
        _id: new Types.ObjectId(id),
        userId: new Types.ObjectId(userId),
      })
      .exec();

    if (!deleted) {
      throw new NotFoundException('Passkey credential not found');
    }

    return { deleted: true, id };
  }
}
