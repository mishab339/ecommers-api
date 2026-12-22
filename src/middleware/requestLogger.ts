import { randomUUID } from 'node:crypto';
import type { RequestHandler } from 'express';
import type { Logger } from 'pino';
import pinoHttp from 'pino-http';
import { logger, requestContext } from '../config/logger';

export function requestLogger(baseLogger: Logger = logger): RequestHandler {
  const httpLogger = pinoHttp({
    logger: baseLogger,
    autoLogging: false,
    quietReqLogger: true,
    wrapSerializers: false,
    serializers: {
      req: req => ({ id: req.id, method: req.method }),
      res: res => ({ statusCode: res.statusCode }),
      err: () => ({ message: 'Request failed' }),
    },
    genReqId: (_req, res) => {
      const requestId = randomUUID();
      res.setHeader('X-Request-Id', requestId);
      return requestId;
    },
  });

  return (req, res, next) => {
    const basePath = req.path.match(/^\/api\/v1\/(auth|categories|products|orders|users)\b/)?.[0] ?? '';
    httpLogger(req, res, () => {
      const start = performance.now();
      res.once('close', () => {
        const status = res.statusCode;
        const level = status >= 500 ? 'error' : status >= 400 || !res.writableFinished ? 'warn' : 'info';
        req.log[level]({
          event: 'http.request',
          method: req.method,
          route: req.route ? basePath + req.route.path : undefined,
          status,
          durationMs: Math.round(performance.now() - start),
          actorId: res.locals.user?.id,
        }, res.writableFinished ? 'Request completed' : 'Request interrupted');
      });
      requestContext.run(req.log, next);
    });
  };
}
