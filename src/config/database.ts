import { Order } from '../modules/orders/order.model';
import { Product } from '../modules/products/product.model';
import mongoose from 'mongoose';
import { User } from '../modules/users/user.model';

export async function connectDatabase(uri: string): Promise<void> {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 });
  await Promise.all([User.init(), Product.init(), Order.init()]);
}

