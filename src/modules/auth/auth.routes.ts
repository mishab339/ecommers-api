import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { authorize } from './auth.middleware';
import * as authController from './auth.controller';

export function authRoutes(secret: string): Router {
  const router = Router();
  const limit = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 30,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { error: 'Too many attempts' },
  });

  router.post('/register', limit, authController.register);
  router.post('/login', limit, authController.login(secret));
  router.get('/me', authorize(secret), authController.getProfile);

  return router;
}
