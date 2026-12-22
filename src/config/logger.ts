import "dotenv/config";
import { AsyncLocalStorage } from "node:async_hooks";
import pino, { type DestinationStream, type Logger } from "pino";

const isProd = process.env.NODE_ENV === "production";
const isTest = process.env.NODE_ENV === "test";

const SENSITIVE_KEYS = [
  "password",
  "passwordHash",
  "accessToken",
  "refreshToken",
  "refreshTokenHash",
  "authorization",
  "cookie",
  "secret",
  "JWT_SECRET",
  "MONGODB_URI",
  "sessionId",
];

// Matches key at root, 1 level deep, and 2 levels deep
const redactPaths = [
  ...SENSITIVE_KEYS.flatMap((k) => [k, `*.${k}`, `*.*.${k}`]),
  "req.headers",
  "req.body",
  "res.headers",
];

export function createLogger(
  level = process.env.LOG_LEVEL || (isTest ? "silent" : "info"),
  stream?: DestinationStream,
) {
  return pino(
    {
      level,
      base: { service: "riolabs-api" },
      timestamp: pino.stdTimeFunctions.isoTime,
      redact: { paths: redactPaths, remove: true },
      // Show real errors only in development; sanitize in test/production
      ...((isProd || isTest) && {
        serializers: {
          err: () => ({ message: "Error details suppressed" }),
          error: () => ({ message: "Error details suppressed" }),
        },
      }),
    },
    stream ?? process.stdout,
  );
}

export const logger = createLogger();

// Stores a per-request logger (e.g. with requestId) for the lifetime of a request
export const requestContext = new AsyncLocalStorage<Logger>();

export const getLogger = (): Logger => requestContext.getStore() ?? logger;
