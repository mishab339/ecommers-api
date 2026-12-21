import { ApiError } from '../../middleware/errors';
import type { RequestHandler } from 'express';
import mongoose, { type FilterQuery } from 'mongoose';
import {
  type ProductChanges, validateCreateProduct, validateProductId, validateProductLookup,
  validateProductQuery, validateUpdateProduct,
} from './product.validation';
import { Catalog } from '../categories/category.model';
import { readCategories } from '../categories/category.service';
import { Product } from './product.model';

async function categoryAndDescendantIds(root: string): Promise<string[]> {
  const children = new Map<string, string[]>();
  for (const category of await readCategories()) {
    if (category.parentId) {
      const list = children.get(category.parentId) ?? [];
      list.push(category.id);
      children.set(category.parentId, list);
    }
  }
  const ids = new Set([root]);
  for (const key of ids) {
    for (const child of children.get(key) ?? []) {
      ids.add(child);
    }
  }
  return [...ids];
}

export function listProducts(includeInactive: boolean): RequestHandler {
  return async (req, res) => {
    const { search, categoryId, minPrice, maxPrice, sort, page, limit } = validateProductQuery(req.query);
    const filter: FilterQuery<InstanceType<typeof Product>> = { deleted: false };
    if (!includeInactive) {
      filter.status = 'active';
    }
    if (categoryId) {
      filter.categoryId = { $in: await categoryAndDescendantIds(categoryId) };
    }
    if (search) {
      const pattern = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ name: pattern }, { sku: pattern }, { description: pattern }];
    }
    filter.effectivePrice = { $gte: minPrice ?? 0, $lte: maxPrice ?? 10000000 };
    const ordering = { price: 'effectivePrice', '-price': '-effectivePrice', name: 'name',
      '-name': '-name', newest: '-createdAt' }[sort];
    const [products, total] = await Promise.all([
      Product.find(filter).select('-deleted -__v').sort(ordering + ' _id').skip((page - 1) * limit).limit(limit),
      Product.countDocuments(filter),
    ]);
    res.json({ products, total, page, limit });
  };
}

async function saveProduct(changes: ProductChanges, productId?: string) {
  return mongoose.connection.transaction(async session => {
    const product = productId
      ? await Product.findOne({ _id: productId, deleted: false }).session(session)
      : new Product();
    if (!product) {
      throw new ApiError(404, 'Product not found');
    }
    product.set(changes);
    if (product.salePrice != null && product.salePrice > product.price) {
      throw new ApiError(422, 'Invalid sale price');
    }
    product.effectivePrice = product.salePrice ?? product.price;
    // Serialize product assignment with optimistic category deletion.
    const catalog = await Catalog.updateOne({ _id: 'main', 'categories.id': product.categoryId },
      { $inc: { __v: 1 } }, { session });
    if (!catalog.matchedCount) {
      throw new ApiError(422, 'Invalid category');
    }
    return product.save({ session });
  });
}

export const createProduct: RequestHandler = async (req, res) => {
  const data = validateCreateProduct(req.body);
  const product = await saveProduct(data);
  res.status(201).json({ product });
};

export const updateProduct: RequestHandler = async (req, res) => {
  const productId = validateProductId(req.params.id);
  const changes = validateUpdateProduct(req.body);
  const product = await saveProduct(changes, productId);
  res.json({ product });
};

export const getProduct: RequestHandler = async (req, res) => {
  const productId = validateProductLookup(req.params.id);
  const product = await Product.findOne({ _id: productId, status: 'active', deleted: false });
  if (!product) {
    throw new ApiError(404, 'Product not found');
  }
  res.json({ product });
};

export const deleteProduct: RequestHandler = async (req, res) => {
  const productId = validateProductLookup(req.params.id);
  const result = await Product.updateOne({ _id: productId, deleted: false }, { $set: { deleted: true } });
  res.sendStatus(result.modifiedCount ? 204 : 404);
};
