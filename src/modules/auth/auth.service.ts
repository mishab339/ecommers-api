import { getLogger } from '../../config/logger';
import bcrypt from 'bcrypt';
import { isObjectIdOrHexString } from 'mongoose';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { ApiError } from '@/middleware/errors';
import { User, type Role } from '@/modules/users/user.model';
import { Session } from '@/modules/auth/session.model';

const accessLifetimeSeconds = 15 * 60;
const sessionLifetimeMs = 7 * 24 * 60 * 60 * 1000;

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function generateTokens() {
  const refreshToken = randomBytes(32).toString('hex');
  return {
    refreshToken,
    credentials: { accessTokenId: randomUUID(), refreshTokenHash: hashToken(refreshToken) },
  };
}

function tokenResponse(
  session: InstanceType<typeof Session>,
  refreshToken: string,
  secret: string,
) {
  const remainingSeconds = Math.floor((session.expiresAt.getTime() - Date.now()) / 1000);
  if (remainingSeconds < 1) {
    throw new ApiError(401, 'Session expired');
  }
  const expiresIn = Math.min(accessLifetimeSeconds, remainingSeconds);
  const accessToken = jwt.sign({ sid: session._id.toString() }, secret, {
    subject: session.userId,
    jwtid: session.accessTokenId,
    issuer: 'riolabs',
    algorithm: 'HS256',
    expiresIn,
  });
  return { accessToken, refreshToken, tokenType: 'Bearer', expiresIn, refreshExpiresAt: session.expiresAt };
}

export async function startSession(userId: string, secret: string) {
  const { refreshToken, credentials } = generateTokens();
  const session = await Session.create({
    userId,
    ...credentials,
    expiresAt: new Date(Date.now() + sessionLifetimeMs),
  });
  getLogger().info({ event: 'auth.login', userId }, 'Signed in');
  return tokenResponse(session, refreshToken, secret);
}

export async function refreshSession(currentToken: string, secret: string) {
  const { refreshToken, credentials } = generateTokens();
  // Matching and rotating in one write lets only one concurrent refresh succeed.
  const session = await Session.findOneAndUpdate(
    { refreshTokenHash: hashToken(currentToken), expiresAt: { $gt: new Date() } },
    { $set: credentials },
    { new: true },
  );
  if (!session || !await User.exists({ _id: session.userId, isActive: true })) {
    getLogger().warn({ event: 'auth.refresh_rejected' }, 'Refresh rejected');
    throw new ApiError(401, 'Invalid or expired refresh token');
  }
  getLogger().info({ event: 'auth.refresh', userId: session.userId }, 'Session refreshed');
  return tokenResponse(session, refreshToken, secret);
}

export async function endSession(sessionId: string): Promise<void> {
  await Session.deleteOne({ _id: sessionId });
  getLogger().info({ event: 'auth.logout' }, 'Signed out');
}


function verifyAccessToken(header: string | undefined, secret: string) {
  const token = header?.match(/^Bearer ([^\s]+)$/i)?.[1];
  if (!token) {
    return null;
  }
  try {
    const claims = jwt.verify(token, secret, { algorithms: ['HS256'], issuer: 'riolabs' });
    if (typeof claims === 'string' || !claims.exp || typeof claims.jti !== 'string' ||
        !isObjectIdOrHexString(claims.sid) || !isObjectIdOrHexString(claims.sub)) {
      return null;
    }
    return claims;
  } catch {
    return null;
  }
}

export async function authenticate(header: string | undefined, secret: string, allowed: Role[]) {
  const claims = verifyAccessToken(header, secret);
  if (!claims) {
    throw new ApiError(401, 'Authentication required');
  }

  const session = await Session.exists({
    _id: claims.sid,
    userId: claims.sub,
    accessTokenId: claims.jti,
    expiresAt: { $gt: new Date() },
  });
  if (!session) {
    throw new ApiError(401, 'Authentication required');
  }
  const user = await User.findById(claims.sub).select('name email role isActive');
  if (!user?.isActive) {
    throw new ApiError(401, 'Authentication required');
  }
  if (allowed.length && !allowed.includes(user.role)) {
    throw new ApiError(403, 'Forbidden');
  }
  return { sessionId: claims.sid, user: { id: user.id, name: user.name, email: user.email, role: user.role } };
}

const fallbackPasswordHash = bcrypt.hash('unused-login-placeholder', 12);

export async function register({ name, email, password }: { name: string; email: string; password: string }) {
  const passwordHash = await bcrypt.hash(password, 12);
  try {
    const user = await User.create({ name, email, passwordHash });
    getLogger().info({ event: 'auth.register', userId: user.id }, 'Customer registered');
    return { id: user.id, name, email, role: user.role };
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 11000) {
      throw new ApiError(409, 'Email already registered');
    }
    throw error;
  }
}

export async function login({ email, password }: { email: string; password: string }, secret: string) {
  const user = await User.findOne({ email }).select('+passwordHash');
  const passwordMatches = await bcrypt.compare(password, user?.passwordHash ?? await fallbackPasswordHash);
  if (!user?.isActive || !passwordMatches) {
    getLogger().warn({ event: 'auth.login_rejected' }, 'Sign-in rejected');
    throw new ApiError(401, 'Invalid credentials');
  }
  return startSession(user.id, secret);
}
