import 'dotenv/config';
import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import { initSchema, resetDemoData, seedIfEmpty } from './db';
import authRouter from './routes/auth';
import bidsRouter from './routes/bids';
import hotspotsRouter from './routes/hotspots';
import impactRouter from './routes/impact';
import listingsRouter from './routes/listings';
import transactionsRouter from './routes/transactions';

initSchema();
seedIfEmpty();

const app = express();
const PORT = Number(process.env.PORT || 4000);

const allowedOrigins = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(',').map((o) => o.trim()).filter(Boolean)
  : [];

app.use(
  cors({
    origin: allowedOrigins.length > 0 ? allowedOrigins : true,
    credentials: true,
  })
);
app.use(express.json());

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'agrocycle-backend' });
});

app.use('/api/auth', authRouter);
app.use('/api/listings', listingsRouter);
app.use('/api/bids', bidsRouter);
app.use('/api/transactions', transactionsRouter);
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
  console.error('Unhandled error:', err);
  res.status(500).json({ error: 'Internal server error.' });
});

app.listen(PORT, () => {
  console.log(`AgroCycle backend listening on http://localhost:${PORT}`);
});
