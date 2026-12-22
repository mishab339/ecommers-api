import type { RequestHandler } from 'express';
import { sendSuccess } from '../../middleware/response';
import * as categoryService from './category.service';

export const listCategories: RequestHandler = async (_req, res) => {
  const categories = await categoryService.readCategories();
  sendSuccess(res, { categories });
};

export const getCategoryTree: RequestHandler = async (_req, res) => {
  const categories = await categoryService.getCategoryTree();
  sendSuccess(res, { categories });
};

export const createCategory: RequestHandler = async (_req, res) => {
  const { input } = res.locals;
  const category = await categoryService.createCategory(input);
  sendSuccess(res, { category }, 201);
};

export const updateCategory: RequestHandler = async (_req, res) => {
  const { input } = res.locals;
  const category = await categoryService.updateCategory(input.id, input.changes);
  sendSuccess(res, { category });
};

export const deleteCategory: RequestHandler = async (_req, res) => {
  const { input } = res.locals;
  await categoryService.deleteCategory(input);
  res.status(204).end();
};
