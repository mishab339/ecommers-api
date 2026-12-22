import type { RequestHandler } from 'express';
import { sendSuccess } from '@/middleware/response';
import * as orderService from '@/modules/orders/order.service';

export const createOrder: RequestHandler = async (_req, res) => {
  const { input } = res.locals;
  const order = await orderService.placeOrder(res.locals.user.id, input.items);
  sendSuccess(res, { order }, 201);
};

export const cancelOrder: RequestHandler = async (_req, res) => {
  const { input } = res.locals;
  const order = await orderService.cancelOwnOrder(input, res.locals.user.id);
  sendSuccess(res, { order });
};

export const updateOrderStatus: RequestHandler = async (_req, res) => {
  const { input } = res.locals;
  const order = await orderService.changeStatus(input.orderId, input.body.status);
  sendSuccess(res, { order });
};

export const getOrder: RequestHandler = async (_req, res) => {
  const { input } = res.locals;
  const order = await orderService.getOrder(res.locals.user, input);
  sendSuccess(res, { order });
};

export const listOrders: RequestHandler = async (_req, res) => {
  const { input } = res.locals;
  const data = await orderService.listOrders(res.locals.user, input);
  sendSuccess(res, data);
};
