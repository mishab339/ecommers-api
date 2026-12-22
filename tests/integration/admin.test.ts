import { randomUUID } from 'node:crypto';
import bcrypt from 'bcrypt';
import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../../src/app';
import { connectDatabase } from '../../src/config/database';
import { User } from '../../src/modules/users/user.model';

jest.setTimeout(30000);
const database = 'riolabs_test_' + randomUUID().replaceAll('-', '');
const api = request(createApp(randomUUID()));
const categories = '/api/v1/categories';
const users = '/api/v1/users';
const password = 'integration-only';
let admin: string;
let customer: string;
let customerId: string;
let adminId: string;

async function login(email: string): Promise<string> {
  const result = await api.post('/api/v1/auth/login').send({ email, password }).expect(200);
  return 'Bearer ' + result.body.data.accessToken;
}

beforeAll(async () => {
  await connectDatabase('mongodb://' + (process.env.TEST_MONGO_HOST ?? '127.0.0.1:27018') + '/' + database + '?replicaSet=rs0');
  const account = await User.create({
    name: 'Admin', email: 'admin@example.com', passwordHash: await bcrypt.hash(password, 10), role: 'admin',
  });
  adminId = account.id;
  admin = await login(account.email);
  const result = await api.post('/api/v1/auth/register')
    .send({ name: 'Customer', email: 'user@example.com', password }).expect(201);
  customerId = result.body.data.user.id;
  customer = await login(result.body.data.user.email);
});

afterAll(async () => {
  if (mongoose.connection.name === database && mongoose.connection.readyState === 1) {
    await mongoose.connection.dropDatabase();
  }
  await mongoose.disconnect();
});

it('restricts administration, paginates users and enforces deactivation', async () => {
  await api.get(users).expect(401);
  await api.get(users).set('Authorization', customer).expect(403);
  const result = await api.get(users + '?limit=1').set('Authorization', admin).expect(200);
  expect(result.body.data.total).toBe(2);
  expect(result.body.data.users).toHaveLength(1);
  expect(result.body.data.users[0]).not.toHaveProperty('passwordHash');
  const status = (id: string, isActive: boolean) => api.patch(users + '/' + id + '/status')
    .set('Authorization', admin).send({ isActive });
  await status(adminId, false).expect(409);
  await status(customerId, false).expect(200);
  await api.get('/api/v1/auth/me').set('Authorization', customer).expect(401);
  await status(customerId, true).expect(200);
  await api.get('/api/v1/auth/me').set('Authorization', customer).expect(200);
});

async function create(name: string, parentId: string | null = null): Promise<string> {
  const response = await api.post(categories).set('Authorization', admin).send({ name, parentId }).expect(201);
  return response.body.data.category.id;
}

const move = (id: string, parentId: string | null) =>
  api.patch(categories + '/' + id).set('Authorization', admin).send({ parentId });

it('builds the tree, prevents invalid moves and protects child categories', async () => {
  await api.post(categories).set('Authorization', customer).send({ name: 'Denied' }).expect(403);
  const root = await create('Electronics');
  const phones = await create('Phones', root);
  const android = await create('Android', phones);
  const tree = await api.get(categories + '/tree').expect(200);
  expect(tree.body.data.categories[0].children[0].children[0].id).toBe(android);
  await move(root, android).expect(409);
  await move(root, root).expect(409);
  await move(root, new mongoose.Types.ObjectId().toString()).expect(409);
  await api.delete(categories + '/' + phones).set('Authorization', admin).expect(409);
  await move(android, null).expect(200);
  await api.delete(categories + '/' + phones).set('Authorization', admin).expect(204);
  const list = await api.get(categories).expect(200);
  expect(list.body.data.categories).toHaveLength(2);
  expect(list.body.data.categories.every((item: { parentId: string | null }) => item.parentId === null)).toBe(true);
});

it('rejects conflicting concurrent moves', async () => {
  const a = await create('A');
  const b = await create('B');
  const responses = await Promise.all([move(a, b), move(b, a)]);
  expect(responses.map(response => response.status).sort()).toEqual([200, 409]);
});
