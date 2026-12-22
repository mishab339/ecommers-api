import { z } from '@/config/zod';
import { objectIdSchema, paginationSchema, validate } from '@/middleware/validation';
import { statuses } from '@/modules/orders/order.model';

export const orderItemSchema = z.strictObject({
  productId: objectIdSchema,
  quantity: z.number().int().min(1).max(1000),
});

export const createOrderSchema = z.strictObject({
  items: z.array(orderItemSchema).min(1).max(100).refine(items => {
    const productIds = new Set(items.map(item => item.productId));
    return productIds.size === items.length;
  }),
});

export const orderStatusSchema = z.object({
  orderId: objectIdSchema,
  body: z.strictObject({ status: z.enum(statuses) }),
});

export function validateCreateOrder(body: unknown) {
  return validate(createOrderSchema, body, 'Provide unique product IDs and positive integer quantities');
}

export function validateOrderStatus(orderId: unknown, body: unknown) {
  return validate(orderStatusSchema, { orderId, body }, 'Invalid order ID or status');
}

export function validateOrderQuery(query: unknown) {
  return validate(paginationSchema, query, 'Invalid pagination');
}

export function validateOrderId(id: unknown) {
  return validate(objectIdSchema, id, 'Invalid order ID');
}

export function validateOrderLookup(id: unknown) {
  return validate(objectIdSchema, id, 'Order not found', 404);
}
