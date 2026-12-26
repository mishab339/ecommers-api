import { Category } from '@/modules/categories/category.model';
import { migrateLegacyCatalog } from '@/modules/categories/category.service';
import { randomUUID } from 'node:crypto';
import { startSession } from '../../src/modules/auth/auth.service';
import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../../src/app';
import { connectDatabase } from '../../src/config/database';
import { User } from '../../src/modules/users/user.model';
import { Product } from '../../src/modules/products/product.model';
import { Order } from '../../src/modules/orders/order.model';

jest.setTimeout(30000);
const database = 'riolabs_test_' + randomUUID().replaceAll('-', '');
const api = request(createApp());
const products = '/api/v1/products';
const orders = '/api/v1/orders';
const categories = '/api/v1/categories';
let admin: string;
let customer: string;
let other: string;
let root: string;
let leaf: string;

async function account(role: string): Promise<string> {
  const user = await User.create({ name: role, role, passwordHash: 'unused', email: randomUUID() + '@example.com' });
  return 'Bearer ' + (await startSession(user.id)).accessToken;
}

async function category(name: string, parentId: string | null = null): Promise<string> {
  const result = await api.post(categories).set('Authorization', admin).send({ name, parentId }).expect(201);
  return result.body.data.category.id;
}

beforeAll(async () => {
  await connectDatabase('mongodb://' + (process.env.TEST_MONGO_HOST ?? '127.0.0.1:27018') + '/' + database + '?replicaSet=rs0');
  admin = await account('admin');
  customer = await account('customer');
  other = await account('customer');
  root = await category('Electronics');
  leaf = await category('Android', await category('Phones', root));
});

afterAll(async () => {
  if (mongoose.connection.name === database && mongoose.connection.readyState === 1) {
    await mongoose.connection.dropDatabase();
  }
  await mongoose.disconnect();
});

function product(sku: string, stock = 3) {
  return { name: 'Phone ' + sku, sku, categoryId: leaf, stock, price: 20, salePrice: 12.35 };
}

async function create(sku: string, stock = 3): Promise<string> {
  const result = await api.post(products).set('Authorization', admin).send(product(sku, stock)).expect(201);
  return result.body.data.product._id;
}

const buy = (items: { productId: string; quantity: number }[], token = customer) =>
  api.post(orders).set('Authorization', token).send({ items });
const stock = async (id: string) => (await Product.findById(id))?.stock;
const status = (id: string, value: string, token = admin) =>
  api.patch(orders + '/' + id + '/status').set('Authorization', token).send({ status: value });

it('protects writes, enforces SKU and category constraints, filters descendants and hides inactive products', async () => {
  await api.post(products).set('Authorization', customer).send(product('X')).expect(403);
  const first = await create('Alpha');
  const second = await create('Beta');
  await api.post(products).set('Authorization', admin).send(product('ALPHA')).expect(409);
  await api.delete(categories + '/' + leaf).set('Authorization', admin).expect(409);
  const edit = (body: object) => api.patch(products + '/' + second).set('Authorization', admin).send(body);
  await edit({ price: 2 }).expect(422);
  await edit({ salePrice: 10 }).expect(200);
  const list = await api.get(products).query({ categoryId: root, search: 'phone', minPrice: 9, maxPrice: 13,
    sort: 'price', limit: 1 }).expect(200);
  expect(list.body.data.total).toBe(2);
  expect(list.body.data.products.map((p: { _id: string }) => p._id)).toEqual([second]);
  await edit({ status: 'inactive' }).expect(200);
  await api.get(products + '/' + second).expect(404);
  await buy([{ productId: second, quantity: 1 }]).expect(409);
  await api.delete(products + '/' + first).set('Authorization', admin).expect(204);
  expect((await api.get(products)).body.data.total).toBe(0);
  expect((await api.get(products + '/admin').set('Authorization', admin)).body.data.total).toBe(1);
});

it('rolls back an entire failed checkout and rejects client prices and duplicate lines', async () => {
  const a = await create('One');
  const b = await create('Two', 0);
  const line = { productId: a, quantity: 1 };
  await buy([line, { productId: b, quantity: 1 }]).expect(409);
  await buy([line, line]).expect(422);
  await api.post(orders).set('Authorization', customer).send({ items: [line], total: 0 }).expect(422);
  expect(await stock(a)).toBe(3);
  expect(await Order.countDocuments()).toBe(0);
});

it('snapshots prices, restricts access and restores inventory only once', async () => {
  const a = await create('Three');
  const b = await create('Four');
  const result = await buy([{ productId: a, quantity: 2 }, { productId: b, quantity: 1 }]).expect(201);
  const id = result.body.data.order._id;
  expect(result.body.data.order.total).toBe(37.05);
  expect(await stock(a)).toBe(1);
  await api.patch(products + '/' + a).set('Authorization', admin).send({ salePrice: 1 }).expect(200);
  const details = await api.get(orders + '/' + id).set('Authorization', customer).expect(200);
  expect(details.body.data.order.items[0].unitPrice).toBe(12.35);
  await api.get(orders + '/' + id).set('Authorization', other).expect(404);
  expect((await api.get(orders).set('Authorization', other)).body.data.total).toBe(0);
  expect((await api.get(orders).set('Authorization', admin)).body.data.total).toBe(1);
  await status(id, 'Confirmed', customer).expect(403);
  await status(id, 'Delivered').expect(409);
  await status(id, 'Confirmed').expect(200);
  await status(id, 'Cancelled').expect(200);
  await status(id, 'Cancelled').expect(409);
  expect(await stock(a)).toBe(3);
  expect(await stock(b)).toBe(3);
});

