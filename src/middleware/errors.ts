import { sendError } from '@/middleware/response';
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
    sendError(res, error.status, error.message, error.fields);
    return;
  }
  if (error?.code === 11000 || error instanceof mongoose.Error.VersionError) {
    sendError(res, 409, 'Record conflict');
    return;
  }
  if (error instanceof mongoose.Error.ValidationError || error instanceof mongoose.Error.CastError) {
    sendError(res, 422, 'Invalid data');
    return;
  }
  const status = error?.status;
  if (Number.isInteger(status) && status >= 400 && status < 500) {
    const messages: Record<number, string> = {
      400: 'Malformed request',
      413: 'Request body too large',
      415: 'Unsupported content encoding or charset',
    };
    sendError(res, status, messages[status] ?? 'Invalid request');
    return;
  }

  const unavailable = error instanceof mongoose.Error.MongooseServerSelectionError ||
    error instanceof mongoose.mongo.MongoNetworkError ||
    error instanceof mongoose.mongo.MongoServerSelectionError;
  req.log.error({
    event: 'http.failure',
    status: unavailable ? 503 : 500,
    route: req.route?.path,
    cause: unavailable ? 'database_unavailable' : error instanceof TypeError ? 'type_error' : 'unexpected',
  }, 'Request failed');
  sendError(res, unavailable ? 503 : 500, unavailable ? 'Service temporarily unavailable' : 'Internal server error');
};
