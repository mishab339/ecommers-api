import { sendError } from '@/middleware/response';
import { requestLogger } from '@/middleware/requestLogger';
import cors from "cors";
import express from "express";
import { rateLimit } from "express-rate-limit";
import helmet from "helmet";

export function configureSecurity(
  app: express.Express,
  origins: string[],
): void {
  app.disable("x-powered-by");
  app.use(helmet());
  app.use(requestLogger());
  app.use((_req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  });
  app.use(
    rateLimit({
      windowMs: 60_000,
      limit: 120,
      standardHeaders: "draft-7",
      legacyHeaders: false,
      handler: (_req, res) => sendError(res, 429, "Too many requests"),
    }),
  );
  app.use(
    cors({
      origin: origins,
      methods: ["GET", "POST", "PATCH", "DELETE"],
      allowedHeaders: ["Authorization", "Content-Type"],
      exposedHeaders: ["X-Request-Id"],
    }),
  );
  app.use((req, res, next) => {
    const hasBody =
      req.headers["transfer-encoding"] ||
      Number(req.headers["content-length"]) > 0;
    if (hasBody && !req.is("application/json")) {
      sendError(res, 415, 'Expected application/json');
      return;
    }
    next();
  });
  app.use(express.json({ limit: "32kb", inflate: false }));
}
