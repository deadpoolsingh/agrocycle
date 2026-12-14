import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import bcrypt from 'bcryptjs';

const dbPath = process.env.DB_PATH || path.resolve(process.cwd(), 'data', 'agrocycle.sqlite');
fs.mkdirSync(path.dirname(dbPath), { recursive: true });

export const db = new DatabaseSync(dbPath);

// Enable foreign keys and WAL mode for clean local concurrency
db.exec('PRAGMA foreign_keys = ON;');
db.exec('PRAGMA journal_mode = WAL;');

export function initSchema(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('farmer', 'buyer')),
      state TEXT NOT NULL,
      district TEXT NOT NULL,
      phone TEXT NOT NULL,
      organization TEXT
    );

    CREATE TABLE IF NOT EXISTS listings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      farmer_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      crop_type TEXT NOT NULL,
      residue_form TEXT NOT NULL,
      total_quantity_tonnes REAL NOT NULL CHECK (total_quantity_tonnes > 0),
      available_quantity_tonnes REAL NOT NULL CHECK (available_quantity_tonnes >= 0),
      price_per_tonne REAL NOT NULL CHECK (price_per_tonne > 0),
      state TEXT NOT NULL CHECK (state IN ('Punjab', 'Haryana', 'Uttar Pradesh', 'Karnataka')),
      district TEXT NOT NULL,
      village TEXT NOT NULL,
      latitude REAL NOT NULL,
      longitude REAL NOT NULL,
      moisture_percent REAL NOT NULL,
      harvest_date TEXT NOT NULL,
      description TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Active' CHECK (status IN ('Active', 'Sold Out', 'Paused')),
      nearby_fire_count INTEGER NOT NULL DEFAULT 0,
      photo_url TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS bids (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      listing_id INTEGER NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
      buyer_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      quantity_tonnes REAL NOT NULL CHECK (quantity_tonnes > 0),
      offer_price_per_tonne REAL NOT NULL CHECK (offer_price_per_tonne > 0),
      total_amount REAL NOT NULL CHECK (total_amount > 0),
      message TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'Accepted', 'Rejected')),
      distance_km REAL,
      estimated_transport_cost REAL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      bid_id INTEGER NOT NULL UNIQUE REFERENCES bids(id) ON DELETE CASCADE,
      listing_id INTEGER NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
      farmer_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      buyer_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      quantity_tonnes REAL NOT NULL,
      price_per_tonne REAL NOT NULL,
      total_amount REAL NOT NULL,
      stage TEXT NOT NULL CHECK (stage IN (
        'Bid Accepted',
        'Pickup Scheduled',
        'Residue Collected',
        'Payment Completed',
        'Transaction Completed'
      )),
      pickup_date TEXT,
      vehicle_number TEXT,
      payment_id TEXT,
      payment_provider TEXT,
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS fire_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      latitude REAL NOT NULL,
      longitude REAL NOT NULL,
      date TEXT NOT NULL,
      time TEXT NOT NULL,
      confidence TEXT NOT NULL,
      frp REAL NOT NULL,
      source TEXT NOT NULL,
      state TEXT NOT NULL DEFAULT 'Other',
      UNIQUE(latitude, longitude, date, time, source)
    );

    CREATE INDEX IF NOT EXISTS idx_fire_events_date ON fire_events(date);
    CREATE INDEX IF NOT EXISTS idx_fire_events_state ON fire_events(state);
  `);

  // Backward-compatible migrations for older SQLite DB files
  const listingCols = db.prepare('PRAGMA table_info(listings)').all() as Array<{ name: string }>;
  if (!listingCols.some((c) => c.name === 'nearby_fire_count')) {
    db.exec('ALTER TABLE listings ADD COLUMN nearby_fire_count INTEGER NOT NULL DEFAULT 0;');
  }
  if (!listingCols.some((c) => c.name === 'photo_url')) {
    db.exec('ALTER TABLE listings ADD COLUMN photo_url TEXT;');
  }

  const bidCols = db.prepare('PRAGMA table_info(bids)').all() as Array<{ name: string }>;
  if (!bidCols.some((c) => c.name === 'distance_km')) {
    db.exec('ALTER TABLE bids ADD COLUMN distance_km REAL;');
  }
  if (!bidCols.some((c) => c.name === 'estimated_transport_cost')) {
    db.exec('ALTER TABLE bids ADD COLUMN estimated_transport_cost REAL;');
  }

  const txCols = db.prepare('PRAGMA table_info(transactions)').all() as Array<{ name: string }>;
  if (!txCols.some((c) => c.name === 'payment_id')) {
    db.exec('ALTER TABLE transactions ADD COLUMN payment_id TEXT;');
  }
  if (!txCols.some((c) => c.name === 'payment_provider')) {
    db.exec('ALTER TABLE transactions ADD COLUMN payment_provider TEXT;');
  }

  // Migrate listings table CHECK constraint if an older DB lacks 'Karnataka'
  const listingSchema = db
    .prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'listings'")
    .get() as { sql?: string } | undefined;
  if (listingSchema?.sql && !listingSchema.sql.includes("'Karnataka'")) {
    db.exec('PRAGMA foreign_keys = OFF;');
    db.exec('BEGIN IMMEDIATE;');
    try {
      db.exec(`
        CREATE TABLE listings_new (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          farmer_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          title TEXT NOT NULL,
          crop_type TEXT NOT NULL,
          residue_form TEXT NOT NULL,
          total_quantity_tonnes REAL NOT NULL CHECK (total_quantity_tonnes > 0),
          available_quantity_tonnes REAL NOT NULL CHECK (available_quantity_tonnes >= 0),
          price_per_tonne REAL NOT NULL CHECK (price_per_tonne > 0),
          state TEXT NOT NULL CHECK (state IN ('Punjab', 'Haryana', 'Uttar Pradesh', 'Karnataka')),
          district TEXT NOT NULL,
          village TEXT NOT NULL,
          latitude REAL NOT NULL,
          longitude REAL NOT NULL,
          moisture_percent REAL NOT NULL,
          harvest_date TEXT NOT NULL,
          description TEXT NOT NULL,
          status TEXT NOT NULL DEFAULT 'Active' CHECK (status IN ('Active', 'Sold Out', 'Paused')),
          nearby_fire_count INTEGER NOT NULL DEFAULT 0,
          photo_url TEXT,
          created_at TEXT NOT NULL DEFAULT (datetime('now'))
        );
        INSERT INTO listings_new (
          id, farmer_id, title, crop_type, residue_form, total_quantity_tonnes,
          available_quantity_tonnes, price_per_tonne, state, district, village,
          latitude, longitude, moisture_percent, harvest_date, description, status,
          nearby_fire_count, photo_url, created_at
        )
        SELECT
          id, farmer_id, title, crop_type, residue_form, total_quantity_tonnes,
          available_quantity_tonnes, price_per_tonne, state, district, village,
          latitude, longitude, moisture_percent, harvest_date, description, status,
          COALESCE(nearby_fire_count, 0), photo_url, created_at
        FROM listings;
        DROP TABLE listings;
        ALTER TABLE listings_new RENAME TO listings;
      `);
      db.exec('COMMIT;');
    } catch (err) {
      db.exec('ROLLBACK;');
      throw err;
    } finally {
      db.exec('PRAGMA foreign_keys = ON;');
    }
  }
}

const DISTRICT_COORDS: Record<string, [number, number]> = {
  Ludhiana: [30.901, 75.8573],
  Patiala: [30.3398, 76.3869],
  Sangrur: [30.2458, 75.8421],
  Bathinda: [30.211, 74.9455],
  Moga: [30.8165, 75.1717],
  Karnal: [29.6857, 76.9905],
  Kurukshetra: [29.9695, 76.8783],
  Hisar: [29.1492, 75.7217],
  Sirsa: [29.5349, 75.0289],
  Panipat: [29.3909, 76.9635],
  Meerut: [28.9845, 77.7064],
  Muzaffarnagar: [29.4727, 77.7085],
  Saharanpur: [29.964, 77.546],
  Bareilly: [28.367, 79.4304],
  Mandya: [12.5218, 76.8951],
  Mysuru: [12.2958, 76.6394],
  Belagavi: [15.8497, 74.4977],
  Raichur: [16.212, 77.3439],
  Kalaburagi: [17.3297, 76.8343],
  Bengaluru: [12.9716, 77.5946],
  Dharwad: [15.4589, 75.0078],
};

const STATE_COORDS: Record<string, [number, number]> = {
  Punjab: [30.7333, 75.75],
  Haryana: [29.3909, 76.9635],
  'Uttar Pradesh': [29.2, 77.7],
  Karnataka: [14.5204, 75.7224],
};

export function getDistrictCoords(district?: string | null, state?: string | null): [number, number] {
  if (district && DISTRICT_COORDS[district]) return DISTRICT_COORDS[district];
  if (state && STATE_COORDS[state]) return STATE_COORDS[state];
  return [29.75, 76.6];
}

export function estimateTransportCostPerTonne(distanceKm: number): number {
  // Base loading/unloading ₹150/T + ₹6/km/tonne haulage estimate
  return Math.round(150 + Math.max(0, distanceKm) * 6);
}

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export function inferStateFromCoords(
  lat: number,
  lon: number
): 'Punjab' | 'Haryana' | 'Uttar Pradesh' | 'Karnataka' | 'Other' {
  if (lat >= 29.5 && lat <= 32.6 && lon >= 73.8 && lon <= 76.95) return 'Punjab';
  if (lat >= 27.6 && lat < 30.9 && lon >= 74.4 && lon <= 77.6) return 'Haryana';
  if (lat >= 23.8 && lat <= 30.5 && lon > 77.0 && lon <= 84.7) return 'Uttar Pradesh';
  if (lat >= 11.5 && lat <= 18.6 && lon >= 74.0 && lon <= 78.6) return 'Karnataka';
  return 'Other';
}

export function countNearbyFiresKm(lat: number, lon: number, radiusKm = 10): number {
  const latDelta = radiusKm / 111;
  const lonDelta = radiusKm / (111 * Math.max(0.2, Math.cos((lat * Math.PI) / 180)));
  const candidates = db
    .prepare(
      `SELECT latitude, longitude FROM fire_events
       WHERE latitude BETWEEN ? AND ? AND longitude BETWEEN ? AND ?`
    )
    .all(lat - latDelta, lat + latDelta, lon - lonDelta, lon + lonDelta) as Array<{
    latitude: number;
    longitude: number;
  }>;

  let count = 0;
  for (const f of candidates) {
    if (haversineKm(lat, lon, f.latitude, f.longitude) <= radiusKm) {
      count += 1;
    }
  }
  return count;
}

export function recomputeNearbyFireCounts(radiusKm = 10): void {
  const listings = db.prepare('SELECT id, latitude, longitude FROM listings').all() as Array<{
    id: number;
    latitude: number;
    longitude: number;
  }>;
  const updateStmt = db.prepare('UPDATE listings SET nearby_fire_count = ? WHERE id = ?');
  db.exec('BEGIN IMMEDIATE;');
  try {
    for (const l of listings) {
      const count = countNearbyFiresKm(l.latitude, l.longitude, radiusKm);
      updateStmt.run(count, l.id);
    }
    db.exec('COMMIT;');
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }
}

export function loadFireEventsFromBackupCsv(csvPath?: string): number {
  const targetPath = csvPath || path.resolve(process.cwd(), 'data', 'firms_fires_backup.csv');
  if (!fs.existsSync(targetPath)) return 0;

  const raw = fs.readFileSync(targetPath, 'utf8');
  const lines = raw.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length <= 1) return 0;

  const headers = lines[0].split(',').map((h) => h.trim().toLowerCase());
  const idxLat = headers.indexOf('latitude');
  const idxLon = headers.indexOf('longitude');
  const idxDate = headers.indexOf('date') >= 0 ? headers.indexOf('date') : headers.indexOf('acq_date');
  const idxTime = headers.indexOf('time') >= 0 ? headers.indexOf('time') : headers.indexOf('acq_time');
  const idxConf = headers.indexOf('confidence');
  const idxFrp = headers.indexOf('frp');
  const idxSource = headers.indexOf('source');

  if (idxLat < 0 || idxLon < 0 || idxDate < 0 || idxFrp < 0) return 0;

  const insertFire = db.prepare(`
    INSERT OR IGNORE INTO fire_events (latitude, longitude, date, time, confidence, frp, source, state)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  let inserted = 0;
  db.exec('BEGIN IMMEDIATE;');
  try {
    for (let i = 1; i < lines.length; i++) {
      const cols = lines[i].split(',').map((c) => c.trim());
      const lat = Number(cols[idxLat]);
      const lon = Number(cols[idxLon]);
      const date = cols[idxDate];
      const time = idxTime >= 0 ? cols[idxTime] || '0000' : '0000';
      const conf = (idxConf >= 0 ? cols[idxConf] : 'n').toLowerCase();
      const frp = Number(cols[idxFrp]);
      const source = idxSource >= 0 && cols[idxSource] ? cols[idxSource] : 'VIIRS_SNPP_NRT';

      if (!Number.isFinite(lat) || !Number.isFinite(lon) || !date || !Number.isFinite(frp)) continue;
      if (conf === 'l' || conf === 'low') continue;

      const state = inferStateFromCoords(lat, lon);
      const res = insertFire.run(lat, lon, date, time, conf, frp, source, state);
      if (res.changes > 0) inserted += 1;
    }
    db.exec('COMMIT;');
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }

  return inserted;
}

