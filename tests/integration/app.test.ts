import request from 'supertest';
import { createApp } from '../../src/app';

const app = createApp('test-only-secret');

it('reports API liveness without a database', async () => {
  await request(app).get('/api/v1/health').expect(200, { success: true, message: 'OK', data: { status: 'ok' } });
});

it('returns JSON for unknown routes', async () => {
  await request(app).get('/missing').expect(404, { success: false, data: null, message: 'Route not found' });
});
