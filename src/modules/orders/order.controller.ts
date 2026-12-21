import type { RequestHandler } from 'express';
import { ApiError } from '../../middleware/errors';
import { Order } from './order.model';
import { cancelOwnOrder, changeStatus, placeOrder } from './order.service';
import {
  validateCreateOrder, validateOrderId, validateOrderLookup, validateOrderQuery, validateOrderStatus,
} from './order.validation';

function orderFilter(user: { role: string; id: string }) {
  return user.role === 'admin' ? {} : { customerId: user.id };
}

export const createOrder: RequestHandler = async (req, res) => {
  const { items } = validateCreateOrder(req.body);
  const order = await placeOrder(res.locals.user.id, items);
  res.status(201).json({ order });
};

export const cancelOrder: RequestHandler = async (req, res) => {
  const orderId = validateOrderId(req.params.id);
  const order = await cancelOwnOrder(orderId, res.locals.user.id);
  if (!order) {
    throw new ApiError(404, 'Order not found');
  }
  res.json({ order });
};

export const updateOrderStatus: RequestHandler = async (req, res) => {
  const { orderId, body } = validateOrderStatus(req.params.id, req.body);
  const order = await changeStatus(orderId, body.status);
  if (!order) {
    throw new ApiError(404, 'Order not found');
  }
  res.json({ order });
};

export const listOrders: RequestHandler = async (req, res) => {
  const { page, limit } = validateOrderQuery(req.query);
  const filter = orderFilter(res.locals.user);
  const [orders, total] = await Promise.all([
    Order.find(filter).sort('-createdAt -_id').skip((page - 1) * limit).limit(limit),
    Order.countDocuments(filter),
  ]);
  res.json({ orders, total, page, limit });
};

export const getOrder: RequestHandler = async (req, res) => {
  const orderId = validateOrderLookup(req.params.id);
  const order = await Order.findOne({ ...orderFilter(res.locals.user), _id: orderId });
  if (!order) {
    throw new ApiError(404, 'Order not found');
  }
  res.json({ order });
};