export function seedIfEmpty(): void {
  const fireRow = db.prepare('SELECT COUNT(*) AS count FROM fire_events').get() as { count: number };
  if (fireRow.count === 0) {
    loadFireEventsFromBackupCsv();
  }

  const row = db.prepare('SELECT COUNT(*) AS count FROM users').get() as { count: number };
  if (row.count === 0) {
    resetDemoData();
  } else {
    recomputeNearbyFireCounts();
  }
}

export function resetDemoData(): void {
  const demoPasswordHash = bcrypt.hashSync('demo123', 10);

  const fireRow = db.prepare('SELECT COUNT(*) AS count FROM fire_events').get() as { count: number };
  if (fireRow.count === 0) {
    loadFireEventsFromBackupCsv();
  }

  db.exec('BEGIN IMMEDIATE;');
  try {
    db.exec(`
      DELETE FROM transactions;
      DELETE FROM bids;
      DELETE FROM listings;
      DELETE FROM users;
      DELETE FROM sqlite_sequence WHERE name IN ('users', 'listings', 'bids', 'transactions');
    `);

    const insertUser = db.prepare(`
      INSERT INTO users (name, email, password, role, state, district, phone, organization)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    // Demo Farmer 1 (id = 1)
    insertUser.run(
      'Gurpreet Singh Gill',
      'farmer@agrocycle.in',
      demoPasswordHash,
      'farmer',
      'Punjab',
      'Ludhiana',
      '+91 98140 22310',
      'Gill Krishi Cooperative'
    );
    // Demo Farmer 2 (id = 2)
    insertUser.run(
      'Rajeshwar Chaudhary',
      'rajeshwar@agrocycle.in',
      demoPasswordHash,
      'farmer',
      'Haryana',
      'Karnal',
      '+91 94160 88412',
      'Karnal Green FPO'
    );
    // Demo Farmer 3 (id = 3)
    insertUser.run(
      'Mahendra Pratap Verma',
      'mahendra@agrocycle.in',
      demoPasswordHash,
      'farmer',
      'Uttar Pradesh',
      'Meerut',
      '+91 97560 44109',
      'Doab Sugarcane & Grain Society'
    );
    // Demo Buyer 1 (id = 4)
    insertUser.run(
      'Ananya Sharma',
      'buyer@agrocycle.in',
      demoPasswordHash,
      'buyer',
      'Punjab',
      'Patiala',
      '+91 98765 51002',
      'SuryaBio Pellets & Power Pvt. Ltd.'
    );
    // Demo Buyer 2 (id = 5)
    insertUser.run(
      'Vikramaditya Mehta',
      'vikram@agrocycle.in',
      demoPasswordHash,
      'buyer',
      'Haryana',
      'Panipat',
      '+91 99102 77341',
      'Yamuna Eco-Paper & Packaging'
    );
    // Demo Farmer 4 (id = 6, Karnataka)
    insertUser.run(
      'Basavaraj Patil',
      'basavaraj@agrocycle.in',
      demoPasswordHash,
      'farmer',
      'Karnataka',
      'Mandya',
      '+91 98450 61290',
      'Kaveri Krishi Biomass FPO'
    );

    const insertListing = db.prepare(`
      INSERT INTO listings (
        farmer_id, title, crop_type, residue_form, total_quantity_tonnes,
        available_quantity_tonnes, price_per_tonne, state, district, village,
        latitude, longitude, moisture_percent, harvest_date, description, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    // 12 realistic listings across Punjab (4), Haryana (4), Uttar Pradesh (4)
    const listings: Array<[
      number, string, string, string, number, number, number,
      string, string, string, number, number, number, string, string, string
    ]> = [
      // Punjab (4)
      [
        1,
        'Baled PR-126 Paddy Straw — Jagraon Cluster',
        'Paddy Straw (Parali)',
        'Baled',
        120,
        95,
        1850,
        'Punjab',
        'Ludhiana',
        'Jagraon',
        30.7885,
        75.4728,
        13.5,
        '2026-10-28',
        'Square baled paddy straw (25 kg/bale), stored under tarpaulin near NH-5 with tractor-trolley loading support.',
        'Active',
      ],
      [
        1,
        'High-Density Parali Bales — Samana Road',
        'Paddy Straw (Parali)',
        'Baled',
        85,
        85,
        1750,
        'Punjab',
        'Patiala',
        'Samana',
        30.1586,
        76.1932,
        14.2,
        '2026-11-02',
        'Clean, mud-free rice straw baled via Happy Seeder follow-up. Ready for biomass boilers and brick kilns.',
        'Active',
      ],
      [
        1,
        'Chopped Rice Straw for Biogas — Dhuri',
        'Paddy Straw (Parali)',
        'Chopped',
        150,
        110,
        1600,
        'Punjab',
        'Sangrur',
        'Dhuri',
        30.3712,
        75.8648,
        16.0,
        '2026-11-05',
        '2-3 inch chopped paddy straw ideal for CBG (compressed biogas) digesters and mushroom compost.',
        'Active',
      ],
      [
        1,
        'Cotton Stalks Bundle Stock — Talwandi Sabo',
        'Cotton Stalks',
        'Loose',
        60,
        60,
        2100,
        'Punjab',
        'Bathinda',
        'Talwandi Sabo',
        29.9854,
        75.0833,
        11.8,
        '2026-11-12',
        'Dry cotton stalks uprooted and stacked roadside. High calorific value for industrial briquetting.',
        'Active',
      ],
      // Haryana (4)
      [
        2,
        'Basmati Paddy Straw Bales — Taraori Mandi',
        'Paddy Straw (Parali)',
        'Baled',
        100,
        70,
        1950,
        'Haryana',
        'Karnal',
        'Taraori',
        29.8058,
        76.9324,
        12.9,
        '2026-10-30',
        'Low-silica Basmati straw bales suitable for paper pulp mills and dairy cattle fodder.',
        'Active',
      ],
      [
        2,
        'Dry Wheat Bhusa Reserve — Pehowa Block',
        'Wheat Straw (Bhusa)',
        'Loose',
        90,
        90,
        2400,
        'Haryana',
        'Kurukshetra',
        'Pehowa',
        29.9781,
        76.5829,
        10.5,
        '2026-04-22',
        'Golden wheat bhusa stored in covered shed; clean, dust-screened for fodder or particleboard.',
        'Active',
      ],
      [
        2,
        'Mustard Stalks & Husk — Hansi Agri Park',
        'Mustard Stalks',
        'Chopped',
        75,
        55,
        2050,
        'Haryana',
        'Hisar',
        'Hansi',
        29.0992,
        75.9615,
        11.2,
        '2026-03-29',
        'Crushed mustard stalks with ~4,100 kcal/kg GCV. Direct truck access 2 km from NH-9.',
        'Active',
      ],
      [
        2,
        'Paddy Straw Pellets — Ellenabad',
        'Paddy Straw (Parali)',
        'Pellets',
        50,
        50,
        5200,
        'Haryana',
        'Sirsa',
        'Ellenabad',
        29.4508,
        74.6612,
        9.4,
        '2026-11-18',
        '8mm densified torrefied-ready biomass pellets compliant with NTPC co-firing norms.',
        'Active',
      ],
      // Uttar Pradesh (4)
      [
        3,
        'Sugarcane Trash Bales — Mawana Mill Belt',
        'Sugarcane Trash',
        'Baled',
        140,
        105,
        1650,
        'Uttar Pradesh',
        'Meerut',
        'Mawana',
        29.1014,
        77.9182,
        15.1,
        '2026-11-20',
        'Sun-dried sugarcane leaf trash baled post-harvest. Zero soil contamination, ideal for cogeneration.',
        'Active',
      ],
      [
        3,
        'Sugarcane & Paddy Mix — Khatauli',
        'Sugarcane Trash',
        'Chopped',
        110,
        110,
        1550,
        'Uttar Pradesh',
        'Muzaffarnagar',
        'Khatauli',
        29.2775,
        77.7318,
        15.8,
        '2026-11-24',
        'Shredded cane trash ready for ethanol/biogas feedstock or mulching.',
        'Active',
      ],
      [
        3,
        'Non-Basmati Parali Bales — Deoband',
        'Paddy Straw (Parali)',
        'Baled',
        95,
        95,
        1800,
        'Uttar Pradesh',
        'Saharanpur',
        'Deoband',
        29.6952,
        77.6776,
        13.8,
        '2026-11-08',
        '220+ round bales ready at farm gate; weighbridge available within 1.5 km.',
        'Active',
      ],
      [
        3,
        'Wheat Straw Bhusa — Aonla Cooperative',
        'Wheat Straw (Bhusa)',
        'Baled',
        80,
        80,
        2350,
        'Uttar Pradesh',
        'Bareilly',
        'Aonla',
        28.2756,
        79.1604,
        10.9,
        '2026-04-26',
        'Compact 30 kg wheat straw bales, moisture under 11%, ready for immediate dispatch.',
        'Active',
      ],
      // Karnataka (3)
      [
        6,
        'Sugarcane Trash Bales — Maddur Cane Belt',
        'Sugarcane Trash',
        'Baled',
        110,
        110,
        1680,
        'Karnataka',
        'Mandya',
        'Maddur',
        12.5847,
        77.0439,
        14.2,
        '2026-11-15',
        'Baled sugarcane leaf trash collected post-harvest; suited for sugar-mill cogeneration boilers.',
        'Active',
      ],
      [
        6,
        'Ragi & Millet Straw Bales — Hunsur FPO',
        'Ragi / Millet Straw',
        'Baled',
        65,
        65,
        2100,
        'Karnataka',
        'Mysuru',
        'Hunsur',
        12.3077,
        76.2869,
        11.5,
        '2026-11-10',
        'Dry finger-millet (ragi) straw bales stored in covered shed; low silica and clean ash profile.',
        'Active',
      ],
      [
        6,
        'Chopped Maize Stover — Gokak Agro Hub',
        'Maize Stover',
        'Chopped',
        85,
        85,
        1950,
        'Karnataka',
        'Belagavi',
        'Gokak',
        16.1691,
        74.8235,
        12.8,
        '2026-10-30',
        'Shredded maize stalks & cobs ready for briquetting, CBG digesters, or biomass pellets.',
        'Active',
      ],
    ];

    for (const l of listings) {
      insertListing.run(...l);
    }

    const insertBid = db.prepare(`
      INSERT INTO bids (listing_id, buyer_id, quantity_tonnes, offer_price_per_tonne, total_amount, message, status)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    const insertTx = db.prepare(`
      INSERT INTO transactions (
        bid_id, listing_id, farmer_id, buyer_id, quantity_tonnes,
        price_per_tonne, total_amount, stage, pickup_date, vehicle_number
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    // Completed Transaction 1 (Listing 1: 25 tonnes already deducted from 120 -> 95)
    const bid1 = insertBid.run(
      1, 4, 25, 1850, 46250,
      'Need 25T for our Patiala biomass pellet line this week.',
      'Accepted'
    );
    insertTx.run(
      bid1.lastInsertRowid, 1, 1, 4, 25, 1850, 46250,
      'Transaction Completed', '2026-11-10', 'PB-10-GX-4412'
    );

    // Completed Transaction 2 (Listing 3: 40 tonnes already deducted from 150 -> 110)
    const bid2 = insertBid.run(
      3, 4, 40, 1600, 64000,
      'CBG digester batch #14 — can send two 20T trucks.',
      'Accepted'
    );
    insertTx.run(
      bid2.lastInsertRowid, 3, 1, 4, 40, 1600, 64000,
      'Transaction Completed', '2026-11-14', 'PB-13-AT-9081'
    );

    // Completed Transaction 3 (Listing 5: 30 tonnes already deducted from 100 -> 70)
    const bid3 = insertBid.run(
      5, 5, 30, 1950, 58500,
      'Low-silica Basmati straw for kraft paper pulping.',
      'Accepted'
    );
    insertTx.run(
      bid3.lastInsertRowid, 5, 2, 5, 30, 1950, 58500,
      'Transaction Completed', '2026-11-15', 'HR-05-BL-3120'
    );

    // In-progress Transaction 4 (Listing 7: 20 tonnes deducted from 75 -> 55)
    const bid4 = insertBid.run(
      7, 4, 20, 2050, 41000,
      'Pickup scheduled for Hansi Agri Park.',
      'Accepted'
    );
    insertTx.run(
      bid4.lastInsertRowid, 7, 2, 4, 20, 2050, 41000,
      'Pickup Scheduled', '2026-12-16', 'HR-20-TR-7789'
    );

    // In-progress Transaction 5 (Listing 9: 35 tonnes deducted from 140 -> 105)
    const bid5 = insertBid.run(
      9, 5, 35, 1650, 57750,
      'Sugarcane trash bales for cogeneration boiler.',
      'Accepted'
    );
    insertTx.run(
      bid5.lastInsertRowid, 9, 3, 5, 35, 1650, 57750,
      'Residue Collected', '2026-12-11', 'UP-15-CH-5504'
    );

    // Pending Bids for demo Farmer 1 & 2 to accept/reject
    insertBid.run(
      2, 4, 30, 1780, 53400,
      'Offering ₹1,780/tonne for 30T from Samana Road.',
      'Pending'
    );
    insertBid.run(
      6, 5, 25, 2400, 60000,
      'Can arrange pickup from Pehowa within 48 hours.',
      'Pending'
    );

    db.exec('COMMIT;');
    recomputeNearbyFireCounts();
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }
}
