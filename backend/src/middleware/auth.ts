import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { db } from '../db';
import type { User } from '../types';

const TOKEN_SECRET = process.env.AUTH_SECRET || 'agrocycle-demo-secret-key';

export interface AuthenticatedRequest extends Request {
  user?: User;
}

export function signUserToken(userId: number): string {
  const payload = Buffer.from(JSON.stringify({ userId })).toString('base64url');
  const sig = crypto.createHmac('sha256', TOKEN_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifyUserToken(token: string): number | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', TOKEN_SECRET).update(payload).digest('base64url');
  if (sig.length !== expectedSig.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expectedSig))) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as { userId?: number };
    return typeof parsed.userId === 'number' ? parsed.userId : null;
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
