import { validateRequest } from '@/middleware/validation';
import * as rules from '@/modules/users/user.validation';
import { Router } from 'express';
import { authorize } from '@/modules/auth/middlewares/auth.middleware';
import * as userController from '@/modules/users/user.controller';

export function userRoutes(secret: string): Router {
  const router = Router();

  router.use(authorize(secret, 'admin'));

  /**
   * @openapi
   * /users:
   *   get:
   *     operationId: listUsers
   *     tags:
   *       - users
   *     summary: List accounts
   *     description: "Access: Admin"
   *     security:
   *       - bearerAuth: []
   *     parameters:
   *       - $ref: "#/components/parameters/page"
   *       - $ref: "#/components/parameters/limit"
   *     responses:
   *       "200":
   *         description: List accounts
   *         content:
   *           application/json:
   *             schema:
   *               $ref: "#/components/schemas/Users"
   *       "401":
   *         $ref: "#/components/responses/Unauthorized"
   *       "403":
   *         $ref: "#/components/responses/Forbidden"
   *       "422":
   *         $ref: "#/components/responses/InvalidInput"
   *       "429":
   *         $ref: "#/components/responses/RateLimited"
   *       default:
   *         $ref: "#/components/responses/Failure"
   */
  router.get('/',
    validateRequest(req => rules.validateUserQuery(req.query)),
    userController.listUsers);

  /**
   * @openapi
   * /users/{id}/status:
   *   patch:
   *     operationId: updateUserStatus
   *     tags:
   *       - users
   *     summary: Activate or deactivate an account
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
   *             $ref: "#/components/schemas/UserStatusUpdate"
   *           example:
   *             isActive: false
   *     responses:
   *       "200":
   *         description: Activate or deactivate an account
   *         content:
   *           application/json:
   *             schema:
   *               $ref: "#/components/schemas/UserStatus"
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
  router.patch('/:id/status',
    validateRequest(req => rules.validateUserStatus(req.params.id, req.body)),
    userController.updateUserStatus);

  return router;
}
