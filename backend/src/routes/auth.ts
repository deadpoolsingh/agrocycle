import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { db } from '../db';
import { requireAuth, signUserToken, type AuthenticatedRequest } from '../middleware/auth';
import type { User } from '../types';

const router = Router();

const authLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === 'test',
  message: { error: 'Too many authentication attempts. Please wait a minute and try again.' },
});

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
  email: z.string().trim().email('Valid email is required').transform((e) => e.toLowerCase()),
  password: z.string().min(6, 'Password must be at least 6 characters').max(128),
  role: z.enum(['farmer', 'buyer']),
  state: z.enum(['Punjab', 'Haryana', 'Uttar Pradesh', 'Karnataka']),
  district: z.string().trim().min(2, 'District is required').max(80),
  phone: z.string().trim().min(6, 'Phone number is required').max(25),
  organization: z.string().trim().max(120).optional().nullable(),
});

const loginSchema = z.union([
  z.object({
    userId: z.number().int().positive(),
  }),
  z.object({
    email: z.string().trim().email().transform((e) => e.toLowerCase()),
    password: z.string().min(1),
  }),
]);

router.get('/demo-users', (_req, res) => {
  const users = db
    .prepare('SELECT id, name, email, role, state, district, phone, organization FROM users ORDER BY role, id')
    .all() as unknown as User[];
  res.json({ users });
});

router.post('/register', authLimiter, (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid registration data.' });
    return;
  }

  const { name, email, password, role, state, district, phone, organization } = parsed.data;
  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email) as { id: number } | undefined;
  if (existing) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  const passwordHash = bcrypt.hashSync(password, 10);
  const result = db
    .prepare(
      `INSERT INTO users (name, email, password, role, state, district, phone, organization)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(name, email, passwordHash, role, state, district, phone, organization || null);

  const user = db
    .prepare('SELECT id, name, email, role, state, district, phone, organization FROM users WHERE id = ?')
    .get(result.lastInsertRowid) as unknown as User;

  const token = signUserToken(user.id);
  res.status(201).json({ token, user });
});

router.post('/login', authLimiter, (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Provide email and password, or select a demo user.' });
    return;
  }

  let user: User | undefined;

  if ('userId' in parsed.data) {
    user = db
      .prepare('SELECT id, name, email, role, state, district, phone, organization FROM users WHERE id = ?')
      .get(parsed.data.userId) as User | undefined;
    if (!user) {
      res.status(404).json({ error: 'Demo user not found.' });
      return;
    }
  } else {
    const row = db
      .prepare('SELECT id, name, email, password, role, state, district, phone, organization FROM users WHERE email = ?')
      .get(parsed.data.email) as (User & { password: string }) | undefined;

    if (!row || !bcrypt.compareSync(parsed.data.password, row.password)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }
    const { password: _pw, ...safeUser } = row;
    user = safeUser;
  }

  const token = signUserToken(user.id);
  res.json({ token, user });
});

router.get('/me', requireAuth, (req: AuthenticatedRequest, res) => {
  res.json({ user: req.user });
});

export default router;
