import "dotenv/config";
import { z } from "zod";

export const env = z
  .object({
    CORS_ORIGINS: z
      .string()
      .default("")
      .transform((value) =>
        value
          .split(",")
          .map((item) => item.trim())
          .filter(Boolean),
      )
      .pipe(
        z.array(
          z
            .url({ protocol: /^https?$/ })
            .refine((value) => new URL(value).origin === value),
        ),
      ),
    PORT: z.coerce.number().int().min(1).max(65535).default(3000),
    MONGODB_URI: z.string().regex(/^mongodb(\+srv)?:\/\/.+/),
    JWT_SECRET: z.string().trim().min(32),
  })
  .parse(process.env);
