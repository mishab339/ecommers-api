import { Router } from 'express';
import { authorize } from '../auth/auth.middleware';
import * as orderController from './order.controller';

export function orderRoutes(secret: string): Router {
  const router = Router();

  router.post('/', authorize(secret, 'customer'), orderController.createOrder);
  router.patch('/:id/cancel', authorize(secret, 'customer'), orderController.cancelOrder);
  router.patch('/:id/status', authorize(secret, 'admin'), orderController.updateOrderStatus);
  router.use(authorize(secret));
  router.get('/', orderController.listOrders);
  router.get('/:id', orderController.getOrder);

  return router;
}

