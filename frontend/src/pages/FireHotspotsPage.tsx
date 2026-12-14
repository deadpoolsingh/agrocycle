import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Flame, Info, MapPin, Navigation, Satellite } from 'lucide-react';
import { LeafletMap, type MapMarkerItem } from '../components/LeafletMap';
import { useLanguage } from '../context/LanguageContext';
import { api } from '../lib/api';
import type { FireHotspot } from '../types';

const STATES = ['All', 'Punjab', 'Haryana', 'Uttar Pradesh', 'Karnataka'];

function formatConfidence(c: string): string {
  const lower = c.toLowerCase();
  if (lower === 'h' || lower === 'high') return 'High';
  if (lower === 'n' || lower === 'nominal') return 'Nominal';
  return c.toUpperCase();
}

export function FireHotspotsPage() {
  const { t } = useLanguage();
  const [hotspots, setHotspots] = useState<FireHotspot[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [disclaimer, setDisclaimer] = useState('');
  const [stateFilter, setStateFilter] = useState('All');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    api
      .getFireHotspots(stateFilter)
      .then((res) => {
        setHotspots(res.hotspots);
        setTotalCount(res.totalCount);
        setDisclaimer(res.disclaimer);
      })
      .catch(() => {
        setHotspots([]);
        setTotalCount(0);
      })
      .finally(() => setLoading(false));
  }, [stateFilter]);

  const markers: MapMarkerItem[] = useMemo(
    () =>
      hotspots.map((h) => {
        const isHigh = h.confidence.toLowerCase() === 'h' || h.confidence.toLowerCase() === 'high';
        return {
          id: h.id,
          lat: h.latitude,
          lng: h.longitude,
          color: isHigh ? '#b91c1c' : '#d97706',
          fillColor: isHigh ? '#ef4444' : '#EAB308',
          radius: Math.max(5, Math.min(13, Math.round(Math.sqrt(Math.max(1, h.frp)) * 1.4))),
          popupHtml: `
            <div style="min-width:190px;font-family:sans-serif">
              <span style="display:inline-block;background:#dcfce7;color:#166534;font-size:10px;font-weight:700;padding:2px 6px;border-radius:4px">NASA FIRMS (${h.source})</span>
              <div style="margin-top:4px;font-weight:700;font-size:13px">${h.state} (${h.latitude.toFixed(3)}, ${h.longitude.toFixed(3)})</div>
              <div style="font-size:12px;color:#475569;margin-top:2px">
                FRP: <b>${h.frp} MW</b> • Confidence: <b>${formatConfidence(h.confidence)}</b><br/>
                Detected: ${h.date} ${h.time} UTC
              </div>
              <a href="/marketplace" style="display:inline-block;margin-top:6px;color:#166534;font-weight:600;font-size:12px;text-decoration:underline">Browse Nearby Listings →</a>
            </div>
          `,
        };
      }),
    [hotspots]
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Real Satellite Data & Scope Banner */}
      <div className="mb-6 flex items-start gap-3 rounded-2xl border border-emerald-900/15 bg-emerald-50/70 p-4 text-slate-900 shadow-sm">
        <Satellite className="mt-0.5 h-5 w-5 shrink-0 text-[#166534]" />
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded bg-[#166534] px-2 py-0.5 text-xs font-extrabold uppercase tracking-wider text-white">
              {t('hotspots.badge')}
            </span>
            <span className="text-sm font-bold">NASA FIRMS VIIRS Thermal Detections (Oct–Nov 2026)</span>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-slate-700">
            {disclaimer ||
              'Satellite thermal detections from NASA FIRMS (VIIRS). Satellites detect all thermal anomalies, not exclusively crop-residue burning — shown here as fire activity near listings.'}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-3xl font-bold text-slate-900">
            <Flame className="h-7 w-7 text-amber-600" />
            {t('hotspots.title')}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {t('hotspots.subtitle')}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {STATES.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setStateFilter(s)}
              className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                stateFilter === s
                  ? 'bg-[#166534] text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-emerald-50'
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <LeafletMap markers={markers} heightClass="h-[520px]" />
          <p className="mt-2 flex items-center gap-1.5 text-xs text-slate-500">
            <Info className="h-3.5 w-3.5" />
            Showing top {hotspots.length} of {totalCount.toLocaleString()} nominal/high-confidence detections ordered by Fire Radiative Power (FRP).
          </p>
        </div>

        <div className="space-y-3 lg:col-span-4">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">
            Top Fire Detections ({hotspots.length} / {totalCount.toLocaleString()})
          </h2>
          {loading ? (
            <p className="text-sm text-slate-500">Loading NASA FIRMS detections...</p>
          ) : hotspots.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-4 text-xs text-slate-500">
              No fire detections found for this filter.
            </div>
          ) : (
            <div className="max-h-[480px] space-y-3 overflow-y-auto pr-1">
              {hotspots.slice(0, 40).map((h) => {
                const isHigh = h.confidence.toLowerCase() === 'h' || h.confidence.toLowerCase() === 'high';
                return (
                  <div
                    key={h.id}
                    className="rounded-2xl border border-emerald-900/10 bg-white p-4 shadow-sm"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
                        <MapPin className="h-4 w-4 text-red-600" />
                        {h.state}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                          isHigh ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {formatConfidence(h.confidence)} Confidence
                      </span>
                    </div>

                    <div className="mt-2 grid grid-cols-2 gap-2 text-xs text-slate-600">
                      <div>
                        FRP: <strong className="text-slate-900">{h.frp} MW</strong>
                      </div>
                      <div>
                        Date: <strong className="text-slate-900">{h.date}</strong>
                      </div>
                    </div>

                    <div className="mt-2 text-[11px] text-slate-400">
                      {h.latitude.toFixed(4)}, {h.longitude.toFixed(4)} • {h.source}
                    </div>

                    <Link
                      to={`/marketplace${h.state !== 'Other' ? `?state=${encodeURIComponent(h.state)}` : ''}`}
                      className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#166534] hover:underline"
                    >
                      <Navigation className="h-3.5 w-3.5" />
                      Browse {h.state !== 'Other' ? h.state : 'Nearby'} Listings →
                    </Link>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
