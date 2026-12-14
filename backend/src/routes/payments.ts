import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth';
import type { Transaction } from '../types';

const router = Router();

const createOrderSchema = z.object({
  transaction_id: z.coerce.number().int().positive(),
});

const verifyPaymentSchema = z.object({
  transaction_id: z.coerce.number().int().positive(),
  razorpay_order_id: z.string().min(1),
  razorpay_payment_id: z.string().min(1),
  razorpay_signature: z.string().optional(),
});

router.post('/create-order', requireAuth, async (req: AuthenticatedRequest, res) => {
  const parsed = createOrderSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Valid transaction_id is required.' });
    return;
  }

  const user = req.user!;
  const tx = db.prepare('SELECT * FROM transactions WHERE id = ?').get(parsed.data.transaction_id) as
    | Transaction
    | undefined;

  if (!tx) {
    res.status(404).json({ error: 'Transaction not found.' });
    return;
  }
  if (tx.buyer_id !== user.id) {
    res.status(403).json({ error: 'Only the buyer in this transaction can initiate payment.' });
    return;
  }
  if (tx.stage === 'Payment Completed' || tx.stage === 'Transaction Completed') {
    res.status(400).json({ error: `Transaction is already ${tx.stage}.` });
    return;
  }

  const amountPaise = Math.round(tx.total_amount * 100);
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;

  if (keyId && keySecret) {
    const authHeader = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
    const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${authHeader}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: amountPaise,
        currency: 'INR',
        receipt: `agrocycle_tx_${tx.id}`,
        notes: {
          transaction_id: String(tx.id),
          listing_id: String(tx.listing_id),
        },
      }),
    });

    if (!rzpRes.ok) {
      const errText = await rzpRes.text();
      res.status(502).json({ error: `Razorpay order creation failed: ${errText.slice(0, 150)}` });
      return;
    }

    const order = (await rzpRes.json()) as { id: string; amount: number; currency: string };
    res.json({
      mode: 'razorpay_test',
      keyId,
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
      transactionId: tx.id,
    });
    return;
  }

  // Fallback when RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET are not configured in .env
  res.json({
    mode: 'razorpay_test_simulated',
    keyId: null,
    orderId: `order_test_${tx.id}_${Date.now()}`,
    amount: amountPaise,
    currency: 'INR',
    transactionId: tx.id,
  });
});

router.post('/verify', requireAuth, (req: AuthenticatedRequest, res) => {
  const parsed = verifyPaymentSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid payment verification payload.' });
    return;
  }

  const user = req.user!;
  const { transaction_id, razorpay_order_id, razorpay_payment_id, razorpay_signature } = parsed.data;

  const tx = db.prepare('SELECT * FROM transactions WHERE id = ?').get(transaction_id) as Transaction | undefined;
  if (!tx) {
    res.status(404).json({ error: 'Transaction not found.' });
    return;
  }
  if (tx.buyer_id !== user.id) {
    res.status(403).json({ error: 'Only the buyer in this transaction can verify payment.' });
    return;
  }

  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  const provider = keySecret ? 'razorpay_test' : 'razorpay_test_simulated';

  if (keySecret) {
    if (!razorpay_signature) {
      res.status(400).json({ error: 'Missing razorpay_signature.' });
      return;
    }
    const expectedSig = crypto
      .createHmac('sha256', keySecret)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest('hex');

    if (expectedSig !== razorpay_signature) {
      res.status(400).json({ error: 'Invalid Razorpay payment signature.' });
      return;
    }
  }

  db.prepare(
    `
    UPDATE transactions
    SET stage = 'Payment Completed',
        payment_id = ?,
        payment_provider = ?,
        updated_at = datetime('now')
    WHERE id = ?
  `
  ).run(razorpay_payment_id, provider, tx.id);

  const updated = db.prepare('SELECT * FROM transactions WHERE id = ?').get(tx.id);
  res.json({ ok: true, transaction: updated, provider });
});

export default router;
