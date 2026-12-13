import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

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
      state TEXT NOT NULL CHECK (state IN ('Punjab', 'Haryana', 'Uttar Pradesh')),
      district TEXT NOT NULL,
      village TEXT NOT NULL,
      latitude REAL NOT NULL,
      longitude REAL NOT NULL,
      moisture_percent REAL NOT NULL,
      harvest_date TEXT NOT NULL,
      description TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Active' CHECK (status IN ('Active', 'Sold Out', 'Paused')),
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
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);
}

export function seedIfEmpty(): void {
  const row = db.prepare('SELECT COUNT(*) AS count FROM users').get() as { count: number };
  if (row.count === 0) {
    resetDemoData();
  }
}

export function resetDemoData(): void {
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
      'demo123',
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
      'demo123',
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
      'demo123',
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
      'demo123',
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
      'demo123',
      'buyer',
      'Haryana',
      'Panipat',
      '+91 99102 77341',
      'Yamuna Eco-Paper & Packaging'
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
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }
}
