import { model, Schema } from 'mongoose';

export const roles = ['customer', 'admin'] as const;
export type Role = typeof roles[number];

const userSchema = new Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true, select: false },
  role: { type: String, enum: roles, required: true, default: 'customer' },
  isActive: { type: Boolean, required: true, default: true },
}, { timestamps: true });

export const User = model('User', userSchema);
