import bcrypt from 'bcrypt';
import type { RequestHandler } from 'express';
import jwt from 'jsonwebtoken';
import { validateLogin, validateRegistration } from './auth.validation';
import { User } from '../users/user.model';

const fallbackPasswordHash = bcrypt.hash('unused-login-placeholder', 12);

export const register: RequestHandler = async (req, res) => {
  const { name, email, password } = validateRegistration(req.body);
  const passwordHash = await bcrypt.hash(password, 12);
  try {
    const user = await User.create({ name, email, passwordHash });
    res.status(201).json({ user: { id: user.id, name, email, role: user.role } });
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 11000) {
      res.status(409).json({ error: 'Email already registered' });
      return;
    }
    throw error;
  }
};

export const login = (secret: string): RequestHandler => async (req, res) => {
  const { email, password } = validateLogin(req.body);
  const user = await User.findOne({ email }).select('+passwordHash');
  const passwordMatches = await bcrypt.compare(password, user?.passwordHash ?? await fallbackPasswordHash);
  if (!user?.isActive || !passwordMatches) {
    res.status(401).json({ error: 'Invalid credentials' });
    return;
  }
  const accessToken = jwt.sign({}, secret, {
    subject: user.id, issuer: 'riolabs', algorithm: 'HS256', expiresIn: '1h',
  });
  res.set('Cache-Control', 'no-store').json({ accessToken, tokenType: 'Bearer', expiresIn: 3600 });
};

export const getProfile: RequestHandler = (_req, res) => {
  res.json({ user: res.locals.user });
};
