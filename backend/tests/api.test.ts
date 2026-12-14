import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'agrocycle-test-'));
process.env.DB_PATH = path.join(tempDir, 'test.sqlite');
process.env.AUTH_SECRET = 'test-secret-key';
process.env.NODE_ENV = 'test';

import { createApp } from '../src/app';
import { db, initSchema, recomputeNearbyFireCounts, resetDemoData } from '../src/db';
import { signUserToken } from '../src/middleware/auth';

const app = createApp();

beforeAll(() => {
  initSchema();
});

beforeEach(() => {
  resetDemoData();
});

describe('AgroCycle API invariants', () => {
  it('registers a new user with bcrypt-hashed password and rejects duplicate email', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Harpreet Singh',
      email: 'harpreet@example.com',
      password: 'strongpassword123',
      role: 'farmer',
      state: 'Punjab',
      district: 'Moga',
      phone: '+91 98111 22333',
      organization: 'Moga FPO',
    });

    expect(res.status).toBe(201);
    expect(res.body.token).toBeTruthy();
    expect(res.body.user.email).toBe('harpreet@example.com');

    // Password in DB must be hashed, not plaintext
    const row = db.prepare('SELECT password FROM users WHERE email = ?').get('harpreet@example.com') as {
      password: string;
    };
    expect(row.password).not.toBe('strongpassword123');
    expect(row.password.startsWith('$2')).toBe(true);

    // Login works with the registered credentials
    const loginRes = await request(app).post('/api/auth/login').send({
      email: 'harpreet@example.com',
      password: 'strongpassword123',
    });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.token).toBeTruthy();

    // Duplicate registration returns 409
    const dupRes = await request(app).post('/api/auth/register').send({
      name: 'Harpreet Duplicate',
      email: 'harpreet@example.com',
      password: 'strongpassword123',
      role: 'farmer',
      state: 'Punjab',
      district: 'Moga',
      phone: '+91 98111 22333',
    });
    expect(dupRes.status).toBe(409);
  });

  it('rejects expired bearer tokens', async () => {
    const expiredToken = signUserToken(1, -10);
    const res = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${expiredToken}`);
    expect(res.status).toBe(401);
  });

  it('validates inputs with Zod (rejects negative tonnes and negative prices)', async () => {
    const farmerToken = signUserToken(1);
    const listingRes = await request(app)
      .post('/api/listings')
      .set('Authorization', `Bearer ${farmerToken}`)
      .send({
        title: 'Invalid Listing',
        crop_type: 'Paddy Straw (Parali)',
        residue_form: 'Baled',
        total_quantity_tonnes: -15,
        price_per_tonne: 1800,
        state: 'Punjab',
        district: 'Ludhiana',
        village: 'Gill',
        latitude: 30.85,
        longitude: 75.85,
      });
    expect(listingRes.status).toBe(400);

    const buyerToken = signUserToken(4);
    const bidRes = await request(app)
      .post('/api/bids')
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({
        listing_id: 2,
        quantity_tonnes: 10,
        offer_price_per_tonne: -500,
      });
    expect(bidRes.status).toBe(400);
  });

  it('enforces listing ownership: non-owner cannot edit or delete a listing', async () => {
    // Listing 1 belongs to farmer_id = 1; farmer_id = 2 must get 403
    const otherFarmerToken = signUserToken(2);

    const patchRes = await request(app)
      .patch('/api/listings/1')
      .set('Authorization', `Bearer ${otherFarmerToken}`)
      .send({ price_per_tonne: 9999 });
    expect(patchRes.status).toBe(403);

    const deleteRes = await request(app)
      .delete('/api/listings/1')
      .set('Authorization', `Bearer ${otherFarmerToken}`);
    expect(deleteRes.status).toBe(403);
  });

  it('prevents overselling when placing and accepting bids', async () => {
    const farmerToken = signUserToken(1);
    const buyer1Token = signUserToken(4);
    const buyer2Token = signUserToken(5);

    // Listing 2 belongs to farmer 1 and has 85 T available in seed data
    // 1. Direct bid exceeding available tonnage is rejected
    const overBid = await request(app)
      .post('/api/bids')
      .set('Authorization', `Bearer ${buyer1Token}`)
      .send({ listing_id: 2, quantity_tonnes: 100, offer_price_per_tonne: 1800 });
    expect(overBid.status).toBe(400);

    // 2. Two buyers place valid bids of 50 T and 40 T (sum = 90 T > 85 T available)
    const bidA = await request(app)
      .post('/api/bids')
      .set('Authorization', `Bearer ${buyer1Token}`)
      .send({ listing_id: 2, quantity_tonnes: 50, offer_price_per_tonne: 1800 });
    expect(bidA.status).toBe(201);

    const bidB = await request(app)
      .post('/api/bids')
      .set('Authorization', `Bearer ${buyer2Token}`)
      .send({ listing_id: 2, quantity_tonnes: 40, offer_price_per_tonne: 1850 });
    expect(bidB.status).toBe(201);

    // 3. Farmer accepts bidA (50 T) -> remaining becomes 35 T, bidB (40 T) auto-rejected
    const acceptA = await request(app)
      .patch(`/api/bids/${bidA.body.bid.id}/accept`)
      .set('Authorization', `Bearer ${farmerToken}`);
    expect(acceptA.status).toBe(200);
    expect(acceptA.body.remaining_quantity_tonnes).toBe(35);

    const checkB = db.prepare('SELECT status FROM bids WHERE id = ?').get(bidB.body.bid.id) as { status: string };
    expect(checkB.status).toBe('Rejected');
  });

  it('prevents transaction stages from moving backward', async () => {
    const farmerToken = signUserToken(1);
    // Transaction 2 is at 'Payment Completed' in seed data (farmer_id = 1)
    const backwardRes = await request(app)
      .patch('/api/transactions/2/stage')
      .set('Authorization', `Bearer ${farmerToken}`)
      .send({ stage: 'Pickup Scheduled' });

    expect(backwardRes.status).toBe(400);
    expect(backwardRes.body.error).toContain('Cannot move transaction backward');

    // Moving forward to 'Transaction Completed' succeeds
    const forwardRes = await request(app)
      .patch('/api/transactions/2/stage')
      .set('Authorization', `Bearer ${farmerToken}`)
      .send({ stage: 'Transaction Completed' });

    expect(forwardRes.status).toBe(200);
    expect(forwardRes.body.transaction.stage).toBe('Transaction Completed');
  });

  it('serves real fire_events and computes Haversine nearby_fire_count', async () => {
    db.prepare(
      `INSERT OR IGNORE INTO fire_events (latitude, longitude, date, time, confidence, frp, source, state)
       VALUES (30.855, 75.855, '2026-10-25', '0830', 'h', 42.5, 'VIIRS_SNPP_NRT', 'Punjab')`
    ).run();
    recomputeNearbyFireCounts(10);

    const hotspotsRes = await request(app).get('/api/fire-hotspots?state=Punjab');
    expect(hotspotsRes.status).toBe(200);
    expect(hotspotsRes.body.simulated).toBe(false);
    expect(hotspotsRes.body.hotspots.length).toBeGreaterThan(0);

    const impactRes = await request(app).get('/api/impact');
    expect(impactRes.status).toBe(200);
    expect(impactRes.body.isEstimate).toBe(true);
    expect(impactRes.body.factors.co2ePerTonne.source).toBeTruthy();
  });

  it('computes buyer match score, bid transport cost, and Razorpay test-mode payment', async () => {
    const buyerToken = signUserToken(4); // Patiala, Punjab

    // Match score & distance sorting
    const matchRes = await request(app).get('/api/listings?buyer_lat=30.3398&buyer_lng=76.3869&sort=nearest');
    expect(matchRes.status).toBe(200);
    expect(matchRes.body.listings[0].distance_km).toBeDefined();
    expect(matchRes.body.listings[0].match_score).toBeGreaterThan(0);
    expect(matchRes.body.listings[0].transport_cost_per_tonne).toBeGreaterThan(0);

    // Bid stores distance_km & estimated_transport_cost
    const bidRes = await request(app)
      .post('/api/bids')
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({ listing_id: 2, quantity_tonnes: 10, offer_price_per_tonne: 1800 });
    expect(bidRes.status).toBe(201);
    expect(bidRes.body.bid.distance_km).toBeGreaterThanOrEqual(0);
    expect(bidRes.body.bid.estimated_transport_cost).toBeGreaterThan(0);

    // Razorpay test-mode order & verify advances Transaction 4 (buyer_id = 4, stage = Pickup Scheduled) to Payment Completed
    const orderRes = await request(app)
      .post('/api/payments/create-order')
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({ transaction_id: 4 });
    expect(orderRes.status).toBe(200);
    expect(orderRes.body.orderId).toBeTruthy();

    const verifyRes = await request(app)
      .post('/api/payments/verify')
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({
        transaction_id: 4,
        razorpay_order_id: orderRes.body.orderId,
        razorpay_payment_id: 'pay_test_unit_123',
      });
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.transaction.stage).toBe('Payment Completed');
    expect(verifyRes.body.transaction.payment_id).toBe('pay_test_unit_123');
  });
});
