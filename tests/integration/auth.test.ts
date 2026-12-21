import request from 'supertest';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { createApp } from '../../src/app';
import { authorize } from '../../src/modules/auth/auth.middleware';
import { User } from '../../src/modules/users/user.model';
import express from 'express';

const secret = 'test-only-secret';
const app = createApp(secret);
const credentials = { email: 'maya@example.com', password: 'test-password' };
const registration = { ...credentials, name: 'Maya' };
const register = '/api/v1/auth/register';
const login = '/api/v1/auth/login';
const profile = '/api/v1/auth/me';

afterEach(() => jest.restoreAllMocks());

it('rejects role injection and invalid passwords', async () => {
  await request(app).post(register).send({ ...registration, role: 'admin' }).expect(422);
  await request(app).post(register).send({ ...registration, password: 'tiny' }).expect(422);
});

it('rejects missing, expired and forged tokens', async () => {
  await request(app).get(profile).expect(401);
  for (const token of [
    jwt.sign({}, secret, { expiresIn: -1, issuer: 'riolabs', subject: new User().id }),
    jwt.sign({}, 'wrong', { expiresIn: 60, issuer: 'riolabs', subject: new User().id }),
  ]) {
    await request(app).get(profile).auth(token, { type: 'bearer' }).expect(401);
  }
});

it('hashes passwords, authenticates customers and enforces current roles and status', async () => {
  const insert = jest.spyOn(User.collection, 'insertOne').mockResolvedValue({ acknowledged: true });
  const created = await request(app).post(register).send(registration).expect(201);
  const stored = insert.mock.calls[0][0];
  expect(created.body.user.role).toBe('customer');
  expect(created.body.user.passwordHash).toBeUndefined();
  expect(await bcrypt.compare(credentials.password, stored.passwordHash)).toBe(true);

  insert.mockRejectedValueOnce(Object.assign(new Error('duplicate'), { code: 11000 }));
  await request(app).post(register).send(registration).expect(409);
  const find = jest.spyOn(User.collection, 'findOne').mockResolvedValue(stored);
  await request(app).post(login).send({ ...credentials, password: 'wrong-pass' }).expect(401);
  const response = await request(app).post(login).send(credentials).expect(200);
  const bearer = 'Bearer ' + response.body.accessToken;
  const me = await request(app).get(profile).set('Authorization', bearer).expect(200);
  expect(me.body).toEqual(created.body);

  const admin = express();
  admin.get('/', authorize(secret, 'admin'), (_req, res) => { res.sendStatus(204); });
  await request(admin).get('/').set('Authorization', bearer).expect(403);
  find.mockResolvedValue({ ...stored, role: 'admin' });
  await request(admin).get('/').set('Authorization', bearer).expect(204);
  find.mockResolvedValue({ ...stored, isActive: false });
  await request(app).get(profile).set('Authorization', bearer).expect(401);
  await request(app).post(login).send(credentials).expect(401);
}, 20000);
