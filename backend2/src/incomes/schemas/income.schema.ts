import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type IncomeFrequency = 'one-time' | 'weekly' | 'monthly' | 'yearly';
export type IncomeDocument = HydratedDocument<Income>;

@Schema({ collection: 'incomes', timestamps: true })
export class Income {
  @Prop({ required: true, trim: true, maxlength: 160 })
  title: string;

  @Prop({ required: true, type: Number })
  amount: number;

  @Prop({ required: true, index: true })
  incomeDate: string;

  @Prop({
    type: String,
    enum: ['one-time', 'weekly', 'monthly', 'yearly'],
    default: 'one-time',
  })
  frequency: IncomeFrequency;

  @Prop({ type: String, default: null, maxlength: 1000 })
  notes: string | null;

  @Prop({
    type: Types.ObjectId,
    ref: 'IncomeSource',
    required: true,
    index: true,
  })
  sourceId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true, index: true })
  userId: Types.ObjectId;

  createdAt: Date;
  updatedAt: Date;
}

export const IncomeSchema = SchemaFactory.createForClass(Income);
IncomeSchema.index({ userId: 1, incomeDate: -1 });
