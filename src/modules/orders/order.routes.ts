import { validateRequest } from '@/middleware/validation';
import * as rules from '@/modules/orders/order.validation';
import { Router } from 'express';
import { authorize } from '@/modules/auth/middlewares/auth.middleware';
import * as orderController from '@/modules/orders/order.controller';

export function orderRoutes(secret: string): Router {
  const router = Router();

  /**
   * @openapi
   * /orders:
   *   post:
   *     operationId: createOrder
   *     tags:
   *       - orders
   *     summary: Check out with distinct product IDs
   *     description: "Access: Customer"
   *     security:
   *       - bearerAuth: []
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             $ref: "#/components/schemas/CreateOrder"
   *           example:
   *             items:
   *               - productId: 64a123456789abcdef123456
   *                 quantity: 2
   *     responses:
   *       "201":
   *         description: Check out with distinct product IDs
   *         content:
   *           application/json:
   *             schema:
   *               $ref: "#/components/schemas/OrderResult"
   *       "401":
   *         $ref: "#/components/responses/Unauthorized"
   *       "403":
   *         $ref: "#/components/responses/Forbidden"
   *       "409":
   *         $ref: "#/components/responses/Conflict"
   *       "422":
   *         $ref: "#/components/responses/InvalidInput"
   *       "429":
   *         $ref: "#/components/responses/RateLimited"
   *       default:
   *         $ref: "#/components/responses/Failure"
   */
  router.post('/', authorize(secret, 'customer'),
    validateRequest(req => rules.validateCreateOrder(req.body)),
    orderController.createOrder);

  /**
   * @openapi
   * /orders/{id}/cancel:
   *   patch:
   *     operationId: cancelOrder
   *     tags:
   *       - orders
   *     summary: Cancel before shipment and within 24 hours
   *     description: "Access: Customer"
   *     security:
   *       - bearerAuth: []
   *     parameters:
   *       - name: id
   *         in: path
   *         required: true
   *         schema:
   *           $ref: "#/components/schemas/ObjectId"
   *     responses:
   *       "200":
   *         description: Cancel before shipment and within 24 hours
   *       "401":
   *         $ref: "#/components/responses/Unauthorized"
   *       "403":
   *         $ref: "#/components/responses/Forbidden"
   *       "404":
   *         $ref: "#/components/responses/NotFound"
   *       "409":
   *         $ref: "#/components/responses/Conflict"
   *       "422":
   *         $ref: "#/components/responses/InvalidInput"
   *       "429":
   *         $ref: "#/components/responses/RateLimited"
   *       default:
   *         $ref: "#/components/responses/Failure"
   */
  router.patch('/:id/cancel', authorize(secret, 'customer'),
    validateRequest(req => rules.validateOrderId(req.params.id)),
    orderController.cancelOrder);

  /**
   * @openapi
   * /orders/{id}/status:
   *   patch:
   *     operationId: updateOrderStatus
   *     tags:
   *       - orders
   *     summary: Advance or cancel an order
   *     description: "Access: Admin"
   *     security:
   *       - bearerAuth: []
   *     parameters:
   *       - name: id
   *         in: path
   *         required: true
   *         schema:
   *           $ref: "#/components/schemas/ObjectId"
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             $ref: "#/components/schemas/OrderStatusUpdate"
   *           example:
   *             status: Confirmed
   *     responses:
   *       "200":
   *         description: Advance or cancel an order
   *         content:
   *           application/json:
   *             schema:
   *               $ref: "#/components/schemas/OrderResult"
   *       "401":
   *         $ref: "#/components/responses/Unauthorized"
   *       "403":
   *         $ref: "#/components/responses/Forbidden"
   *       "404":
   *         $ref: "#/components/responses/NotFound"
   *       "409":
   *         $ref: "#/components/responses/Conflict"
   *       "422":
   *         $ref: "#/components/responses/InvalidInput"
   *       "429":
   *         $ref: "#/components/responses/RateLimited"
   *       default:
   *         $ref: "#/components/responses/Failure"
   */
  router.patch('/:id/status', authorize(secret, 'admin'),
    validateRequest(req => rules.validateOrderStatus(req.params.id, req.body)),
    orderController.updateOrderStatus);
  router.use(authorize(secret));

  /**
   * @openapi
   * /orders:
   *   get:
   *     operationId: listOrders
   *     tags:
   *       - orders
   *     summary: List your orders or all orders as admin
   *     description: "Access: Authenticated"
   *     security:
   *       - bearerAuth: []
   *     parameters:
   *       - $ref: "#/components/parameters/page"
   *       - $ref: "#/components/parameters/limit"
   *     responses:
   *       "200":
   *         description: List your orders or all orders as admin
   *         content:
   *           application/json:
   *             schema:
   *               $ref: "#/components/schemas/Orders"
   *       "401":
   *         $ref: "#/components/responses/Unauthorized"
   *       "422":
   *         $ref: "#/components/responses/InvalidInput"
   *       "429":
   *         $ref: "#/components/responses/RateLimited"
   *       default:
   *         $ref: "#/components/responses/Failure"
   */
  router.get('/',
    validateRequest(req => rules.validateOrderQuery(req.query)),
    orderController.listOrders);

  /**
   * @openapi
   * /orders/{id}:
   *   get:
   *     operationId: getOrder
   *     tags:
   *       - orders
   *     summary: Read an accessible order
   *     description: "Access: Authenticated"
   *     security:
   *       - bearerAuth: []
   *     parameters:
   *       - name: id
   *         in: path
   *         required: true
   *         schema:
   *           $ref: "#/components/schemas/ObjectId"
   *     responses:
   *       "200":
   *         description: Read an accessible order
   *         content:
   *           application/json:
   *             schema:
   *               $ref: "#/components/schemas/OrderResult"
   *       "401":
   *         $ref: "#/components/responses/Unauthorized"
   *       "404":
   *         $ref: "#/components/responses/NotFound"
   *       "422":
   *         $ref: "#/components/responses/InvalidInput"
   *       "429":
   *         $ref: "#/components/responses/RateLimited"
   *       default:
   *         $ref: "#/components/responses/Failure"
   */
  router.get('/:id',
    validateRequest(req => rules.validateOrderLookup(req.params.id)),
    orderController.getOrder);

  return router;
}
