import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, BookOpen, CheckCircle2, CloudOff, Flame, IndianRupee, Leaf, Sprout, Wind } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { api, formatInr } from '../lib/api';
import type { ImpactStats } from '../types';

const PIE_COLORS = ['#166534', '#EAB308', '#22c55e', '#0f766e', '#84cc16'];

export function ImpactDashboardPage() {
  const { t } = useLanguage();
  const [stats, setStats] = useState<ImpactStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .getImpactStats()
      .then(setStats)
      .catch(() => setStats(null))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="mx-auto max-w-7xl px-4 py-12 text-center text-slate-500">Loading impact metrics...</div>;
  }

  if (!stats) {
    return <div className="mx-auto max-w-7xl px-4 py-12 text-center text-red-600">Could not load impact data.</div>;
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#DCFCE7] px-3 py-1 text-xs font-semibold text-[#166534]">
            <CheckCircle2 className="h-3.5 w-3.5" />
            {t('impact.badge')}
          </span>
          <h1 className="mt-2 text-3xl font-bold text-slate-900">{t('impact.title')}</h1>
          <p className="mt-1 text-sm text-slate-600">{t('impact.subtitle')}</p>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase text-slate-500">{t('home.residueDiverted')}</span>
            <Leaf className="h-5 w-5 text-[#166534]" />
          </div>
          <p className="mt-2 text-3xl font-extrabold text-[#166534]">{stats.totalTonnesDiverted} T</p>
          <p className="mt-1 text-xs text-slate-500">
            Across {stats.completedTransactionsCount} completed deal{stats.completedTransactionsCount === 1 ? '' : 's'}
          </p>
        </div>

        <div className="rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase text-slate-500">{t('home.co2Prevented')}</span>
            <CloudOff className="h-5 w-5 text-[#166534]" />
          </div>
          <p className="mt-2 text-3xl font-extrabold text-slate-900">{stats.co2ePreventedTonnes} T</p>
          <p className="mt-1 text-xs text-slate-500">
            Estimate (~{stats.factors?.co2ePerTonne.value ?? 1.46} T CO₂e saved/tonne unburned)
          </p>
        </div>

        <div className="rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase text-slate-500">{t('impact.pm25')}</span>
            <Wind className="h-5 w-5 text-amber-600" />
          </div>
          <p className="mt-2 text-3xl font-extrabold text-slate-900">{stats.pm25AvoidedKg} kg</p>
          <p className="mt-1 text-xs text-slate-500">
            Estimate (~{stats.acresSavedFromBurning} acres spared from fire)
          </p>
        </div>

        <div className="rounded-2xl border border-emerald-900/10 bg-[#DCFCE7]/50 p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase text-[#166534]">{t('home.farmerEarnings')}</span>
            <IndianRupee className="h-5 w-5 text-[#166534]" />
          </div>
          <p className="mt-2 text-3xl font-extrabold text-[#166534]">
            {formatInr(stats.farmerEarningsInr)}
          </p>
          <p className="mt-1 text-xs text-emerald-900/80">Direct verified payouts in ₹</p>
        </div>
      </div>

      {/* Charts */}
      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-emerald-900/10 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-slate-900">State Impact: Tonnes Diverted vs. Est. CO₂e</h2>
          <p className="text-xs text-slate-500">Punjab, Haryana, and Uttar Pradesh (Completed Deals Only)</p>
          <div className="mt-4 h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.byState}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="state" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="tonnesDiverted" name="Tonnes Diverted (T)" fill="#166534" radius={[6, 6, 0, 0]} />
                <Bar dataKey="co2ePreventedTonnes" name="Est. CO₂e Prevented (T)" fill="#EAB308" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-emerald-900/10 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-slate-900">Residue Mix (Completed Deals)</h2>
          <p className="text-xs text-slate-500">Share of completed tonnage by crop residue type</p>
          {stats.byCropType.length === 0 ? (
            <div className="flex h-72 items-center justify-center text-sm text-slate-400">
              No completed transactions yet.
            </div>
          ) : (
            <div className="mt-4 h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={stats.byCropType}
                    dataKey="tonnesDiverted"
                    nameKey="cropType"
                    cx="50%"
                    cy="50%"
                    outerRadius={95}
                    label={({ name, value }) => `${name}: ${value}T`}
                  >
                    {stats.byCropType.map((entry, idx) => (
                      <Cell key={entry.cropType} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Visual Conversion Pipeline: How 1 Tonne Diverted = Impact (Estimates) */}
      <div className="mt-8 rounded-2xl border border-emerald-900/10 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-amber-900">
              Literature-Based Estimates
            </span>
            <h2 className="mt-1.5 text-lg font-bold text-slate-900">
              {t('impact.factorsTitle')}
            </h2>
            <p className="text-xs text-slate-500">
              Visual breakdown of the emission &amp; yield factors applied to your{' '}
              <strong>{stats.totalTonnesDiverted} T</strong> of completed deals.
            </p>
          </div>
          <div className="flex items-center gap-2 rounded-xl bg-[#DCFCE7] px-3.5 py-2 text-xs font-bold text-[#166534]">
            <Leaf className="h-4 w-4" />
            {stats.totalTonnesDiverted} T Diverted
            <ArrowRight className="h-3.5 w-3.5" />
            3 Impact Estimates
          </div>
        </div>

        <div className="mt-5 grid gap-4 md:grid-cols-3">
          {/* Card 1: CO2e */}
          <div className="flex flex-col justify-between rounded-2xl border border-emerald-900/10 bg-[#F8FAF5] p-4">
            <div>
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#166534]">
                  <CloudOff className="h-4 w-4" /> CO₂e Prevented
                </span>
                <span className="rounded-md bg-white px-2 py-0.5 text-[11px] font-bold text-slate-700 shadow-sm">
                  × {stats.factors?.co2ePerTonne.value ?? 1.46}
                </span>
              </div>
              <div className="mt-3 flex items-baseline gap-1.5">
                <span className="text-2xl font-extrabold text-slate-900">
                  {stats.factors?.co2ePerTonne.value ?? 1.46} T
                </span>
                <span className="text-xs text-slate-500">CO₂e / tonne straw</span>
              </div>
              <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-emerald-900/10">
                <div className="h-full w-4/5 rounded-full bg-[#166534]" />
              </div>
              <p className="mt-2 rounded-lg bg-white px-2.5 py-1.5 font-mono text-[11px] text-slate-700">
                {stats.totalTonnesDiverted} T × 1.46 = <strong>{stats.co2ePreventedTonnes} T CO₂e</strong>
              </p>
            </div>
            <div className="mt-3 flex items-start gap-1.5 border-t border-emerald-900/10 pt-2.5 text-[11px] text-slate-500">
              <BookOpen className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#166534]" />
              <span>{stats.factors?.co2ePerTonne.source}</span>
            </div>
          </div>

          {/* Card 2: PM2.5 */}
          <div className="flex flex-col justify-between rounded-2xl border border-amber-200/70 bg-amber-50/40 p-4">
            <div>
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-800">
                  <Wind className="h-4 w-4" /> PM2.5 Smoke Avoided
                </span>
                <span className="rounded-md bg-white px-2 py-0.5 text-[11px] font-bold text-slate-700 shadow-sm">
                  × {stats.factors?.pm25KgPerTonne.value ?? 8.5}
                </span>
              </div>
              <div className="mt-3 flex items-baseline gap-1.5">
                <span className="text-2xl font-extrabold text-slate-900">
                  {stats.factors?.pm25KgPerTonne.value ?? 8.5} kg
                </span>
                <span className="text-xs text-slate-500">PM2.5 / tonne straw</span>
              </div>
              <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-amber-900/10">
                <div className="h-full w-3/4 rounded-full bg-[#EAB308]" />
              </div>
              <p className="mt-2 rounded-lg bg-white px-2.5 py-1.5 font-mono text-[11px] text-slate-700">
                {stats.totalTonnesDiverted} T × 8.5 = <strong>{stats.pm25AvoidedKg} kg PM2.5</strong>
              </p>
            </div>
            <div className="mt-3 flex items-start gap-1.5 border-t border-amber-200/70 pt-2.5 text-[11px] text-slate-500">
              <BookOpen className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700" />
              <span>{stats.factors?.pm25KgPerTonne.source}</span>
            </div>
          </div>

          {/* Card 3: Acreage */}
          <div className="flex flex-col justify-between rounded-2xl border border-emerald-900/10 bg-[#F8FAF5] p-4">
            <div>
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#166534]">
                  <Sprout className="h-4 w-4" /> Farmland Spared
                </span>
                <span className="rounded-md bg-white px-2 py-0.5 text-[11px] font-bold text-slate-700 shadow-sm">
                  ÷ {stats.factors?.tonnesPerAcre.value ?? 2.2}
                </span>
              </div>
              <div className="mt-3 flex items-baseline gap-1.5">
                <span className="text-2xl font-extrabold text-slate-900">
                  {stats.factors?.tonnesPerAcre.value ?? 2.2} T
                </span>
                <span className="text-xs text-slate-500">straw / acre (avg)</span>
              </div>
              <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-emerald-900/10">
                <div className="h-full w-2/3 rounded-full bg-emerald-600" />
              </div>
              <p className="mt-2 rounded-lg bg-white px-2.5 py-1.5 font-mono text-[11px] text-slate-700">
                {stats.totalTonnesDiverted} T ÷ 2.2 = <strong>{stats.acresSavedFromBurning} acres</strong>
              </p>
            </div>
            <div className="mt-3 flex items-start gap-1.5 border-t border-emerald-900/10 pt-2.5 text-[11px] text-slate-500">
              <BookOpen className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#166534]" />
              <span>{stats.factors?.tonnesPerAcre.source}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Data Transparency: Real vs. Synthetic */}
      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <div className="flex items-start gap-3 rounded-2xl border border-emerald-900/15 bg-emerald-50/70 p-5 shadow-sm">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#166534] text-white">
            <Flame className="h-4 w-4 text-[#EAB308]" />
          </div>
          <div>
            <span className="rounded bg-[#166534] px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white">
              Real Data
            </span>
            <h3 className="mt-1 text-sm font-bold text-slate-900">NASA FIRMS Satellite &amp; Sourced Factors</h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              Fire detections come from NASA FIRMS (VIIRS, Oct–Nov 2026) and impact conversion factors come from the
              published studies cited above.
            </p>
          </div>
        </div>

        <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50/70 p-5 shadow-sm">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EAB308] text-slate-900">
            <CheckCircle2 className="h-4 w-4" />
          </div>
          <div>
            <span className="rounded bg-[#EAB308] px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-950">
              Synthetic Demo Data
            </span>
            <h3 className="mt-1 text-sm font-bold text-slate-900">Marketplace Users, Listings &amp; Deals</h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              Seeded farmer/buyer accounts, crop-residue listings, bids, and fulfillment transactions are demo data. Use{' '}
              <strong>Reset Demo</strong> in the navbar anytime to restore the initial state.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
