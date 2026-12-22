import { z } from 'zod';
import { objectIdSchema, paginationSchema, validate } from '../../middleware/validation';

const priceSchema = z.number().min(0).max(10_000_000).multipleOf(0.01);

const createProductSchema = z.strictObject({
  name: z.string().trim().min(1).max(160),
  sku: z.string().trim().min(1).max(64).toUpperCase(),
  description: z.string().trim().max(3000).optional(),
  price: priceSchema.positive(),
  salePrice: priceSchema.nullable().optional(),
  stock: z.number().int().min(0).max(100_000_000),
  categoryId: objectIdSchema,
  status: z.enum(['active', 'inactive']).optional(),
});

const updateProductSchema = createProductSchema.partial().refine(data => Object.keys(data).length > 0);

const productQuerySchema = z.strictObject({
  ...paginationSchema.shape,
  search: z.string().trim().min(1).max(100).optional(),
  categoryId: objectIdSchema.optional(),
  minPrice: z.coerce.number().nonnegative().optional(),
  maxPrice: z.coerce.number().nonnegative().optional(),
  sort: z.enum(['price', '-price', 'name', '-name', 'newest']).default('newest'),
}).refine(({ minPrice, maxPrice }) => (minPrice ?? 0) <= (maxPrice ?? Infinity));

export type ProductChanges = z.infer<typeof updateProductSchema>;

export function validateProductQuery(query: unknown) {
  return validate(productQuerySchema, query, 'Invalid product filters');
}

export function validateCreateProduct(body: unknown) {
  return validate(createProductSchema, body, 'Invalid product data');
}

export function validateUpdateProduct(body: unknown) {
  return validate(updateProductSchema, body, 'Invalid product data');
}

export function validateProductId(id: unknown) {
  return validate(objectIdSchema, id, 'Invalid product data');
}

export function validateProductLookup(id: unknown) {
  return validate(objectIdSchema, id, 'Product not found', 404);
}

export type ProductQuery = z.infer<typeof productQuerySchema>;
export type NewProduct = z.infer<typeof createProductSchema>;
