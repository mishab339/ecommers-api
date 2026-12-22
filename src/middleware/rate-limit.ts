// src/middleware/rate-limit.ts
import { rateLimit } from "express-rate-limit";
import { sendError } from "@/middleware/response";

function createLimiter(windowMs: number, limit: number, message: string) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    handler: (_req, res) => sendError(res, 429, message),
  });
}

export const createGlobalRateLimit = () =>
  createLimiter(60_000, 120, "Too many requests");

export const createAuthRateLimit = () =>
  createLimiter(15 * 60 * 1000, 30, "Too many attempts");
