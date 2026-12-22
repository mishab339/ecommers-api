import { z } from '@/config/zod';
import { objectIdSchema, validate } from '@/middleware/validation';

export const createCategorySchema = z.strictObject({
  name: z.string().trim().min(1).max(120),
  parentId: objectIdSchema.nullable().optional(),
});

export const updateCategorySchema = createCategorySchema.partial().refine(data => Object.keys(data).length > 0);

export function validateCategoryId(id: unknown) {
  return validate(objectIdSchema, id, 'Invalid category ID');
}

export function validateCreateCategory(body: unknown) {
  return validate(createCategorySchema, body, 'Invalid category data');
}

export function validateUpdateCategory(body: unknown) {
  return validate(updateCategorySchema, body, 'Invalid category data');
}
