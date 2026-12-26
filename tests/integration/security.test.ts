import request from 'supertest';
import { env } from '@/config/env';
import { createApp } from '../../src/app';
import { User } from '../../src/modules/users/user.model';

const app = createApp();
const login = '/api/v1/auth/login';
const health = '/api/v1/health';

it('sets safe response headers and generates its own request ID', async () => {
  const response = await request(app).get(health).set('X-Request-Id', 'client-id').expect(200);
  expect(response.headers['x-request-id']).toMatch(/^[a-f0-9-]{36}$/);
  expect(response.headers['cache-control']).toBe('no-store');
  expect(response.headers['x-content-type-options']).toBe('nosniff');
  expect(response.headers['x-powered-by']).toBeUndefined();
  expect(response.headers.ratelimit).toContain('limit=120');
});

it('allows browser access only for configured origins', async () => {
  const allowed = 'https://shop.example.com';
  const origins = jest.replaceProperty(env, 'CORS_ORIGINS', [allowed]);
  const configuredApp = createApp();
  origins.restore();
  await request(configuredApp).options(login).set('Origin', allowed)
    .set('Access-Control-Request-Method', 'POST').expect('Access-Control-Allow-Origin', allowed).expect(204);
  const denied = await request(configuredApp).get(health).set('Origin', 'https://other.example.com');
  expect(denied.headers['access-control-allow-origin']).toBeUndefined();
  const defaults = await request(app).get(health).set('Origin', allowed);
  expect(defaults.headers['access-control-allow-origin']).toBeUndefined();
});

it('rejects unsupported, malformed and oversized input without echoing it', async () => {
  await request(app).post(login).type('text').send('example').expect(415);
  await request(app).post(login).type('json').send('{"password":"private"')
    .expect(400, { success: false, data: null, message: 'Malformed request' });
  await request(app).post(login).send({ password: 'x'.repeat(33000) }).expect(413);
  await request(app).post(login).send({ email: { invalid: true }, password: 'example-password' }).expect(422);
});

it('returns generic errors when storage fails', async () => {
  const find = jest.spyOn(User.collection, 'findOne').mockRejectedValue(new Error('private details'));
  try {
    await request(app).post(login).send({ email: 'test@example.com', password: 'example-password' })
      .expect(500, { success: false, data: null, message: 'Internal server error' });
  } finally {
    find.mockRestore();
  }
});

it('throttles repeated login attempts independently from other requests', async () => {
  const isolated = createApp();
  for (let attempt = 0; attempt < 30; attempt++) {
    await request(isolated).post(login).send({}).expect(422);
  }
  await request(isolated).post(login).send({}).expect('Retry-After', /[0-9]+/).expect(429);
  await request(isolated).get(health).expect(200);
});
