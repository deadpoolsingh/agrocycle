import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import {
  db,
  inferStateFromCoords,
  initSchema,
  recomputeNearbyFireCounts,
  seedIfEmpty,
} from '../src/db';

const BBOX = '74,11,85,33'; // Covers Karnataka, Punjab, Haryana, and Uttar Pradesh
const CHUNK_DAYS = 5;

function addDays(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

interface ParsedFireRow {
  latitude: number;
  longitude: number;
  date: string;
  time: string;
  confidence: string;
  frp: number;
  source: string;
  state: 'Punjab' | 'Haryana' | 'Uttar Pradesh' | 'Karnataka' | 'Other';
}

function parseFirmsCsv(csvText: string, source: string): ParsedFireRow[] {
  const lines = csvText.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length <= 1) return [];

  const headers = lines[0].split(',').map((h) => h.trim().toLowerCase());
  const idxLat = headers.indexOf('latitude');
  const idxLon = headers.indexOf('longitude');
  const idxDate = headers.indexOf('acq_date');
  const idxTime = headers.indexOf('acq_time');
  const idxConf = headers.indexOf('confidence');
  const idxFrp = headers.indexOf('frp');

  if (idxLat < 0 || idxLon < 0 || idxDate < 0 || idxFrp < 0) {
    return [];
  }

  const rows: ParsedFireRow[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(',').map((c) => c.trim());
    const latitude = Number(cols[idxLat]);
    const longitude = Number(cols[idxLon]);
    const date = cols[idxDate];
    const time = idxTime >= 0 ? (cols[idxTime] || '0000').padStart(4, '0') : '0000';
    const confidence = (idxConf >= 0 ? cols[idxConf] : 'n').toLowerCase();
    const frp = Number(cols[idxFrp]);

    if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || !date || !Number.isFinite(frp)) {
      continue;
    }

    // Drop low-confidence detections ('l' / 'low') to reduce false positives
    if (confidence === 'l' || confidence === 'low') {
      continue;
    }

    rows.push({
      latitude,
      longitude,
      date,
      time,
      confidence,
      frp,
      source,
      state: inferStateFromCoords(latitude, longitude),
    });
  }

  return rows;
}

async function fetchChunk(mapKey: string, source: string, startDate: string): Promise<ParsedFireRow[]> {
  const url = `https://firms.modaps.eosdis.nasa.gov/api/area/csv/${mapKey}/${source}/${BBOX}/${CHUNK_DAYS}/${startDate}`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`FIRMS API returned HTTP ${res.status} for ${source} ${startDate}`);
  }
  const text = await res.text();
  if (text.startsWith('Invalid') || text.startsWith('Error')) {
    throw new Error(`FIRMS API error: ${text.slice(0, 120)}`);
  }
  return parseFirmsCsv(text, source);
}

async function main() {
  const mapKey = process.env.FIRMS_MAP_KEY;
  if (!mapKey) {
    console.error('Missing FIRMS_MAP_KEY in .env');
    process.exit(1);
  }

  initSchema();
  seedIfEmpty();

  // Stubble burning peaks in October–November; loop in 5-day chunks
  const windowStart = process.env.FIRMS_START_DATE || '2026-10-01';
  const windowEnd = process.env.FIRMS_END_DATE || '2026-11-30';

  const allRows: ParsedFireRow[] = [];
  let cursor = windowStart;

  while (cursor <= windowEnd) {
    let rows = await fetchChunk(mapKey, 'VIIRS_SNPP_SP', cursor);
    if (rows.length === 0) {
      rows = await fetchChunk(mapKey, 'VIIRS_SNPP_NRT', cursor);
    }
    console.log(`Chunk ${cursor} (+${CHUNK_DAYS}d): ${rows.length} nominal/high-confidence detections`);
    allRows.push(...rows);
    cursor = addDays(cursor, CHUNK_DAYS);
  }

  if (allRows.length === 0) {
    console.warn('No fire detections returned from FIRMS API; keeping existing data/backup.');
    return;
  }

  const insertStmt = db.prepare(`
    INSERT OR IGNORE INTO fire_events (latitude, longitude, date, time, confidence, frp, source, state)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  let inserted = 0;
  db.exec('BEGIN IMMEDIATE;');
  try {
    for (const r of allRows) {
      const result = insertStmt.run(r.latitude, r.longitude, r.date, r.time, r.confidence, r.frp, r.source, r.state);
      if (result.changes > 0) inserted += 1;
    }
    db.exec('COMMIT;');
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }

  // Export backup CSV from fire_events so offline demos always work
  const backupPath = path.resolve(process.cwd(), 'data', 'firms_fires_backup.csv');
  fs.mkdirSync(path.dirname(backupPath), { recursive: true });
  const stored = db
    .prepare('SELECT latitude, longitude, date, time, confidence, frp, source FROM fire_events ORDER BY date DESC, frp DESC')
    .all() as Array<{
    latitude: number;
    longitude: number;
    date: string;
    time: string;
    confidence: string;
    frp: number;
    source: string;
  }>;

  const csvLines = [
    'latitude,longitude,date,time,confidence,frp,source',
    ...stored.map((r) => `${r.latitude},${r.longitude},${r.date},${r.time},${r.confidence},${r.frp},${r.source}`),
  ];
  fs.writeFileSync(backupPath, csvLines.join('\n'), 'utf8');

  recomputeNearbyFireCounts(10);

  console.log(`Inserted ${inserted} new fire_events (${stored.length} total in DB).`);
  console.log(`Saved backup CSV to ${backupPath}`);
}

main().catch((err) => {
  console.error('fetchFires failed:', err);
  process.exit(1);
});
