import { randomUUID, createHash } from 'node:crypto';
import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../../src/app';
import { connectDatabase } from '../../src/config/database';
import { Session } from '../../src/modules/auth/session.model';
import { User } from '../../src/modules/users/user.model';

jest.setTimeout(60000);
const database = 'riolabs_test_' + randomUUID().replaceAll('-', '');
const api = request(createApp(randomUUID()));
const credentials = { email: 'sessions@example.com', password: 'test-sessions-only' };
const auth = '/api/v1/auth';
const login = () => api.post(auth + '/login').send(credentials).expect(200);
const refresh = (refreshToken: string) => api.post(auth + '/refresh').send({ refreshToken });
const profile = (token: string) => api.get(auth + '/me').auth(token, { type: 'bearer' });
const logout = (token: string) => api.post(auth + '/logout').auth(token, { type: 'bearer' });

beforeAll(async () => {
  const host = process.env.TEST_MONGO_HOST ?? '127.0.0.1:27018';
  await connectDatabase('mongodb://' + host + '/' + database + '?replicaSet=rs0');
  await api.post(auth + '/register').send({ ...credentials, name: 'Test' }).expect(201);
});

afterAll(async () => {
  if (mongoose.connection.name === database && mongoose.connection.readyState === 1) {
    await mongoose.connection.dropDatabase();
  }
  await mongoose.disconnect();
});

it('stores a digest, rotates once under contention and rejects replay', async () => {
  const body = (await login()).body.data;
  expect(body.expiresIn).toBe(900);
  const stored = await Session.collection.findOne({
    refreshTokenHash: createHash('sha256').update(body.refreshToken).digest('hex'),
  });
  expect(stored).toBeTruthy();
  expect(JSON.stringify(stored)).not.toContain(body.refreshToken);
  await profile(body.refreshToken).expect(401);
  await refresh(body.accessToken).expect(422);
  const attempts = await Promise.all([refresh(body.refreshToken), refresh(body.refreshToken)]);
  expect(attempts.map(response => response.status).sort()).toEqual([200, 401]);
  const next = attempts.find(response => response.status === 200)!.body.data;
  expect(next.refreshToken).not.toBe(body.refreshToken);
  expect(next.refreshExpiresAt).toBe(body.refreshExpiresAt);
  await profile(body.accessToken).expect(401);
  await refresh(body.refreshToken).expect(401);
  await profile(next.accessToken).expect(200);
  await refresh(next.refreshToken).expect(200);
});

it('logs out only the current session and revokes both credentials', async () => {
  const first = (await login()).body.data;
  const second = (await login()).body.data;
  await api.post(auth + '/logout').expect(401);
  await logout(first.accessToken).expect(204);
  await profile(first.accessToken).expect(401);
  await refresh(first.refreshToken).expect(401);
  await profile(second.accessToken).expect(200);
  await refresh(second.refreshToken).expect(200);
});

it('enforces expiration without waiting for MongoDB cleanup', async () => {
  const body = (await login()).body.data;
  await Session.updateMany({}, { expiresAt: new Date(0) });
  await profile(body.accessToken).expect(401);
  await refresh(body.refreshToken).expect(401);
});

it('denies refresh when the account is disabled', async () => {
  const body = (await login()).body.data;
  await User.updateOne({ email: credentials.email }, { isActive: false });
  await refresh(body.refreshToken).expect(401);
});
