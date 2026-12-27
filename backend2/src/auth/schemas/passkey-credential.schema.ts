import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type PasskeyCredentialDocument = HydratedDocument<PasskeyCredential>;

@Schema({ collection: 'passkey_credentials', timestamps: true })
export class PasskeyCredential {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, index: true })
  userId: Types.ObjectId;

  @Prop({ required: true, unique: true, trim: true })
  credentialId: string;

  /** Base64url-encoded COSE public key bytes (never raw biometric data). */
  @Prop({ required: true })
  publicKey: string;

  @Prop({ required: true, default: 0 })
  counter: number;

  @Prop({
    required: true,
    enum: ['singleDevice', 'multiDevice'],
    default: 'singleDevice',
  })
  deviceType: 'singleDevice' | 'multiDevice';

  @Prop({ required: true, default: false })
  backedUp: boolean;

  @Prop({ type: [String], default: [] })
  transports: string[];

  createdAt: Date;
  updatedAt: Date;
}

export const PasskeyCredentialSchema =
  SchemaFactory.createForClass(PasskeyCredential);
