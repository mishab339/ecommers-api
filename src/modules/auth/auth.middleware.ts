import type { RequestHandler } from 'express';
import jwt from 'jsonwebtoken';
import { isObjectIdOrHexString } from 'mongoose';
import { User, type Role } from '../users/user.model';

export function authorize(secret: string, ...allowed: Role[]): RequestHandler {
  return async (req, res, next) => {
    const token = req.get('authorization')?.match(/^Bearer ([^\s]+)$/i)?.[1];
    let subject: string | undefined;
    if (token) {
      try {
        const payload = jwt.verify(token, secret, { algorithms: ['HS256'], issuer: 'riolabs' });
        if (typeof payload !== 'string' && payload.exp) {
          subject = payload.sub;
        }
      } catch {
        subject = undefined;
      }
    }

    const user = isObjectIdOrHexString(subject)
      ? await User.findById(subject).select('name email role isActive')
      : null;
    if (!user?.isActive) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    if (allowed.length && !allowed.includes(user.role)) {
      res.status(403).json({ error: 'Forbidden' });
      return;
    }
    res.locals.user = { id: user.id, name: user.name, email: user.email, role: user.role };
    next();
  };
}
