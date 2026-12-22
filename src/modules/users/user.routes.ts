import { validateRequest } from '../../middleware/validation';
import * as rules from './user.validation';
import { Router } from 'express';
import { authorize } from '../auth/middlewares/auth.middleware';
import * as userController from './user.controller';

export function userRoutes(secret: string): Router {
  const router = Router();

  router.use(authorize(secret, 'admin'));
  router.get('/',
    validateRequest(req => rules.validateUserQuery(req.query)),
    userController.listUsers);
  router.patch('/:id/status',
    validateRequest(req => rules.validateUserStatus(req.params.id, req.body)),
    userController.updateUserStatus);

  return router;
}
