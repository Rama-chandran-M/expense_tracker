import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type WebAuthnChallengeDocument = HydratedDocument<WebAuthnChallenge>;

@Schema({ collection: 'webauthn_challenges', timestamps: true })
export class WebAuthnChallenge {
  @Prop({ required: true, unique: true })
  challengeId: string;

  @Prop({ required: true })
  challenge: string;

  @Prop({ required: true, enum: ['registration', 'authentication'] })
  type: 'registration' | 'authentication';

  @Prop({ type: Types.ObjectId, ref: 'User', required: false })
  userId?: Types.ObjectId;

  @Prop({
    required: true,
    index: { expireAfterSeconds: 0 },
  })
  expiresAt: Date;
}

export const WebAuthnChallengeSchema =
  SchemaFactory.createForClass(WebAuthnChallenge);
