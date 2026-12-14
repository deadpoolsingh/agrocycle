import { Router } from 'express';
import { z } from 'zod';
import { db, estimateTransportCostPerTonne, getDistrictCoords, haversineKm } from '../db';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth';
import type { Bid, Listing } from '../types';

const router = Router();

const createBidSchema = z.object({
  listing_id: z.coerce.number().int().positive('Valid listing_id is required.'),
  quantity_tonnes: z.coerce.number().positive('Bid quantity must be greater than 0 tonnes.'),
  offer_price_per_tonne: z.coerce.number().positive('Offer price per tonne must be greater than ₹0.'),
  message: z.string().trim().max(500).optional().default(''),
});

router.get('/', (req, res) => {
  const { listing_id, buyer_id, farmer_id, status } = req.query;
  const conditions: string[] = [];
  const params: Array<string | number> = [];

  if (typeof listing_id === 'string' && listing_id) {
    conditions.push('b.listing_id = ?');
    params.push(Number(listing_id));
  }
  if (typeof buyer_id === 'string' && buyer_id) {
    conditions.push('b.buyer_id = ?');
    params.push(Number(buyer_id));
  }
  if (typeof farmer_id === 'string' && farmer_id) {
    conditions.push('l.farmer_id = ?');
    params.push(Number(farmer_id));
  }
  if (typeof status === 'string' && status) {
    conditions.push('b.status = ?');
    params.push(status);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const bids = db
    .prepare(
      `
      SELECT
        b.*,
        u.name AS buyer_name,
        u.organization AS buyer_organization,
        l.title AS listing_title,
        l.crop_type,
        l.state,
        l.district,
        l.available_quantity_tonnes
      FROM bids b
      JOIN users u ON u.id = b.buyer_id
      JOIN listings l ON l.id = b.listing_id
      ${whereClause}
      ORDER BY b.id DESC
    `
    )
    .all(...params);

  res.json({ bids });
});

router.post('/', requireAuth, (req: AuthenticatedRequest, res) => {
  const user = req.user!;
  if (user.role !== 'buyer') {
    res.status(403).json({ error: 'Only buyers can place bids on crop residue listings.' });
    return;
  }

  const parsed = createBidSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid bid payload.' });
    return;
  }

  const { listing_id: listingId, quantity_tonnes: qty, offer_price_per_tonne: price, message } = parsed.data;

  const listing = db.prepare('SELECT * FROM listings WHERE id = ?').get(listingId) as Listing | undefined;
  if (!listing) {
    res.status(404).json({ error: 'Listing not found.' });
    return;
  }
  if (listing.status !== 'Active' || listing.available_quantity_tonnes <= 0) {
    res.status(400).json({ error: 'This listing is no longer active or has 0 tonnes available.' });
    return;
  }
  if (qty > listing.available_quantity_tonnes) {
    res.status(400).json({
      error: `Requested quantity (${qty} T) exceeds available quantity (${listing.available_quantity_tonnes} T). Overselling is not permitted.`,
    });
    return;
  }

  const totalAmount = Math.round(qty * price);
  const [buyerLat, buyerLng] = getDistrictCoords(user.district, user.state);
  const distanceKm = Number(haversineKm(buyerLat, buyerLng, listing.latitude, listing.longitude).toFixed(1));
  const estimatedTransportCost = Math.round(estimateTransportCostPerTonne(distanceKm) * qty);

  const result = db
    .prepare(
      `
      INSERT INTO bids (
        listing_id, buyer_id, quantity_tonnes, offer_price_per_tonne, total_amount,
        message, status, distance_km, estimated_transport_cost
      )
      VALUES (?, ?, ?, ?, ?, ?, 'Pending', ?, ?)
    `
    )
    .run(listingId, user.id, qty, price, totalAmount, message, distanceKm, estimatedTransportCost);

  const created = db
    .prepare(
      `
      SELECT b.*, u.name AS buyer_name, u.organization AS buyer_organization
      FROM bids b
      JOIN users u ON u.id = b.buyer_id
      WHERE b.id = ?
    `
    )
    .get(result.lastInsertRowid) as unknown as Bid;

  res.status(201).json({ bid: created });
});

