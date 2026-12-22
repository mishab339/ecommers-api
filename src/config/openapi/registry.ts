import { z } from "zod";
import {
  OpenAPIRegistry,
  OpenApiGeneratorV3,
  extendZodWithOpenApi,
} from "@asteasolutions/zod-to-openapi";

// Must run once before calling .openapi() on Zod schemas
extendZodWithOpenApi(z);

export const registry = new OpenAPIRegistry();

registry.registerComponent("securitySchemes", "bearerAuth", {
  type: "http",
  scheme: "bearer",
  bearerFormat: "JWT",
});

// Reusable primitives
export const objectIdSchema = z
  .string()
  .regex(/^[0-9a-fA-F]{24}$/, "Invalid ObjectId")
  .openapi({ example: "64a123456789abcdef123456" });

export const idParamSchema = z.object({
  id: objectIdSchema,
});

export const pagingQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

// Standard API envelopes
export const ErrorResponseSchema = z
  .object({
    success: z.literal(false),
    message: z.string(),
    data: z.object({}).nullable(),
    errors: z.record(z.string(), z.array(z.string())).optional(),
  })
  .openapi("Error");

export const successEnvelope = <T extends z.ZodTypeAny>(data: T) =>
  z.object({
    success: z.literal(true),
    message: z.string(),
    data,
  });

export function buildOpenApiDocument() {
  const generator = new OpenApiGeneratorV3(registry.definitions);
  return generator.generateDocument({
    openapi: "3.0.3",
    info: {
      title: "RioLabs E-commerce API",
      version: "1.0.0",
      description:
        "Log in, copy data.accessToken and paste it into Authorize. Replace example IDs with IDs returned by the API.",
    },
    servers: [{ url: "/api/v1" }],
  });
}
