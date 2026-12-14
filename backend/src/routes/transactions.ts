import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth';
import { TRANSACTION_STAGES, type Transaction, type TransactionStage } from '../types';

const router = Router();

const updateStageSchema = z.object({
  stage: z.enum(TRANSACTION_STAGES),
  pickup_date: z.string().trim().max(40).optional(),
  vehicle_number: z.string().trim().max(40).optional(),
});

const TX_SELECT = `
  SELECT
    t.*,
    f.name AS farmer_name,
    b.name AS buyer_name,
    b.organization AS buyer_organization,
    l.title AS listing_title,
    l.crop_type,
    l.state,
    l.district
  FROM transactions t
  JOIN users f ON f.id = t.farmer_id
  JOIN users b ON b.id = t.buyer_id
  JOIN listings l ON l.id = t.listing_id
`;

router.get('/', (req, res) => {
  const { farmer_id, buyer_id, stage } = req.query;
  const conditions: string[] = [];
  const params: Array<string | number> = [];

  if (typeof farmer_id === 'string' && farmer_id) {
    conditions.push('t.farmer_id = ?');
    params.push(Number(farmer_id));
  }
  if (typeof buyer_id === 'string' && buyer_id) {
    conditions.push('t.buyer_id = ?');
    params.push(Number(buyer_id));
  }
  if (typeof stage === 'string' && stage) {
    conditions.push('t.stage = ?');
    params.push(stage);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const transactions = db
    .prepare(`${TX_SELECT} ${whereClause} ORDER BY t.id DESC`)
    .all(...params) as unknown as Transaction[];

  res.json({ transactions, stages: TRANSACTION_STAGES });
});

router.patch('/:id/stage', requireAuth, (req: AuthenticatedRequest, res) => {
  const id = Number(req.params.id);
  const user = req.user!;

  const existing = db.prepare('SELECT * FROM transactions WHERE id = ?').get(id) as Transaction | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Transaction not found.' });
    return;
  }

  if (existing.farmer_id !== user.id && existing.buyer_id !== user.id) {
    res.status(403).json({ error: 'Only the farmer or buyer in this transaction can update its stage.' });
    return;
  }

  const parsed = updateStageSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message || `Invalid stage. Must be one of: ${TRANSACTION_STAGES.join(', ')}`,
    });
    return;
  }

  const { stage, pickup_date, vehicle_number } = parsed.data;

  const currentIdx = TRANSACTION_STAGES.indexOf(existing.stage);
  const nextIdx = TRANSACTION_STAGES.indexOf(stage);

  if (nextIdx < currentIdx) {
    res.status(400).json({
      error: `Cannot move transaction backward from "${existing.stage}" to "${stage}".`,
    });
    return;
  }

  const nextPickupDate = typeof pickup_date === 'string' && pickup_date.trim() ? pickup_date.trim() : existing.pickup_date;
  const nextVehicle =
    typeof vehicle_number === 'string' && vehicle_number.trim() ? vehicle_number.trim() : existing.vehicle_number;

  db.prepare(
    `
    UPDATE transactions
    SET stage = ?, pickup_date = ?, vehicle_number = ?, updated_at = datetime('now')
    WHERE id = ?
  `
  ).run(stage, nextPickupDate, nextVehicle, id);

  const updated = db.prepare(`${TX_SELECT} WHERE t.id = ?`).get(id) as unknown as Transaction;
  res.json({ transaction: updated });
});

export default router;
