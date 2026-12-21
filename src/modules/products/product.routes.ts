import { Router } from 'express';
import { authorize } from '../auth/auth.middleware';
import * as productController from './product.controller';

export function productRoutes(secret: string): Router {
  const router = Router();

  router.get('/', productController.listProducts(false));
  router.get('/admin', authorize(secret, 'admin'), productController.listProducts(true));
  router.get('/:id', productController.getProduct);
  router.use(authorize(secret, 'admin'));
  router.post('/', productController.createProduct);
  router.patch('/:id', productController.updateProduct);
  router.delete('/:id', productController.deleteProduct);

  return router;
}
