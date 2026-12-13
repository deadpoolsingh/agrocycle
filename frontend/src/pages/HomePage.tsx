import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Flame,
  IndianRupee,
  Leaf,
  MapPin,
  ShieldCheck,
  Sprout,
  Truck,
} from 'lucide-react';
import { api, formatInr } from '../lib/api';
import type { ImpactStats, Listing } from '../types';

export function HomePage() {
  const [impact, setImpact] = useState<ImpactStats | null>(null);
  const [featuredListings, setFeaturedListings] = useState<Listing[]>([]);

  useEffect(() => {
    api.getImpactStats().then(setImpact).catch(() => {});
    api
      .getListings({ status: 'Active' })
      .then((res) => setFeaturedListings(res.listings.slice(0, 3)))
      .catch(() => {});
  }, []);

  return (
    <div>
      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#166534] via-emerald-800 to-emerald-950 text-white">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:px-8 lg:py-24">
          <div className="lg:col-span-7">
            <span className="inline-flex items-center gap-2 rounded-full bg-[#DCFCE7]/15 px-3.5 py-1 text-xs font-semibold uppercase tracking-wider text-[#DCFCE7] ring-1 ring-[#DCFCE7]/30">
              <Sprout className="h-3.5 w-3.5 text-[#EAB308]" />
              Punjab • Haryana • Uttar Pradesh
            </span>
            <h1 className="mt-5 text-4xl font-extrabold tracking-tight sm:text-5xl lg:text-6xl">
              Turning Crop Waste into{' '}
              <span className="text-[#EAB308]">Wealth</span>
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-relaxed text-emerald-100 sm:text-lg">
              AgroCycle connects Indian farmers directly with biomass power plants, compressed biogas (CBG)
              digesters, and eco-packaging mills — replacing stubble burning with verified rural income in ₹.
            </p>
            <div className="mt-8 flex flex-wrap gap-3.5">
              <Link
                to="/marketplace"
                className="inline-flex items-center gap-2 rounded-xl bg-[#EAB308] px-6 py-3.5 text-sm font-bold text-slate-950 shadow-lg transition hover:bg-yellow-400"
              >
                Explore Marketplace
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/login"
                className="inline-flex items-center gap-2 rounded-xl bg-white/10 px-6 py-3.5 text-sm font-semibold text-white ring-1 ring-white/25 transition hover:bg-white/20"
              >
                Demo Farmer / Buyer Login
              </Link>
              <Link
                to="/fire-hotspots"
                className="inline-flex items-center gap-2 rounded-xl border border-amber-300/40 bg-amber-500/10 px-5 py-3.5 text-sm font-semibold text-amber-200 transition hover:bg-amber-500/20"
              >
                <Flame className="h-4 w-4 text-[#EAB308]" />
                Fire Hotspots Map
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="rounded-2xl border border-white/15 bg-white/10 p-6 backdrop-blur-md">
              <div className="flex items-center justify-between border-b border-white/15 pb-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-emerald-200">
                    Verified Completed Impact
                  </p>
                  <p className="text-sm text-emerald-100/80">Counted from completed transactions only</p>
                </div>
                <BarChart3 className="h-6 w-6 text-[#EAB308]" />
              </div>

              <div className="mt-5 grid grid-cols-2 gap-4">
                <div className="rounded-xl bg-white/10 p-4">
                  <p className="text-xs text-emerald-200">Residue Diverted</p>
                  <p className="mt-1 text-2xl font-bold text-white">
                    {impact ? `${impact.totalTonnesDiverted} T` : '—'}
                  </p>
                </div>
                <div className="rounded-xl bg-white/10 p-4">
                  <p className="text-xs text-emerald-200">CO₂e Prevented</p>
                  <p className="mt-1 text-2xl font-bold text-[#DCFCE7]">
                    {impact ? `${impact.co2ePreventedTonnes} T` : '—'}
                  </p>
                </div>
                <div className="rounded-xl bg-white/10 p-4">
                  <p className="text-xs text-emerald-200">Farmer Earnings</p>
                  <p className="mt-1 text-2xl font-bold text-[#EAB308]">
                    {impact ? formatInr(impact.farmerEarningsInr) : '—'}
                  </p>
                </div>
                <div className="rounded-xl bg-white/10 p-4">
                  <p className="text-xs text-emerald-200">Completed Deals</p>
                  <p className="mt-1 text-2xl font-bold text-white">
                    {impact ? impact.completedTransactionsCount : '—'}
                  </p>
                </div>
              </div>

              <Link
                to="/impact"
                className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#DCFCE7] px-4 py-2.5 text-sm font-semibold text-[#166534] hover:bg-white"
              >
                View Full Impact Dashboard
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="text-center">
          <h2 className="text-3xl font-bold tracking-tight text-slate-900">
            How AgroCycle Prevents Stubble Burning
          </h2>
          <p className="mx-auto mt-3 max-w-2xl text-slate-600">
            A transparent, anti-overselling marketplace from farm gate to industrial boiler.
          </p>
        </div>

        <div className="mt-10 grid gap-6 md:grid-cols-4">
          {[
            {
              icon: Leaf,
              title: '1. Farmers List Residue',
              desc: 'Post baled or chopped parali, wheat bhusa, or sugarcane trash with GPS location and price in ₹/tonne.',
            },
            {
              icon: IndianRupee,
              title: '2. Buyers Place Bids',
              desc: 'Bioenergy & paper mills bid up to available tonnage. Overselling is strictly blocked.',
            },
            {
              icon: Truck,
              title: '3. Tracked Collection',
              desc: '5-stage workflow: Bid Accepted, Pickup Scheduled, Residue Collected, Payment Completed, Transaction Completed.',
            },
            {
              icon: ShieldCheck,
              title: '4. Verified Impact',
              desc: 'Only completed transactions count toward CO₂e prevented, PM2.5 avoided, and farmer income.',
            },
          ].map((step) => (
            <div
              key={step.title}
              className="rounded-2xl border border-emerald-900/10 bg-white p-6 shadow-sm transition hover:shadow-md"
            >
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#DCFCE7] text-[#166534]">
                <step.icon className="h-6 w-6" />
              </div>
              <h3 className="mt-4 text-lg font-semibold text-slate-900">{step.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{step.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Featured Listings */}
      <section className="border-y border-emerald-900/10 bg-white py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl font-bold text-slate-900 sm:text-3xl">
                Fresh Crop-Residue Listings
              </h2>
              <p className="mt-1 text-slate-600">
                Seeded across Punjab, Haryana, and Uttar Pradesh with live available tonnage.
              </p>
            </div>
            <Link
              to="/marketplace"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#166534] hover:underline"
            >
              Browse all 12 listings
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-8 grid gap-6 md:grid-cols-3">
            {featuredListings.map((item) => (
              <Link
                key={item.id}
                to={`/listings/${item.id}`}
                className="group flex flex-col justify-between rounded-2xl border border-emerald-900/10 bg-[#F8FAF5] p-5 transition hover:border-[#166534]/40 hover:shadow-md"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full bg-[#DCFCE7] px-2.5 py-1 text-xs font-semibold text-[#166534]">
                      {item.crop_type}
                    </span>
                    <span className="text-xs font-medium text-slate-500">{item.residue_form}</span>
                  </div>
                  <h3 className="mt-3 text-lg font-bold text-slate-900 group-hover:text-[#166534]">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 flex items-center gap-1 text-xs text-slate-600">
                    <MapPin className="h-3.5 w-3.5 text-[#166534]" />
                    {item.village}, {item.district}, {item.state}
                  </p>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-emerald-900/10 pt-4">
                  <div>
                    <p className="text-xs text-slate-500">Available</p>
                    <p className="text-sm font-bold text-slate-900">
                      {item.available_quantity_tonnes} / {item.total_quantity_tonnes} T
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-slate-500">Price</p>
                    <p className="text-base font-bold text-[#166534]">
                      {formatInr(item.price_per_tonne)}/T
                    </p>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="flex flex-col items-start justify-between gap-6 rounded-2xl bg-[#DCFCE7] p-8 md:flex-row md:items-center">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-[#166534]">
              <CheckCircle2 className="h-4 w-4" />
              Ready to try the end-to-end flow?
            </div>
            <h2 className="mt-1 text-2xl font-bold text-slate-900">
              Test bidding, anti-overselling protection, and 5-stage fulfillment.
            </h2>
          </div>
          <Link
            to="/login"
            className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-[#166534] px-6 py-3 text-sm font-semibold text-white hover:bg-emerald-900"
          >
            Sign in with Demo Account
            <ArrowRight className="h-4 w-4 text-[#EAB308]" />
          </Link>
        </div>
      </section>
    </div>
  );
}
