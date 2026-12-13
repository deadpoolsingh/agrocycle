import { Router } from 'express';
import type { FireHotspot } from '../types';

const router = Router();

const SIMULATED_HOTSPOTS: FireHotspot[] = [
  {
    id: 'SIM-PB-01',
    state: 'Punjab',
    district: 'Sangrur',
    latitude: 30.2458,
    longitude: 75.8421,
    intensity_frp_mw: 48.2,
    confidence: 'High',
    detected_at: '2026-11-12T08:15:00Z',
    estimated_acres_affected: 42,
    nearby_listing_id: 3,
    simulated: true,
  },
  {
    id: 'SIM-PB-02',
    state: 'Punjab',
    district: 'Bathinda',
    latitude: 30.211,
    longitude: 74.9455,
    intensity_frp_mw: 61.5,
    confidence: 'High',
    detected_at: '2026-11-12T09:05:00Z',
    estimated_acres_affected: 55,
    nearby_listing_id: 4,
    simulated: true,
  },
  {
    id: 'SIM-PB-03',
    state: 'Punjab',
    district: 'Ludhiana',
    latitude: 30.892,
    longitude: 75.781,
    intensity_frp_mw: 29.4,
    confidence: 'Medium',
    detected_at: '2026-11-12T10:20:00Z',
    estimated_acres_affected: 24,
    nearby_listing_id: 1,
    simulated: true,
  },
  {
    id: 'SIM-PB-04',
    state: 'Punjab',
    district: 'Patiala',
    latitude: 30.3398,
    longitude: 76.3869,
    intensity_frp_mw: 36.8,
    confidence: 'High',
    detected_at: '2026-11-12T11:10:00Z',
    estimated_acres_affected: 31,
    nearby_listing_id: 2,
    simulated: true,
  },
  {
    id: 'SIM-HR-01',
    state: 'Haryana',
    district: 'Karnal',
    latitude: 29.6857,
    longitude: 76.9905,
    intensity_frp_mw: 33.1,
    confidence: 'Medium',
    detected_at: '2026-11-12T07:50:00Z',
    estimated_acres_affected: 28,
    nearby_listing_id: 5,
    simulated: true,
  },
  {
    id: 'SIM-HR-02',
    state: 'Haryana',
    district: 'Sirsa',
    latitude: 29.5349,
    longitude: 75.0289,
    intensity_frp_mw: 52.0,
    confidence: 'High',
    detected_at: '2026-11-12T09:40:00Z',
    estimated_acres_affected: 47,
    nearby_listing_id: 8,
    simulated: true,
  },
  {
    id: 'SIM-HR-03',
    state: 'Haryana',
    district: 'Kurukshetra',
    latitude: 29.9695,
    longitude: 76.8783,
    intensity_frp_mw: 21.7,
    confidence: 'Low',
    detected_at: '2026-11-12T12:00:00Z',
    estimated_acres_affected: 16,
    nearby_listing_id: 6,
    simulated: true,
  },
  {
    id: 'SIM-UP-01',
    state: 'Uttar Pradesh',
    district: 'Muzaffarnagar',
    latitude: 29.4727,
    longitude: 77.7085,
    intensity_frp_mw: 27.9,
    confidence: 'Medium',
    detected_at: '2026-11-12T08:45:00Z',
    estimated_acres_affected: 22,
    nearby_listing_id: 10,
    simulated: true,
  },
  {
    id: 'SIM-UP-02',
    state: 'Uttar Pradesh',
    district: 'Saharanpur',
    latitude: 29.964,
    longitude: 77.546,
    intensity_frp_mw: 38.6,
    confidence: 'High',
    detected_at: '2026-11-12T10:05:00Z',
    estimated_acres_affected: 34,
    nearby_listing_id: 11,
    simulated: true,
  },
  {
    id: 'SIM-UP-03',
    state: 'Uttar Pradesh',
    district: 'Bareilly',
    latitude: 28.367,
    longitude: 79.4304,
    intensity_frp_mw: 19.3,
    confidence: 'Low',
    detected_at: '2026-11-12T13:15:00Z',
    estimated_acres_affected: 14,
    nearby_listing_id: 12,
    simulated: true,
  },
];

router.get('/', (req, res) => {
  const { state } = req.query;
  const filtered =
    typeof state === 'string' && state && state !== 'All'
      ? SIMULATED_HOTSPOTS.filter((h) => h.state === state)
      : SIMULATED_HOTSPOTS;

  res.json({
    simulated: true,
    label: 'SIMULATED DATA',
    disclaimer:
      'SIMULATED DATA: These fire-hotspot coordinates and FRP intensities are synthetic demo markers representing typical stubble-burning clusters in Punjab, Haryana, and Uttar Pradesh.',
    hotspots: filtered,
  });
});

export default router;
