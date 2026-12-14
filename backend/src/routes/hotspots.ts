import { Router } from 'express';
import { db } from '../db';
import type { FireEvent } from '../types';

const router = Router();

router.get('/', (req, res) => {
  const { state, limit } = req.query;
  const maxRows = Math.min(1000, Math.max(10, Number(limit) || 300));

  const conditions: string[] = [];
  const params: Array<string | number> = [];

  if (typeof state === 'string' && state && state !== 'All') {
    conditions.push('state = ?');
    params.push(state);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const totalRow = db
    .prepare(`SELECT COUNT(*) AS count FROM fire_events ${whereClause}`)
    .get(...params) as { count: number };

  const hotspots = db
    .prepare(
      `SELECT id, latitude, longitude, date, time, confidence, frp, source, state
       FROM fire_events
       ${whereClause}
       ORDER BY frp DESC, date DESC
       LIMIT ?`
    )
    .all(...params, maxRows) as unknown as FireEvent[];

  res.json({
    simulated: false,
    source: 'NASA FIRMS (VIIRS)',
    label: 'REAL SATELLITE DATA',
    disclaimer:
      'Satellite thermal detections from NASA FIRMS (VIIRS, Oct–Nov 2026; low-confidence rows filtered out). Satellites detect all thermal anomalies, not exclusively crop-residue burning — shown here as fire activity near listings.',
    totalCount: totalRow.count,
    returnedCount: hotspots.length,
    hotspots,
  });
});

export default router;
