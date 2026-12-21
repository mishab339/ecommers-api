import { randomUUID } from 'node:crypto';
import cors from 'cors';
import express from 'express';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import pinoHttp from 'pino-http';

export function configureSecurity(app: express.Express, origins: string[]): void {
  app.disable('x-powered-by');
  app.use(helmet());
  app.use(pinoHttp({
    genReqId: (_req, res) => {
      const id = randomUUID();
      res.setHeader('X-Request-Id', id);
      return id;
    },
    quietReqLogger: true,
    autoLogging: process.env.NODE_ENV !== 'test',
    wrapSerializers: false,
    serializers: {
      req: req => ({ id: req.id, method: req.method, route: req.route?.path }),
      res: res => ({ statusCode: res.statusCode }),
      err: () => ({ message: 'Request failed' }),
    },
  }));
  app.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  app.use(rateLimit({
    windowMs: 60_000,
    limit: 120,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { error: 'Too many requests' },
  }));
  app.use(cors({
    origin: origins,
    methods: ['GET', 'POST', 'PATCH', 'DELETE'],
    allowedHeaders: ['Authorization', 'Content-Type'],
    exposedHeaders: ['X-Request-Id'],
  }));
  app.use((req, res, next) => {
    const hasBody = req.headers['transfer-encoding'] || Number(req.headers['content-length']) > 0;
    if (hasBody && !req.is('application/json')) {
      res.status(415).json({ error: 'Expected application/json' });
      return;
    }
    next();
  });
  app.use(express.json({ limit: '32kb', inflate: false }));
}
