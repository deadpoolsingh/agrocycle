import path from 'node:path';
import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import helmet from 'helmet';
import { resetDemoData } from './db';
import authRouter from './routes/auth';
import bidsRouter from './routes/bids';
import hotspotsRouter from './routes/hotspots';
import impactRouter from './routes/impact';
import listingsRouter from './routes/listings';
import paymentsRouter from './routes/payments';
import transactionsRouter from './routes/transactions';

export function createApp() {
  const app = express();

  const allowedOrigins = (process.env.CORS_ORIGIN || 'http://localhost:5173')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );
  app.use(
    cors({
      origin(origin, callback) {
        // Allow server-to-server / curl / Supertest requests with no Origin header
        if (!origin || allowedOrigins.includes(origin)) {
          callback(null, true);
        } else {
          callback(new Error(`Origin ${origin} not allowed by CORS`));
        }
      },
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));
  app.use('/uploads', express.static(path.resolve(process.cwd(), 'uploads')));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'agrocycle-backend' });
  });

  app.use('/api/auth', authRouter);
  app.use('/api/listings', listingsRouter);
  app.use('/api/bids', bidsRouter);
  app.use('/api/transactions', transactionsRouter);
  app.use('/api/payments', paymentsRouter);
  app.use('/api/impact', impactRouter);
  app.use('/api/fire-hotspots', hotspotsRouter);

  app.post('/api/reset-demo-data', (_req, res) => {
    resetDemoData();
    res.json({
      ok: true,
      message: 'Demo data reset to 12 realistic crop-residue listings across Punjab, Haryana, and Uttar Pradesh.',
    });
  });

  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    if (err.message.includes('not allowed by CORS')) {
      res.status(403).json({ error: err.message });
      return;
    }
    console.error('Unhandled error:', err);
    res.status(500).json({ error: 'Internal server error.' });
  });

  return app;
}
