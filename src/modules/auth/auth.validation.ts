import { z } from "@/config/zod";
import { validate } from "@/middleware/validation";
import { ApiError } from "@/middleware/errors";

export const loginSchema = z.strictObject({
  email: z.string().trim().toLowerCase().max(254).pipe(z.email()),
  password: z
    .string()
    .min(8)
    .refine((value) => Buffer.byteLength(value) <= 72)
    .openapi({ format: "password", description: "Maximum 72 UTF-8 bytes" }),
});

export const registrationSchema = loginSchema.extend({
  name: z.string().trim().min(1).max(100),
});

export function validateRegistration(body: unknown) {
  const result = registrationSchema.safeParse(body);
  if (!result.success) {
    throw new ApiError(
      422,
      "Invalid registration",
      z.flattenError(result.error).fieldErrors,
    );
  }
  return result.data;
}

export function validateLogin(body: unknown) {
  return validate(loginSchema, body, "Invalid login data");
}

export const refreshTokenSchema = z.strictObject({
  refreshToken: z.string().regex(/^[a-f0-9]{64}$/),
});

export function validateRefreshToken(body: unknown) {
  return validate(refreshTokenSchema, body, "Invalid refresh token");
}
