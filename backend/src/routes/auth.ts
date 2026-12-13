import { Router } from 'express';
import { db } from '../db';
import { requireAuth, signUserToken, type AuthenticatedRequest } from '../middleware/auth';
import type { User } from '../types';

const router = Router();

router.get('/demo-users', (_req, res) => {
  const users = db
    .prepare('SELECT id, name, email, role, state, district, phone, organization FROM users ORDER BY role, id')
    .all() as unknown as User[];
  res.json({ users });
});

router.post('/login', (req, res) => {
  const { email, password, userId } = req.body as {
    email?: string;
    password?: string;
    userId?: number;
  };

  let user: (User & { password?: string }) | undefined;

  if (typeof userId === 'number') {
    user = db
      .prepare('SELECT id, name, email, role, state, district, phone, organization FROM users WHERE id = ?')
      .get(userId) as User | undefined;
  } else if (email && password) {
    user = db
      .prepare('SELECT id, name, email, password, role, state, district, phone, organization FROM users WHERE email = ?')
      .get(email.trim().toLowerCase()) as (User & { password: string }) | undefined;

    if (!user || user.password !== password) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }
    delete user.password;
  } else {
    res.status(400).json({ error: 'Provide email and password, or select a demo user.' });
    return;
  }

  if (!user) {
    res.status(404).json({ error: 'Demo user not found.' });
    return;
  }

  const token = signUserToken(user.id);
  res.json({ token, user });
});

router.get('/me', requireAuth, (req: AuthenticatedRequest, res) => {
  res.json({ user: req.user });
});

export default router;
