import type { RequestHandler } from 'express';
import { sendSuccess } from '@/middleware/response';
import * as productService from '@/modules/products/product.service';

export const listProducts = (includeInactive: boolean): RequestHandler => async (_req, res) => {
  const { input } = res.locals;
  const data = await productService.listProducts(input, includeInactive);
  sendSuccess(res, data);
};

export const getProduct: RequestHandler = async (_req, res) => {
  const { input } = res.locals;
  const product = await productService.getProduct(input);
  sendSuccess(res, { product });
};

export const createProduct: RequestHandler = async (_req, res) => {
  const { input } = res.locals;
  const product = await productService.createProduct(input);
  sendSuccess(res, { product }, 201);
};

export const updateProduct: RequestHandler = async (_req, res) => {
  const { input } = res.locals;
  const product = await productService.updateProduct(input.id, input.changes);
  sendSuccess(res, { product });
};

export const deleteProduct: RequestHandler = async (_req, res) => {
  const { input } = res.locals;
  await productService.deleteProduct(input);
  res.status(204).end();
};
