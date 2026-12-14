import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Flame, LayoutGrid, Map as MapIcon, MapPin, Search, SlidersHorizontal, Sparkles, Truck } from 'lucide-react';
import { LeafletMap, type MapMarkerItem } from '../components/LeafletMap';
import { useLanguage } from '../context/LanguageContext';
import { API_URL, api, formatInr } from '../lib/api';
import type { Listing } from '../types';

const BUYER_HUBS: Record<string, { label: string; lat: number; lng: number }> = {
  patiala: { label: 'Patiala, PB', lat: 30.3398, lng: 76.3869 },
  ludhiana: { label: 'Ludhiana, PB', lat: 30.901, lng: 75.8573 },
  panipat: { label: 'Panipat, HR', lat: 29.3909, lng: 76.9635 },
  karnal: { label: 'Karnal, HR', lat: 29.6857, lng: 76.9905 },
  meerut: { label: 'Meerut, UP', lat: 28.9845, lng: 77.7064 },
  bengaluru: { label: 'Bengaluru, KA', lat: 12.9716, lng: 77.5946 },
  mandya: { label: 'Mandya, KA', lat: 12.5218, lng: 76.8951 },
};

const STATES = ['All', 'Punjab', 'Haryana', 'Uttar Pradesh', 'Karnataka'];
const CROP_TYPES = [
  'All',
  'Paddy Straw (Parali)',
  'Wheat Straw (Bhusa)',
  'Sugarcane Trash',
  'Mustard Stalks',
  'Cotton Stalks',
  'Maize Stover',
  'Ragi / Millet Straw',
];