router.patch('/:id/accept', requireAuth, (req: AuthenticatedRequest, res) => {
  const bidId = Number(req.params.id);
  const user = req.user!;

  if (user.role !== 'farmer') {
    res.status(403).json({ error: 'Only farmers can accept bids.' });
    return;
  }

  db.exec('BEGIN IMMEDIATE;');
  try {
    const bid = db.prepare('SELECT * FROM bids WHERE id = ?').get(bidId) as Bid | undefined;
    if (!bid) {
      db.exec('ROLLBACK;');
      res.status(404).json({ error: 'Bid not found.' });
      return;
    }

    const listing = db.prepare('SELECT * FROM listings WHERE id = ?').get(bid.listing_id) as Listing | undefined;
    if (!listing) {
      db.exec('ROLLBACK;');
      res.status(404).json({ error: 'Associated listing not found.' });
      return;
    }

    if (listing.farmer_id !== user.id) {
      db.exec('ROLLBACK;');
      res.status(403).json({ error: 'You can only accept bids on your own listings.' });
      return;
    }

    if (bid.status !== 'Pending') {
      db.exec('ROLLBACK;');
      res.status(400).json({ error: `Bid is already ${bid.status}.` });
      return;
    }

    if (bid.quantity_tonnes > listing.available_quantity_tonnes) {
      db.exec('ROLLBACK;');
      res.status(409).json({
        error: `Cannot accept bid: requested ${bid.quantity_tonnes} T exceeds remaining available quantity (${listing.available_quantity_tonnes} T).`,
      });
      return;
    }

    const newAvailable = Number((listing.available_quantity_tonnes - bid.quantity_tonnes).toFixed(2));
    const newStatus = newAvailable <= 0 ? 'Sold Out' : listing.status;

    db.prepare('UPDATE listings SET available_quantity_tonnes = ?, status = ? WHERE id = ?').run(
      newAvailable,
      newStatus,
      listing.id
    );

    db.prepare("UPDATE bids SET status = 'Accepted' WHERE id = ?").run(bid.id);

    // Auto-reject any other pending bids on this listing that can no longer be fulfilled
    db.prepare(
      `
      UPDATE bids
      SET status = 'Rejected'
      WHERE listing_id = ? AND id != ? AND status = 'Pending' AND quantity_tonnes > ?
    `
    ).run(listing.id, bid.id, newAvailable);

    const txResult = db
      .prepare(
        `
        INSERT INTO transactions (
          bid_id, listing_id, farmer_id, buyer_id, quantity_tonnes,
          price_per_tonne, total_amount, stage
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 'Bid Accepted')
      `
      )
      .run(
        bid.id,
        listing.id,
        listing.farmer_id,
        bid.buyer_id,
        bid.quantity_tonnes,
        bid.offer_price_per_tonne,
        bid.total_amount
      );

    db.exec('COMMIT;');

    const transaction = db.prepare('SELECT * FROM transactions WHERE id = ?').get(txResult.lastInsertRowid);
    res.json({ ok: true, transaction, remaining_quantity_tonnes: newAvailable });
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }
});

router.patch('/:id/reject', requireAuth, (req: AuthenticatedRequest, res) => {
  const bidId = Number(req.params.id);
  const user = req.user!;

  const bid = db.prepare('SELECT * FROM bids WHERE id = ?').get(bidId) as Bid | undefined;
  if (!bid) {
    res.status(404).json({ error: 'Bid not found.' });
    return;
  }

  const listing = db.prepare('SELECT * FROM listings WHERE id = ?').get(bid.listing_id) as Listing | undefined;
  if (!listing || listing.farmer_id !== user.id) {
    res.status(403).json({ error: 'You can only reject bids on your own listings.' });
    return;
  }

  if (bid.status !== 'Pending') {
    res.status(400).json({ error: `Bid is already ${bid.status}.` });
    return;
  }

  db.prepare("UPDATE bids SET status = 'Rejected' WHERE id = ?").run(bidId);
  res.json({ ok: true, bidId, status: 'Rejected' });
});

export default router;
