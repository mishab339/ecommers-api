import { Router } from 'express';
import { authorize } from '../auth/auth.middleware';
import * as userController from './user.controller';

export function userRoutes(secret: string): Router {
  const router = Router();

  router.use(authorize(secret, 'admin'));
  router.get('/', userController.listUsers);
  router.patch('/:id/status', userController.updateUserStatus);

  return router;
}
