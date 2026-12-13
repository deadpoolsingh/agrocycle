import { Router } from 'express';
import { db } from '../db';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth';
import type { Listing } from '../types';

const router = Router();

const LISTING_SELECT = `
  SELECT
    l.*,
    u.name AS farmer_name,
    u.phone AS farmer_phone
  FROM listings l
  JOIN users u ON u.id = l.farmer_id
`;

router.get('/', (req, res) => {
  const { state, crop_type, residue_form, status, search, farmer_id } = req.query;

  const conditions: string[] = [];
  const params: Array<string | number> = [];

  if (typeof state === 'string' && state && state !== 'All') {
    conditions.push('l.state = ?');
    params.push(state);
  }
  if (typeof crop_type === 'string' && crop_type && crop_type !== 'All') {
    conditions.push('l.crop_type = ?');
    params.push(crop_type);
  }
  if (typeof residue_form === 'string' && residue_form && residue_form !== 'All') {
    conditions.push('l.residue_form = ?');
    params.push(residue_form);
  }
  if (typeof status === 'string' && status && status !== 'All') {
    conditions.push('l.status = ?');
    params.push(status);
  }
  if (typeof farmer_id === 'string' && farmer_id) {
    conditions.push('l.farmer_id = ?');
    params.push(Number(farmer_id));
  }
  if (typeof search === 'string' && search.trim()) {
    const q = `%${search.trim().toLowerCase()}%`;
    conditions.push(
      '(LOWER(l.title) LIKE ? OR LOWER(l.district) LIKE ? OR LOWER(l.village) LIKE ? OR LOWER(l.crop_type) LIKE ?)'
    );
    params.push(q, q, q, q);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const sql = `${LISTING_SELECT} ${whereClause} ORDER BY l.id DESC`;
  const listings = db.prepare(sql).all(...params) as unknown as Listing[];

  res.json({ listings });
});

router.get('/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid listing ID.' });
    return;
  }

  const listing = db.prepare(`${LISTING_SELECT} WHERE l.id = ?`).get(id) as Listing | undefined;
  if (!listing) {
    res.status(404).json({ error: 'Listing not found.' });
    return;
  }

  const bids = db
    .prepare(
      `
      SELECT b.*, u.name AS buyer_name, u.organization AS buyer_organization
      FROM bids b
      JOIN users u ON u.id = b.buyer_id
      WHERE b.listing_id = ?
      ORDER BY b.id DESC
    `
    )
    .all(id);

  res.json({ listing, bids });
});

router.post('/', requireAuth, (req: AuthenticatedRequest, res) => {
  const user = req.user!;
  if (user.role !== 'farmer') {
    res.status(403).json({ error: 'Only farmers can create crop residue listings.' });
    return;
  }

  const {
    title,
    crop_type,
    residue_form,
    total_quantity_tonnes,
    price_per_tonne,
    state,
    district,
    village,
    latitude,
    longitude,
    moisture_percent,
    harvest_date,
    description,
  } = req.body as Record<string, unknown>;

  const qty = Number(total_quantity_tonnes);
  const price = Number(price_per_tonne);
  const lat = Number(latitude);
  const lng = Number(longitude);
  const moisture = Number(moisture_percent ?? 12);

  if (
    typeof title !== 'string' ||
    !title.trim() ||
    typeof crop_type !== 'string' ||
    typeof residue_form !== 'string' ||
    typeof state !== 'string' ||
    typeof district !== 'string' ||
    !district.trim() ||
    typeof village !== 'string' ||
    !village.trim() ||
    !Number.isFinite(qty) ||
    qty <= 0 ||
    !Number.isFinite(price) ||
    price <= 0 ||
    !Number.isFinite(lat) ||
    !Number.isFinite(lng)
  ) {
    res.status(400).json({ error: 'Please provide all required listing fields with valid positive numbers.' });
    return;
  }

  const result = db
    .prepare(
      `
      INSERT INTO listings (
        farmer_id, title, crop_type, residue_form, total_quantity_tonnes,
        available_quantity_tonnes, price_per_tonne, state, district, village,
        latitude, longitude, moisture_percent, harvest_date, description, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Active')
    `
    )
    .run(
      user.id,
      title.trim(),
      crop_type,
      residue_form,
      qty,
      qty,
      price,
      state,
      district.trim(),
      village.trim(),
      lat,
      lng,
      Number.isFinite(moisture) ? moisture : 12,
      typeof harvest_date === 'string' && harvest_date ? harvest_date : new Date().toISOString().slice(0, 10),
      typeof description === 'string' ? description.trim() : ''
    );

  const created = db.prepare(`${LISTING_SELECT} WHERE l.id = ?`).get(result.lastInsertRowid) as unknown as Listing;
  res.status(201).json({ listing: created });
});

router.patch('/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const id = Number(req.params.id);
  const user = req.user!;

  const existing = db.prepare('SELECT * FROM listings WHERE id = ?').get(id) as Listing | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Listing not found.' });
    return;
  }
  if (existing.farmer_id !== user.id) {
    res.status(403).json({ error: 'You can only update your own listings.' });
    return;
  }

  const { title, price_per_tonne, available_quantity_tonnes, status, description } = req.body as {
    title?: string;
    price_per_tonne?: number;
    available_quantity_tonnes?: number;
    status?: 'Active' | 'Sold Out' | 'Paused';
    description?: string;
  };

  const nextTitle = typeof title === 'string' && title.trim() ? title.trim() : existing.title;
  const nextPrice =
    price_per_tonne !== undefined && Number(price_per_tonne) > 0
      ? Number(price_per_tonne)
      : existing.price_per_tonne;
  const nextAvail =
    available_quantity_tonnes !== undefined
      ? Number(available_quantity_tonnes)
      : existing.available_quantity_tonnes;

  if (!Number.isFinite(nextAvail) || nextAvail < 0 || nextAvail > existing.total_quantity_tonnes) {
    res.status(400).json({
      error: `Available quantity must be between 0 and total quantity (${existing.total_quantity_tonnes} tonnes).`,
    });
    return;
  }

  const nextStatus =
    nextAvail === 0
      ? 'Sold Out'
      : status && ['Active', 'Sold Out', 'Paused'].includes(status)
        ? status
        : existing.status;

  const nextDesc = typeof description === 'string' ? description.trim() : existing.description;

  db.prepare(
    `
    UPDATE listings
    SET title = ?, price_per_tonne = ?, available_quantity_tonnes = ?, status = ?, description = ?
    WHERE id = ?
  `
  ).run(nextTitle, nextPrice, nextAvail, nextStatus, nextDesc, id);

  const updated = db.prepare(`${LISTING_SELECT} WHERE l.id = ?`).get(id) as unknown as Listing;
  res.json({ listing: updated });
});

router.delete('/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const id = Number(req.params.id);
  const user = req.user!;

  const existing = db.prepare('SELECT * FROM listings WHERE id = ?').get(id) as Listing | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Listing not found.' });
    return;
  }
  if (existing.farmer_id !== user.id) {
    res.status(403).json({ error: 'You can only delete your own listings.' });
    return;
  }

  const activeTx = db
    .prepare("SELECT COUNT(*) AS count FROM transactions WHERE listing_id = ? AND stage != 'Transaction Completed'")
    .get(id) as { count: number };

  if (activeTx.count > 0) {
    res.status(409).json({ error: 'Cannot delete a listing with in-progress transactions.' });
    return;
  }

  db.prepare('DELETE FROM listings WHERE id = ?').run(id);
  res.json({ ok: true, deletedId: id });
});

export default router;
