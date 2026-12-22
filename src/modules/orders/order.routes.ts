import { validateRequest } from '../../middleware/validation';
import * as rules from './order.validation';
import { Router } from 'express';
import { authorize } from '../auth/middlewares/auth.middleware';
import * as orderController from './order.controller';

export function orderRoutes(secret: string): Router {
  const router = Router();

  router.post('/', authorize(secret, 'customer'),
    validateRequest(req => rules.validateCreateOrder(req.body)),
    orderController.createOrder);
  router.patch('/:id/cancel', authorize(secret, 'customer'),
    validateRequest(req => rules.validateOrderId(req.params.id)),
    orderController.cancelOrder);
  router.patch('/:id/status', authorize(secret, 'admin'),
    validateRequest(req => rules.validateOrderStatus(req.params.id, req.body)),
    orderController.updateOrderStatus);
  router.use(authorize(secret));
  router.get('/',
    validateRequest(req => rules.validateOrderQuery(req.query)),
    orderController.listOrders);
  router.get('/:id',
    validateRequest(req => rules.validateOrderLookup(req.params.id)),
    orderController.getOrder);

  return router;
}