export function MarketplacePage() {
  const { t } = useLanguage();
  const [listings, setListings] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'grid' | 'map' | 'split'>('split');

  const [search, setSearch] = useState('');
  const [stateFilter, setStateFilter] = useState('All');
  const [cropFilter, setCropFilter] = useState('All');
  const [buyerHub, setBuyerHub] = useState('patiala');
  const [sortBy, setSortBy] = useState<'match' | 'nearest' | 'biggest' | 'best_price'>('match');

  useEffect(() => {
    setLoading(true);
    const hub = BUYER_HUBS[buyerHub] || BUYER_HUBS.patiala;
    const params: Record<string, string> = {
      buyer_lat: String(hub.lat),
      buyer_lng: String(hub.lng),
      sort: sortBy,
    };
    if (stateFilter !== 'All') params.state = stateFilter;
    if (cropFilter !== 'All') params.crop_type = cropFilter;
    if (search.trim()) params.search = search.trim();

    api
      .getListings(params)
      .then((res) => setListings(res.listings))
      .catch(() => setListings([]))
      .finally(() => setLoading(false));
  }, [stateFilter, cropFilter, search, buyerHub, sortBy]);

  const mapMarkers: MapMarkerItem[] = useMemo(
    () =>
      listings.map((item) => ({
        id: item.id,
        lat: item.latitude,
        lng: item.longitude,
        color: item.status === 'Active' ? '#166534' : '#64748b',
        fillColor: item.status === 'Active' ? '#22c55e' : '#94a3b8',
        radius: 9,
        popupHtml: `
          <div style="min-width:190px;font-family:sans-serif">
            <strong style="color:#166534;font-size:13px">${item.title}</strong><br/>
            <span style="font-size:12px;color:#475569">${item.village}, ${item.district}, ${item.state}</span><br/>
            <div style="margin-top:6px;font-size:12px">
              <b>${item.available_quantity_tonnes} T</b> avail • <b>₹${item.price_per_tonne.toLocaleString('en-IN')}/T</b>
            </div>
            <a href="/listings/${item.id}" style="display:inline-block;margin-top:6px;color:#166534;font-weight:600;font-size:12px;text-decoration:underline">
              View &amp; Place Bid →
            </a>
          </div>
        `,
      })),
    [listings]
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">{t('market.title')}</h1>
          <p className="mt-1 text-sm text-slate-600">{t('market.subtitle')}</p>
        </div>

        <div className="inline-flex rounded-xl border border-emerald-900/15 bg-white p-1 shadow-sm">
          {[
            { id: 'split', label: 'Split View' },
            { id: 'grid', label: 'Grid', icon: LayoutGrid },
            { id: 'map', label: 'Map', icon: MapIcon },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setViewMode(tab.id as 'grid' | 'map' | 'split')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                viewMode === tab.id
                  ? 'bg-[#166534] text-white'
                  : 'text-slate-600 hover:bg-emerald-50'
              }`}
            >
              {tab.icon && <tab.icon className="h-3.5 w-3.5" />}
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Filters */}
      <div className="mt-6 grid gap-3 rounded-2xl border border-emerald-900/10 bg-white p-4 shadow-sm md:grid-cols-6">
        <div className="relative md:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search by district, village, or title..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-sm focus:border-[#166534] focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-2">
          <SlidersHorizontal className="h-4 w-4 shrink-0 text-slate-400" />
          <select
            value={stateFilter}
            onChange={(e) => setStateFilter(e.target.value)}
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[#166534] focus:outline-none"
          >
            {STATES.map((s) => (
              <option key={s} value={s}>
                {s === 'All' ? 'All States' : s}
              </option>
            ))}
          </select>
        </div>

        <div>
          <select
            value={cropFilter}
            onChange={(e) => setCropFilter(e.target.value)}
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[#166534] focus:outline-none"
          >
            {CROP_TYPES.map((c) => (
              <option key={c} value={c}>
                {c === 'All' ? 'All Crop Residues' : c}
              </option>
            ))}
          </select>
        </div>

        <div>
          <select
            value={buyerHub}
            onChange={(e) => setBuyerHub(e.target.value)}
            title="Your Buyer Hub Location"
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[#166534] focus:outline-none"
          >
            {Object.entries(BUYER_HUBS).map(([key, hub]) => (
              <option key={key} value={key}>
                From: {hub.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'match' | 'nearest' | 'biggest' | 'best_price')}
            title="Sort listings"
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-medium focus:border-[#166534] focus:outline-none"
          >
            <option value="match">{t('market.sortMatch')}</option>
            <option value="nearest">{t('market.sortNearest')}</option>
            <option value="biggest">{t('market.sortBiggest')}</option>
            <option value="best_price">{t('market.sortPrice')}</option>
          </select>
        </div>
      </div>

      {/* Content */}
      <div className={`mt-6 grid gap-6 ${viewMode === 'split' ? 'lg:grid-cols-12' : 'grid-cols-1'}`}>
        {viewMode !== 'map' && (
          <div className={viewMode === 'split' ? 'lg:col-span-7' : ''}>
            {loading ? (
              <div className="rounded-2xl border border-emerald-900/10 bg-white p-12 text-center text-sm text-slate-500">
                Loading listings...
              </div>
            ) : listings.length === 0 ? (
              <div className="rounded-2xl border border-emerald-900/10 bg-white p-12 text-center text-sm text-slate-500">
                No crop-residue listings match your filters.
              </div>
            ) : (
              <div className={`grid gap-4 ${viewMode === 'grid' ? 'md:grid-cols-2 lg:grid-cols-3' : 'sm:grid-cols-2'}`}>
                {listings.map((item) => (
                  <Link
                    key={item.id}
                    to={`/listings/${item.id}`}
                    className="group flex flex-col justify-between rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-sm transition hover:border-[#166534]/50 hover:shadow-md"
                  >
                    <div>
                      {item.photo_url && (
                        <img
                          src={item.photo_url.startsWith('http') ? item.photo_url : `${API_URL}${item.photo_url}`}
                          alt={item.title}
                          className="mb-3 h-36 w-full rounded-xl object-cover"
                        />
                      )}
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-xs font-semibold text-[#166534]">
                          {item.crop_type}
                        </span>
                        <div className="flex items-center gap-1.5">
                          {item.match_score !== undefined && (
                            <span className="inline-flex items-center gap-0.5 rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-bold text-indigo-700">
                              <Sparkles className="h-3 w-3" />
                              {item.match_score}% Match
                            </span>
                          )}
                          <span
                            className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                              item.status === 'Active'
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {item.status}
                          </span>
                        </div>
                      </div>

                      <h2 className="mt-3 text-base font-bold text-slate-900 group-hover:text-[#166534]">
                        {item.title}
                      </h2>

                      <p className="mt-1.5 flex items-center gap-1 text-xs text-slate-600">
                        <MapPin className="h-3.5 w-3.5 text-[#166534]" />
                        {item.village}, {item.district}, {item.state}
                      </p>

                      {item.distance_km !== undefined && item.transport_cost_per_tonne !== undefined && (
                        <p className="mt-1 flex items-center gap-1 text-[11px] text-slate-500">
                          <Truck className="h-3.5 w-3.5 text-slate-400" />
                          {item.distance_km} km away • Est. transport: {formatInr(item.transport_cost_per_tonne)}/T
                        </p>
                      )}

                      {(item.nearby_fire_count ?? 0) > 0 && (
                        <div className="mt-2 inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-900">
                          <Flame className="h-3 w-3 text-amber-600" />
                          {t('market.highFire')} ({item.nearby_fire_count} within 10 km)
                        </div>
                      )}

                      <p className="mt-2 line-clamp-2 text-xs text-slate-500">{item.description}</p>
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                      <div>
                        <span className="block text-[11px] text-slate-500">Available / Total</span>
                        <span className="text-sm font-bold text-slate-900">
                          {item.available_quantity_tonnes} / {item.total_quantity_tonnes} T
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="block text-[11px] text-slate-500">{item.residue_form}</span>
                        <span className="text-base font-bold text-[#166534]">
                          {formatInr(item.price_per_tonne)}/T
                        </span>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        )}

        {viewMode !== 'grid' && (
          <div className={viewMode === 'split' ? 'lg:col-span-5' : ''}>
            <div className="sticky top-24">
              <LeafletMap
                markers={mapMarkers}
                heightClass={viewMode === 'map' ? 'h-[580px]' : 'h-[540px]'}
              />
              <p className="mt-2 text-xs text-slate-500">
                Showing {listings.length} listing{listings.length === 1 ? '' : 's'} on OpenStreetMap. Click any pin for details.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
