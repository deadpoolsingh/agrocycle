import fs from 'node:fs';
import path from 'node:path';
import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { countNearbyFiresKm, db, estimateTransportCostPerTonne, haversineKm } from '../db';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth';
import type { Listing } from '../types';

const router = Router();

const uploadsDir = path.resolve(process.cwd(), 'uploads');
fs.mkdirSync(uploadsDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadsDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase() || '.jpg';
    const safeExt = ['.jpg', '.jpeg', '.png', '.webp'].includes(ext) ? ext : '.jpg';
    cb(null, `listing-${Date.now()}-${Math.round(Math.random() * 1e6)}${safeExt}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only JPG, PNG, and WebP images are allowed.'));
    }
  },
});

const createListingSchema = z.object({
  title: z.string().trim().min(3, 'Title must be at least 3 characters').max(150),
  crop_type: z.enum([
    'Paddy Straw (Parali)',
    'Wheat Straw (Bhusa)',
    'Sugarcane Trash',
    'Mustard Stalks',
    'Cotton Stalks',
    'Maize Stover',
    'Ragi / Millet Straw',
  ]),
  residue_form: z.enum(['Baled', 'Loose', 'Chopped', 'Pellets']),
  total_quantity_tonnes: z.coerce.number().positive('Quantity must be greater than 0 tonnes').max(100000),
  price_per_tonne: z.coerce.number().positive('Price per tonne must be greater than ₹0').max(100000),
  state: z.enum(['Punjab', 'Haryana', 'Uttar Pradesh', 'Karnataka']),
  district: z.string().trim().min(2, 'District is required').max(80),
  village: z.string().trim().min(2, 'Village is required').max(80),
  latitude: z.coerce.number().min(20).max(37),
  longitude: z.coerce.number().min(68).max(90),
  moisture_percent: z.coerce.number().min(0).max(80).optional().default(12),
  harvest_date: z.string().trim().optional(),
  description: z.string().trim().max(2000).optional().default(''),
  photo_url: z.string().trim().max(500).optional().nullable(),
});

const updateListingSchema = z.object({
  title: z.string().trim().min(3).max(150).optional(),
  price_per_tonne: z.coerce.number().positive('Price must be greater than 0').max(100000).optional(),
  available_quantity_tonnes: z.coerce.number().min(0, 'Available quantity cannot be negative').optional(),
  status: z.enum(['Active', 'Sold Out', 'Paused']).optional(),
  description: z.string().trim().max(2000).optional(),
});

const LISTING_SELECT = `
  SELECT
    l.*,
    u.name AS farmer_name,
    u.phone AS farmer_phone
  FROM listings l
  JOIN users u ON u.id = l.farmer_id
`;

router.get('/', (req, res) => {
  const { state, crop_type, residue_form, status, search, farmer_id, buyer_lat, buyer_lng, sort } = req.query;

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
  let listings = db.prepare(sql).all(...params) as unknown as Listing[];

  const bLat = typeof buyer_lat === 'string' ? Number(buyer_lat) : NaN;
  const bLng = typeof buyer_lng === 'string' ? Number(buyer_lng) : NaN;
  const hasBuyerCoords = Number.isFinite(bLat) && Number.isFinite(bLng);

  if (hasBuyerCoords) {
    const maxAvail = Math.max(1, ...listings.map((l) => l.available_quantity_tonnes));
    const minPrice = Math.min(...listings.map((l) => l.price_per_tonne), 1500);
    const maxPrice = Math.max(...listings.map((l) => l.price_per_tonne), 3000);
    const priceSpan = Math.max(1, maxPrice - minPrice);

    listings = listings.map((l) => {
      const distanceKm = Number(haversineKm(bLat, bLng, l.latitude, l.longitude).toFixed(1));
      const transportCostPerTonne = estimateTransportCostPerTonne(distanceKm);
      const proximityScore = Math.max(0, 1 - distanceKm / 400); // 0..1 within 400 km
      const qtyScore = l.available_quantity_tonnes / maxAvail;
      const priceScore = 1 - (l.price_per_tonne - minPrice) / priceSpan;
      const matchScore = Math.round((proximityScore * 0.45 + qtyScore * 0.3 + priceScore * 0.25) * 100);
      return {
        ...l,
        distance_km: distanceKm,
        transport_cost_per_tonne: transportCostPerTonne,
        match_score: Math.min(100, Math.max(1, matchScore)),
      };
    });
  }

  if (sort === 'nearest' && hasBuyerCoords) {
    listings.sort((a, b) => (a.distance_km ?? 9999) - (b.distance_km ?? 9999));
  } else if (sort === 'biggest') {
    listings.sort((a, b) => b.available_quantity_tonnes - a.available_quantity_tonnes);
  } else if (sort === 'best_price') {
    listings.sort((a, b) => a.price_per_tonne - b.price_per_tonne);
  } else if (sort === 'match' && hasBuyerCoords) {
    listings.sort((a, b) => (b.match_score ?? 0) - (a.match_score ?? 0));
  }

  res.json({ listings });
});

router.post('/upload-photo', requireAuth, upload.single('photo'), (req: AuthenticatedRequest, res) => {
  if (req.user?.role !== 'farmer') {
    res.status(403).json({ error: 'Only farmers can upload listing photos.' });
    return;
  }
  if (!req.file) {
    res.status(400).json({ error: 'Please select an image file (JPG, PNG, or WebP).' });
    return;
  }
  res.status(201).json({ photo_url: `/uploads/${req.file.filename}` });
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

  const parsed = createListingSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid listing payload.' });
    return;
  }

  const {
    title,
    crop_type,
    residue_form,
    total_quantity_tonnes: qty,
    price_per_tonne: price,
    state,
    district,
    village,
    latitude: lat,
    longitude: lng,
    moisture_percent: moisture,
    harvest_date,
    description,
    photo_url,
  } = parsed.data;

  const nearbyFireCount = countNearbyFiresKm(lat, lng, 10);

  const result = db
    .prepare(
      `
      INSERT INTO listings (
        farmer_id, title, crop_type, residue_form, total_quantity_tonnes,
        available_quantity_tonnes, price_per_tonne, state, district, village,
        latitude, longitude, moisture_percent, harvest_date, description, status, nearby_fire_count, photo_url
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Active', ?, ?)
    `
    )
    .run(
      user.id,
      title,
      crop_type,
      residue_form,
      qty,
      qty,
      price,
      state,
      district,
      village,
      lat,
      lng,
      moisture,
      harvest_date && harvest_date.length > 0 ? harvest_date : new Date().toISOString().slice(0, 10),
      description,
      nearbyFireCount,
      photo_url || null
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

  const parsed = updateListingSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid listing update payload.' });
    return;
  }

  const { title, price_per_tonne, available_quantity_tonnes, status, description } = parsed.data;

  const nextTitle = title ?? existing.title;
  const nextPrice = price_per_tonne ?? existing.price_per_tonne;
  const nextAvail = available_quantity_tonnes ?? existing.available_quantity_tonnes;

  if (nextAvail < 0 || nextAvail > existing.total_quantity_tonnes) {
    res.status(400).json({
      error: `Available quantity must be between 0 and total quantity (${existing.total_quantity_tonnes} tonnes).`,
    });
    return;
  }

  const nextStatus =
    nextAvail === 0
      ? 'Sold Out'
      : status ?? existing.status;

  const nextDesc = description ?? existing.description;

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
