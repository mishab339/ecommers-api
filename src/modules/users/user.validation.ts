import { z } from '@/config/zod';
import { objectIdSchema, paginationSchema, validate } from '@/middleware/validation';

export const userStatusSchema = z.object({
  userId: objectIdSchema,
  body: z.strictObject({ isActive: z.boolean() }),
});

export function validateUserQuery(query: unknown) {
  return validate(paginationSchema, query, 'Invalid page or limit');
}

export function validateUserStatus(userId: unknown, body: unknown) {
  return validate(userStatusSchema, { userId, body }, 'Expected a user ID and boolean isActive');
}
