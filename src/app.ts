import { sendSuccess, sendError } from './middleware/response';
import swaggerUi from 'swagger-ui-express';
import { openApi } from './config/openapi';
import { productRoutes } from './modules/products/product.routes';
import { orderRoutes } from './modules/orders/order.routes';
import { categoryRoutes } from './modules/categories/category.routes';
import { userRoutes } from './modules/users/user.routes';
import express from 'express';
import { configureSecurity } from './middleware/security';
import { handleError } from './middleware/errors';
import { authRoutes } from './modules/auth/auth.routes';

export function createApp(secret: string, origins: string[] = []): express.Express {
  const app = express();
  configureSecurity(app, origins);
  app.get('/openapi.json', (_req, res) => { res.json(openApi); });
  app.use('/docs', swaggerUi.serveFiles(openApi), swaggerUi.setup(openApi, { customSiteTitle: 'RioLabs API' }));

  app.get('/api/v1/health', (_req, res) => {
    sendSuccess(res, { status: 'ok' });
  });
  app.use('/api/v1/products', productRoutes(secret));
  app.use('/api/v1/orders', orderRoutes(secret));
  app.use('/api/v1/users', userRoutes(secret));
  app.use('/api/v1/categories', categoryRoutes(secret));
  app.use('/api/v1/auth', authRoutes(secret));

  app.use((_req, res) => {
    sendError(res, 404, 'Route not found');
  });
  app.use(handleError);
  return app;
}
