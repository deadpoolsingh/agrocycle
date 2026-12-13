import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Flame, MapPin, Navigation } from 'lucide-react';
import { LeafletMap, type MapMarkerItem } from '../components/LeafletMap';
import { api } from '../lib/api';
import type { FireHotspot } from '../types';

const STATES = ['All', 'Punjab', 'Haryana', 'Uttar Pradesh'];

export function FireHotspotsPage() {
  const [hotspots, setHotspots] = useState<FireHotspot[]>([]);
  const [disclaimer, setDisclaimer] = useState('');
  const [stateFilter, setStateFilter] = useState('All');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    api
      .getFireHotspots(stateFilter)
      .then((res) => {
        setHotspots(res.hotspots);
        setDisclaimer(res.disclaimer);
      })
      .catch(() => setHotspots([]))
      .finally(() => setLoading(false));
  }, [stateFilter]);

  const markers: MapMarkerItem[] = useMemo(
    () =>
      hotspots.map((h) => ({
        id: h.id,
        lat: h.latitude,
        lng: h.longitude,
        color: h.confidence === 'High' ? '#b91c1c' : '#d97706',
        fillColor: h.confidence === 'High' ? '#ef4444' : '#EAB308',
        radius: Math.max(8, Math.min(16, Math.round(h.intensity_frp_mw / 4))),
        popupHtml: `
          <div style="min-width:190px;font-family:sans-serif">
            <span style="display:inline-block;background:#fef3c7;color:#92400e;font-size:10px;font-weight:700;padding:2px 6px;border-radius:4px">SIMULATED DATA</span>
            <div style="margin-top:4px;font-weight:700;font-size:13px">${h.district}, ${h.state}</div>
            <div style="font-size:12px;color:#475569;margin-top:2px">
              FRP: <b>${h.intensity_frp_mw} MW</b> • Confidence: <b>${h.confidence}</b><br/>
              Est. Affected: ~${h.estimated_acres_affected} acres
            </div>
            ${
              h.nearby_listing_id
                ? `<a href="/listings/${h.nearby_listing_id}" style="display:inline-block;margin-top:6px;color:#166534;font-weight:600;font-size:12px;text-decoration:underline">View Nearby Residue Listing →</a>`
                : ''
            }
          </div>
        `,
      })),
    [hotspots]
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Prominent SIMULATED DATA banner */}
      <div className="mb-6 flex items-start gap-3 rounded-2xl border-2 border-[#EAB308] bg-amber-50 p-4 text-amber-950 shadow-sm">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
        <div>
          <div className="flex items-center gap-2">
            <span className="rounded bg-[#EAB308] px-2 py-0.5 text-xs font-extrabold uppercase tracking-wider text-slate-950">
              SIMULATED DATA
            </span>
            <span className="text-sm font-bold">Demonstration Satellite Fire-Hotspot Feed</span>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-amber-900">
            {disclaimer ||
              'SIMULATED DATA: These fire-hotspot coordinates and FRP intensities are synthetic demo markers representing typical stubble-burning clusters in Punjab, Haryana, and Uttar Pradesh.'}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-3xl font-bold text-slate-900">
            <Flame className="h-7 w-7 text-amber-600" />
            Stubble-Burning Fire Hotspots
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Identify high-risk burning clusters and divert nearby residue to biomass buyers.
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
        </div>

        <div className="space-y-3 lg:col-span-4">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">
            Active Simulated Clusters ({hotspots.length})
          </h2>
          {loading ? (
            <p className="text-sm text-slate-500">Loading simulated hotspots...</p>
          ) : (
            <div className="max-h-[480px] space-y-3 overflow-y-auto pr-1">
              {hotspots.map((h) => (
                <div
                  key={h.id}
                  className="rounded-2xl border border-emerald-900/10 bg-white p-4 shadow-sm"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-400">{h.id} • SIMULATED</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                        h.confidence === 'High'
                          ? 'bg-red-100 text-red-700'
                          : h.confidence === 'Medium'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {h.confidence} Confidence
                    </span>
                  </div>
                  <h3 className="mt-1.5 flex items-center gap-1.5 font-bold text-slate-900">
                    <MapPin className="h-4 w-4 text-amber-600" />
                    {h.district}, {h.state}
                  </h3>
                  <div className="mt-2 flex items-center justify-between text-xs text-slate-600">
                    <span>FRP: <strong>{h.intensity_frp_mw} MW</strong></span>
                    <span>~{h.estimated_acres_affected} acres</span>
                  </div>
                  {h.nearby_listing_id && (
                    <Link
                      to={`/listings/${h.nearby_listing_id}`}
                      className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#166534] hover:underline"
                    >
                      <Navigation className="h-3.5 w-3.5" />
                      View Nearby Marketplace Listing
                    </Link>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
