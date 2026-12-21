import { ApiError } from '../../middleware/errors';
import mongoose from 'mongoose';
import { Product } from '../products/product.model';
import { Order, type Status } from './order.model';

const transitions: Record<Status, Status[]> = {
  Pending: ['Confirmed', 'Cancelled'],
  Confirmed: ['Processing', 'Cancelled'],
  Processing: ['Shipped', 'Cancelled'],
  Shipped: ['Delivered'],
  Delivered: [],
  Cancelled: [],
};

export class OrderConflict extends ApiError {
  constructor(message: string) {
    super(409, message);
  }
}

export async function placeOrder(customerId: string, items: { productId: string; quantity: number }[]) {
  return mongoose.connection.transaction(async session => {
    let totalCents = 0;
    const lines = [];
    for (const { productId, quantity } of items) {
      const product = await Product.findOneAndUpdate({
        _id: productId, deleted: false, status: 'active', stock: { $gte: quantity },
      }, { $inc: { stock: -quantity } }, { session, new: true });
      if (!product) {
        throw new OrderConflict('Product unavailable or insufficient stock');
      }
      const unitPrice = product.effectivePrice;
      const cents = Math.round(unitPrice * 100) * quantity;
      totalCents += cents;
      lines.push({ productId, quantity, unitPrice, subtotal: cents / 100, name: product.name, sku: product.sku });
    }
    return new Order({ customerId, items: lines, total: totalCents / 100 }).save({ session });
  });
}

const cancellationWindowMs = 24 * 60 * 60 * 1000;

export function changeStatus(id: string, status: Status) {
  return transitionOrder(id, status);
}

export function cancelOwnOrder(id: string, customerId: string) {
  return transitionOrder(id, 'Cancelled', { customerId });
}

async function transitionOrder(id: string, status: Status, owner?: { customerId: string }) {
  return mongoose.connection.transaction(async session => {
    const order = await Order.findOne({ _id: id, ...owner }).session(session);
    if (!order) {
      return null;
    }
    if (owner && Date.now() >= order.createdAt.getTime() + cancellationWindowMs) {
      throw new OrderConflict('The 24-hour cancellation window has closed');
    }
    if (!transitions[order.status].includes(status)) {
      throw new OrderConflict('Invalid order status transition');
    }
    if (status === 'Cancelled') {
      for (const item of order.items) {
        const result = await Product.updateOne({ _id: item.productId },
          { $inc: { stock: item.quantity } }, { session });
        if (!result.matchedCount) {
          throw new OrderConflict('Could not restore stock');
        }
      }
    }
    order.status = status;
    return order.save({ session });
  });
}

