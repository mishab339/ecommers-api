import type { ErrorRequestHandler } from 'express';
import mongoose from 'mongoose';

export class ApiError extends Error {
  constructor(readonly status: number, message: string, readonly fields?: Record<string, string[]>) {
    super(message);
  }
}

export const handleError: ErrorRequestHandler = (error, req, res, next) => {
  if (res.headersSent) {
    return next(error);
  }

  if (error instanceof ApiError) {
    res.status(error.status).json({ error: error.message, fields: error.fields });
    return;
  }
  if (error?.code === 11000 || error instanceof mongoose.Error.VersionError) {
    res.status(409).json({ error: 'Record conflict' });
    return;
  }
  if (error instanceof mongoose.Error.ValidationError || error instanceof mongoose.Error.CastError) {
    res.status(422).json({ error: 'Invalid data' });
    return;
  }
  const status = error?.status;
  if (Number.isInteger(status) && status >= 400 && status < 500) {
    const messages: Record<number, string> = {
      400: 'Malformed request',
      413: 'Request body too large',
      415: 'Unsupported content encoding or charset',
    };
    res.status(status).json({ error: messages[status] ?? 'Invalid request' });
    return;
  }

  const unavailable = error instanceof mongoose.Error.MongooseServerSelectionError ||
    error instanceof mongoose.mongo.MongoNetworkError ||
    error instanceof mongoose.mongo.MongoServerSelectionError;
  req.log.error({ status: unavailable ? 503 : 500, route: req.route?.path }, 'Request failed');
  res.status(unavailable ? 503 : 500).json({
    error: unavailable ? 'Service temporarily unavailable' : 'Internal server error',
  });
};
