import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { db } from '../db';
import type { User } from '../types';

function getTokenSecret(): string {
  return process.env.AUTH_SECRET || 'agrocycle-demo-secret-key';
}

function getTokenTtlSeconds(): number {
  const parsed = Number(process.env.TOKEN_TTL_SECONDS);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 60 * 60 * 24 * 7; // 7 days
}

export interface AuthenticatedRequest extends Request {
  user?: User;
}

interface TokenPayload {
  userId: number;
  exp: number;
}

export function signUserToken(userId: number, ttlSeconds = getTokenTtlSeconds()): string {
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  const payload = Buffer.from(JSON.stringify({ userId, exp })).toString('base64url');
  const sig = crypto.createHmac('sha256', getTokenSecret()).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifyUserToken(token: string): number | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', getTokenSecret()).update(payload).digest('base64url');
  if (sig.length !== expectedSig.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expectedSig))) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as Partial<TokenPayload>;
    if (typeof parsed.userId !== 'number' || typeof parsed.exp !== 'number') return null;
    if (Math.floor(Date.now() / 1000) >= parsed.exp) return null;
    return parsed.userId;
  } catch {
    return null;
  }
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please log in.' });
    return;
  }
  const token = authHeader.slice(7).trim();
  const userId = verifyUserToken(token);
  if (!userId) {
    res.status(401).json({ error: 'Invalid or expired session token.' });
    return;
  }
  const user = db
    .prepare('SELECT id, name, email, role, state, district, phone, organization FROM users WHERE id = ?')
    .get(userId) as User | undefined;
  if (!user) {
    res.status(401).json({ error: 'User not found.' });
    return;
  }
  req.user = user;
  next();
}