it('sells the last unit once and enforces delivery transitions', async () => {
  const productId = await create('Last', 1);
  const items = [{ productId, quantity: 1 }];
  const results = await Promise.all([buy(items), buy(items, other)]);
  expect(results.map(result => result.status).sort()).toEqual([201, 409]);
  expect(await stock(productId)).toBe(0);
  const id = results.find(result => result.status === 201)!.body.data.order._id;
  for (const state of ['Confirmed', 'Processing', 'Shipped', 'Delivered']) {
    await status(id, state).expect(200);
  }
  await status(id, 'Cancelled').expect(409);
});

const cancel = (id: string, token = customer) =>
  api.patch(orders + '/' + id + '/cancel').set('Authorization', token);

it('allows only the owner to cancel and restores stock once under concurrent requests', async () => {
  const productId = await create('Cancel');
  const result = await buy([{ productId, quantity: 2 }]).expect(201);
  const id = result.body.data.order._id;
  await cancel(id, other).expect(404);
  await cancel(id, admin).expect(403);
  await api.patch(orders + '/' + id + '/cancel').expect(401);
  await status(id, 'Confirmed').expect(200);
  await status(id, 'Processing').expect(200);
  const results = await Promise.all([cancel(id), cancel(id)]);
  expect(results.map(response => response.status).sort()).toEqual([200, 409]);
  expect((await Order.findById(id))?.status).toBe('Cancelled');
  expect(await stock(productId)).toBe(3);
});

it('closes customer cancellation at 24 hours but preserves admin cancellation', async () => {
  const productId = await create('Expired');
  const result = await buy([{ productId, quantity: 1 }]).expect(201);
  const id = result.body.data.order._id;
  await Order.collection.updateOne({ _id: new mongoose.Types.ObjectId(id) },
    { $set: { createdAt: new Date(Date.now() - 24 * 60 * 60 * 1000) } });
  await cancel(id).expect(409);
  expect(await stock(productId)).toBe(2);
  expect((await Order.findById(id))?.status).toBe('Pending');
  await status(id, 'Cancelled').expect(200);
  expect(await stock(productId)).toBe(3);
});

it('blocks cancellation after shipping even within the first day', async () => {
  const productId = await create('Sent');
  const result = await buy([{ productId, quantity: 1 }]).expect(201);
  const id = result.body.data.order._id;
  for (const state of ['Confirmed', 'Processing', 'Shipped']) {
    await status(id, state).expect(200);
  }
  await cancel(id).expect(409);
  expect(await stock(productId)).toBe(2);
});

it('updates descendant paths and product filters when moving a whole branch', async () => {
  const oldRoot = await category('Music');
  const newRoot = await category('Studio');
  const branch = await category('Instruments', oldRoot);
  const child = await category('Strings', branch);
  const grandchild = await category('Guitars', child);
  const data = { ...product('Guitar'), categoryId: grandchild };
  await api.post(products).set('Authorization', admin).send(data).expect(201);
  const count = async (categoryId: string) => {
    const result = await api.get(products).query({ categoryId }).expect(200);
    return result.body.data.total;
  };
  expect(await count(oldRoot)).toBe(1);
  const moveBranch = (parentId: string | null) => api.patch(categories + '/' + branch)
    .set('Authorization', admin).send({ parentId });
  await moveBranch(newRoot).expect(200);
  expect((await Category.findById(grandchild))?.ancestors).toEqual([newRoot, branch, child]);
  expect(await count(oldRoot)).toBe(0);
  expect(await count(newRoot)).toBe(1);
  await moveBranch(null).expect(200);
  expect((await Category.findById(grandchild))?.ancestors).toEqual([branch, child]);
  expect(await count(branch)).toBe(1);
  expect(await count(newRoot)).toBe(0);
  await api.post(categories).set('Authorization', admin).send({ name: 'INSTRUMENTS' }).expect(409);
});

it('imports an unordered legacy hierarchy once and preserves product references', async () => {
  const parent = new mongoose.Types.ObjectId().toHexString();
  const child = new mongoose.Types.ObjectId().toHexString();
  const legacy = mongoose.connection.collection<{ _id: string; categories: Category[] }>('catalogs');
  await legacy.insertOne({ _id: 'main', categories: [
    { id: child, name: 'Cameras', parentId: parent },
    { id: parent, name: 'Photography', parentId: null },
  ] });
  await Product.create({ ...product('Camera'), categoryId: child, effectivePrice: 12.35 });
  await migrateLegacyCatalog();
  await migrateLegacyCatalog();
  expect((await Category.findById(child))?.ancestors).toEqual([parent]);
  const result = await api.get(products).query({ categoryId: parent }).expect(200);
  expect(result.body.data.products[0].categoryId).toBe(child);
});
