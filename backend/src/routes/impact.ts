import { Router } from 'express';
import { IMPACT_FACTORS } from '../config/impactFactors';
import { db } from '../db';

const router = Router();

const CO2E_PER_TONNE = IMPACT_FACTORS.co2ePerTonne.value;
const PM25_KG_PER_TONNE = IMPACT_FACTORS.pm25KgPerTonne.value;
const TONNES_PER_ACRE = IMPACT_FACTORS.tonnesPerAcre.value;

router.get('/', (_req, res) => {
  // Strictly count ONLY 'Transaction Completed' transactions
  const totals = db
    .prepare(
      `
      SELECT
        COUNT(*) AS completed_count,
        COALESCE(SUM(quantity_tonnes), 0) AS total_tonnes,
        COALESCE(SUM(total_amount), 0) AS total_earnings_inr
      FROM transactions
      WHERE stage = 'Transaction Completed'
    `
    )
    .get() as {
    completed_count: number;
    total_tonnes: number;
    total_earnings_inr: number;
  };

  const byStateRows = db
    .prepare(
      `
      SELECT
        l.state,
        COUNT(*) AS transactions_count,
        COALESCE(SUM(t.quantity_tonnes), 0) AS tonnes_diverted,
        COALESCE(SUM(t.total_amount), 0) AS earnings_inr
      FROM transactions t
      JOIN listings l ON l.id = t.listing_id
      WHERE t.stage = 'Transaction Completed'
      GROUP BY l.state
      ORDER BY tonnes_diverted DESC
    `
    )
    .all() as Array<{
    state: string;
    transactions_count: number;
    tonnes_diverted: number;
    earnings_inr: number;
  }>;

  const byCropRows = db
    .prepare(
      `
      SELECT
        l.crop_type,
        COUNT(*) AS transactions_count,
        COALESCE(SUM(t.quantity_tonnes), 0) AS tonnes_diverted,
        COALESCE(SUM(t.total_amount), 0) AS earnings_inr
      FROM transactions t
      JOIN listings l ON l.id = t.listing_id
      WHERE t.stage = 'Transaction Completed'
      GROUP BY l.crop_type
      ORDER BY tonnes_diverted DESC
    `
    )
    .all() as Array<{
    crop_type: string;
    transactions_count: number;
    tonnes_diverted: number;
    earnings_inr: number;
  }>;

  const totalTonnes = Number(totals.total_tonnes.toFixed(2));
  const co2ePreventedTonnes = Number((totalTonnes * CO2E_PER_TONNE).toFixed(2));
  const pm25AvoidedKg = Number((totalTonnes * PM25_KG_PER_TONNE).toFixed(1));
  const acresSaved = Number((totalTonnes / TONNES_PER_ACRE).toFixed(1));

  const byState = ['Punjab', 'Haryana', 'Uttar Pradesh', 'Karnataka'].map((stateName) => {
    const match = byStateRows.find((r) => r.state === stateName);
    const tonnes = match ? Number(match.tonnes_diverted.toFixed(2)) : 0;
    return {
      state: stateName,
      transactionsCount: match ? match.transactions_count : 0,
      tonnesDiverted: tonnes,
      co2ePreventedTonnes: Number((tonnes * CO2E_PER_TONNE).toFixed(2)),
      earningsInr: match ? Math.round(match.earnings_inr) : 0,
    };
  });

  const byCropType = byCropRows.map((row) => ({
    cropType: row.crop_type,
    transactionsCount: row.transactions_count,
    tonnesDiverted: Number(row.tonnes_diverted.toFixed(2)),
    earningsInr: Math.round(row.earnings_inr),
  }));

  res.json({
    scope: 'completed_transactions_only',
    isEstimate: true,
    completedTransactionsCount: totals.completed_count,
    totalTonnesDiverted: totalTonnes,
    co2ePreventedTonnes,
    pm25AvoidedKg,
    acresSavedFromBurning: acresSaved,
    farmerEarningsInr: Math.round(totals.total_earnings_inr),
    factors: IMPACT_FACTORS,
    byState,
    byCropType,
  });
});

export default router;
