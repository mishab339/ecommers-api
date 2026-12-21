import request from 'supertest';
import { createApp } from '../../src/app';

const app = createApp('documentation-tests');

it('serves the interactive explorer and its local assets', async () => {
  await request(app).get('/docs/').expect(200).expect(/swagger-ui-bundle/);
  await request(app).get('/docs/swagger-ui.css').expect(200).expect('Content-Type', /css/);
  await request(app).get('/docs/swagger-ui-init.js').expect(200).expect(/RioLabs E-commerce API/);
});

it('publishes 22 operations with bearer authentication on protected routes', async () => {
  const { body } = await request(app).get('/openapi.json').expect(200);
  expect(body.openapi).toBe('3.0.3');
  expect(body.servers[0].url).toBe('/api/v1');
  expect(Object.values(body.paths).flatMap(path => Object.keys(path as object))).toHaveLength(22);
  expect(body.paths['/products'].get.security).toEqual([]);
  expect(body.paths['/products'].post.security).toEqual([{ bearerAuth: [] }]);
  expect(body.paths['/orders/{id}/cancel'].patch.parameters[0].required).toBe(true);
  for (const match of JSON.stringify(body).matchAll(/"#\/components\/schemas\/(\w+)"/g)) {
    expect(body.components.schemas[match[1]]).toBeDefined();
  }
});
