import { Router } from 'express';
import { authorize } from '../auth/auth.middleware';
import * as categoryController from './category.controller';

export function categoryRoutes(secret: string): Router {
  const router = Router();

  router.get('/tree', categoryController.getCategoryTree);
  router.get('/', categoryController.listCategories);
  router.use(authorize(secret, 'admin'));
  router.post('/', categoryController.createCategory);
  router.patch('/:id', categoryController.updateCategory);
  router.delete('/:id', categoryController.deleteCategory);

  return router;
}
