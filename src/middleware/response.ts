import type { Response } from 'express';

export function sendSuccess(res: Response, data: unknown, status = 200): void {
  res.status(status).json({ success: true, message: status === 201 ? 'Created' : 'OK', data });
}

export function sendError(res: Response, status: number, message: string, errors?: Record<string, string[]>): void {
  res.status(status).json({ success: false, message, data: null, errors });
}
