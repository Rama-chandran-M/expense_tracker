import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type SubcategoryDocument = HydratedDocument<Subcategory>;

@Schema({
  collection: 'subcategories',
  timestamps: { createdAt: true, updatedAt: false },
})
export class Subcategory {
  @Prop({ required: true, trim: true, maxlength: 80 })
  name: string;

  @Prop({ type: Types.ObjectId, ref: 'Category', required: true, index: true })
  categoryId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User', default: null, index: true })
  userId: Types.ObjectId | null;

  createdAt: Date;
}

export const SubcategorySchema = SchemaFactory.createForClass(Subcategory);
SubcategorySchema.index({ categoryId: 1, userId: 1, name: 1 }, { unique: true });
