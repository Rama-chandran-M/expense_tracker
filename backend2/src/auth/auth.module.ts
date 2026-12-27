import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { User, UserSchema } from './schemas/user.schema';
import {
  PasskeyCredential,
  PasskeyCredentialSchema,
} from './schemas/passkey-credential.schema';
import {
  WebAuthnChallenge,
  WebAuthnChallengeSchema,
} from './schemas/webauthn-challenge.schema';
import { AuthService } from './auth.service';
import { PasskeyService } from './passkey.service';
import { AuthController } from './auth.controller';
import { JwtAuthGuard } from './jwt-auth.guard';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: User.name, schema: UserSchema },
      { name: PasskeyCredential.name, schema: PasskeyCredentialSchema },
      { name: WebAuthnChallenge.name, schema: WebAuthnChallengeSchema },
    ]),
  ],
  controllers: [AuthController],
  providers: [AuthService, PasskeyService, JwtAuthGuard],
  exports: [AuthService, PasskeyService, JwtAuthGuard],
})
export class AuthModule {}
