import { parse } from 'yaml';
import { authRoutes } from '../../src/modules/auth/auth.routes';
import { userRoutes } from '../../src/modules/users/user.routes';
import { categoryRoutes } from '../../src/modules/categories/category.routes';
import { orderRoutes } from '../../src/modules/orders/order.routes';
import { productRoutes } from '../../src/modules/products/product.routes';
import request from 'supertest';
import { createApp } from '../../src/app';

const app = createApp('documentation-tests');

it('serves the interactive explorer and its local assets', async () => {
  await request(app).get('/docs/').expect(200).expect(/swagger-ui-bundle/);
  await request(app).get('/docs/swagger-ui.css').expect(200).expect('Content-Type', /css/);
  await request(app).get('/docs/swagger-ui-init.js').expect(200).expect(/RioLabs E-commerce API/);
});

it('publishes 24 operations with bearer authentication on protected routes', async () => {
  const { body } = await request(app).get('/openapi.json').expect(200);
  expect(body.openapi).toBe('3.0.3');
  expect(body.servers[0].url).toBe('/api/v1');
  expect(Object.values(body.paths).flatMap(path => Object.keys(path as object))).toHaveLength(24);
  expect(body.paths['/products'].get.security).toEqual([]);
  expect(body.paths['/products'].post.security).toEqual([{ bearerAuth: [] }]);
  expect(body.paths['/orders/{id}/cancel'].patch.parameters[0].required).toBe(true);
  for (const match of JSON.stringify(body).matchAll(/"#\/components\/schemas\/(\w+)"/g)) {
    expect(body.components.schemas[match[1]]).toBeDefined();
  }
});

it('serves equivalent YAML and JSON with resolvable local references', async () => {
  const { body } = await request(app).get('/openapi.json').expect(200);
  const response = await request(app).get('/openapi.yaml').buffer(true).parse((res, done) => {
    let text = '';
    res.setEncoding('utf8');
    res.on('data', chunk => { text += chunk; });
    res.on('end', () => done(null, parse(text)));
  }).expect(200);
  expect(response.body).toEqual(body);
  for (const match of JSON.stringify(body).matchAll(/"\$ref":"#\/([^"]+)"/g)) {
    expect(body).toHaveProperty(match[1].split('/'));
  }
  const schemas = body.components.schemas;
  expect(new RegExp(schemas.ObjectId.pattern).test('64A123456789abcdef123456')).toBe(true);
  expect(schemas.CreateProduct.properties.price.multipleOf).toBe(0.01);
  expect(schemas.UpdateProduct.minProperties).toBe(1);
  expect(schemas.CreateOrder.properties.items.maxItems).toBe(100);
});

it('documents every registered module route exactly once', async () => {
  const { body } = await request(app).get('/openapi.json').expect(200);
  const expected = ['get /health'];
  const routers = { auth: authRoutes, users: userRoutes, categories: categoryRoutes, products: productRoutes, orders: orderRoutes };
  for (const [name, createRouter] of Object.entries(routers)) {
    for (const layer of createRouter('documentation-tests').stack) {
      if (!layer.route) {
        continue;
      }
      const path = ('/' + name + layer.route.path).replace(/\/$/, '').replace(':id', '{id}');
      for (const method of Object.keys(layer.route.methods)) {
        expected.push(method + ' ' + path);
      }
    }
  }
  const actual = Object.entries(body.paths).flatMap(([path, methods]) =>
    Object.keys(methods as object).map(method => method + ' ' + path));
  expect(actual.sort()).toEqual(expected.sort());
});