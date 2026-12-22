import type { Request, RequestHandler } from 'express';
import { z } from '../config/zod';
import { ApiError } from './errors';

export const objectIdSchema = z.string().regex(/^[a-fA-F0-9]{24}$/).toLowerCase();

export const paginationSchema = z.object({
  page: z.coerce.number().int().positive().max(1_000_000).default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
});

export function validate<T>(schema: z.ZodType<T>, value: unknown, message: string, status = 422): T {
  const result = schema.safeParse(value);
  if (!result.success) {
    throw new ApiError(status, message);
  }
  return result.data;
}

export function validateRequest(parse: (req: Request) => unknown): RequestHandler {
  return (req, res, next) => {
    res.locals.input = parse(req);
    next();
  };
}
