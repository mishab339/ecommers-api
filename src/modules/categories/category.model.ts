import { model, Schema, Types } from 'mongoose';

export interface Category {
  id: string;
  name: string;
  parentId: string | null;
}

const categorySchema = new Schema({
  _id: { type: String, default: () => new Types.ObjectId().toHexString() },
  name: { type: String, required: true, trim: true },
  parentId: { type: String, ref: 'Category', default: null },
  ancestors: [{ type: String, ref: 'Category' }],
});

categorySchema.index({ ancestors: 1 });
categorySchema.index({ parentId: 1, name: 1 }, {
  unique: true,
  collation: { locale: 'en', strength: 2 },
});

export const Category = model('Category', categorySchema);
