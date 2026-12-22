import { validateRequest } from '../../middleware/validation';
import * as rules from './category.validation';
import { Router } from 'express';
import { authorize } from '../auth/middlewares/auth.middleware';
import * as categoryController from './category.controller';

export function categoryRoutes(secret: string): Router {
  const router = Router();

  router.get('/tree', categoryController.getCategoryTree);
  router.get('/', categoryController.listCategories);
  router.use(authorize(secret, 'admin'));
  router.post('/',
    validateRequest(req => rules.validateCreateCategory(req.body)),
    categoryController.createCategory);
  router.patch('/:id',
    validateRequest(req => ({ id: rules.validateCategoryId(req.params.id), changes: rules.validateUpdateCategory(req.body) })),
    categoryController.updateCategory);
  router.delete('/:id',
    validateRequest(req => rules.validateCategoryId(req.params.id)),
    categoryController.deleteCategory);

  return router;
}
