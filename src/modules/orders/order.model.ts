import { model, Schema } from 'mongoose';

export const statuses = ['Pending', 'Confirmed', 'Processing', 'Shipped', 'Delivered', 'Cancelled'] as const;
export type Status = typeof statuses[number];

const lineSchema = new Schema({
  productId: { type: String, required: true },
  name: { type: String, required: true },
  sku: { type: String, required: true },
  quantity: { type: Number, required: true },
  unitPrice: { type: Number, required: true },
  subtotal: { type: Number, required: true },
}, { _id: false });

const orderSchema = new Schema({
  customerId: { type: String, required: true },
  items: { type: [lineSchema], required: true },
  total: { type: Number, required: true },
  status: { type: String, enum: statuses, default: 'Pending', required: true },
}, { timestamps: true });

orderSchema.index({ customerId: 1, createdAt: -1 });
export const Order = model('Order', orderSchema);
