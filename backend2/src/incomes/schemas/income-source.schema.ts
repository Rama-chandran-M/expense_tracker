import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type IncomeSourceDocument = HydratedDocument<IncomeSource>;

@Schema({
  collection: 'income_sources',
  timestamps: { createdAt: true, updatedAt: false },
})
export class IncomeSource {
  @Prop({ required: true, trim: true, maxlength: 80 })
  name: string;

  @Prop({ required: true, default: '#10b981', maxlength: 20 })
  color: string;

  @Prop({ required: true, default: 'briefcase', maxlength: 40 })
  icon: string;

  @Prop({ type: Types.ObjectId, ref: 'User', default: null, index: true })
  userId: Types.ObjectId | null;

  createdAt: Date;
}

export const IncomeSourceSchema = SchemaFactory.createForClass(IncomeSource);
IncomeSourceSchema.index({ userId: 1, name: 1 }, { unique: true });
