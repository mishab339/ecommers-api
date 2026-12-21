import { model, Schema } from 'mongoose';

const productSchema = new Schema({
  name: { type: String, required: true },
  sku: { type: String, required: true, unique: true },
  description: { type: String, default: '' },
  price: { type: Number, required: true },
  salePrice: { type: Number, default: null },
  effectivePrice: { type: Number, required: true },
  stock: { type: Number, required: true, min: 0 },
  categoryId: { type: String, required: true },
  status: { type: String, enum: ['active', 'inactive'], default: 'active' },
  deleted: { type: Boolean, default: false },
}, { timestamps: true });

productSchema.index({ deleted: 1, status: 1, categoryId: 1, effectivePrice: 1 });
export const Product = model('Product', productSchema);
