import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CheckCircle2, CloudOff, IndianRupee, Leaf, Wind } from 'lucide-react';
import { api, formatInr } from '../lib/api';
import type { ImpactStats } from '../types';

const PIE_COLORS = ['#166534', '#EAB308', '#22c55e', '#0f766e', '#84cc16'];

export function ImpactDashboardPage() {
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
            Completed Transactions Only
          </span>
          <h1 className="mt-2 text-3xl font-bold text-slate-900">Verified Environmental &amp; Farmer Impact</h1>
          <p className="mt-1 text-sm text-slate-600">
            Metrics below are calculated strictly from transactions in the{' '}
            <strong>Transaction Completed</strong> stage.
          </p>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase text-slate-500">Residue Diverted</span>
            <Leaf className="h-5 w-5 text-[#166534]" />
          </div>
          <p className="mt-2 text-3xl font-extrabold text-[#166534]">{stats.totalTonnesDiverted} T</p>
          <p className="mt-1 text-xs text-slate-500">
            Across {stats.completedTransactionsCount} completed deal{stats.completedTransactionsCount === 1 ? '' : 's'}
          </p>
        </div>

        <div className="rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase text-slate-500">CO₂e Prevented</span>
            <CloudOff className="h-5 w-5 text-[#166534]" />
          </div>
          <p className="mt-2 text-3xl font-extrabold text-slate-900">{stats.co2ePreventedTonnes} T</p>
          <p className="mt-1 text-xs text-slate-500">~1.46 T CO₂e saved per tonne unburned</p>
        </div>

        <div className="rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase text-slate-500">PM2.5 Avoided</span>
            <Wind className="h-5 w-5 text-amber-600" />
          </div>
          <p className="mt-2 text-3xl font-extrabold text-slate-900">{stats.pm25AvoidedKg} kg</p>
          <p className="mt-1 text-xs text-slate-500">~{stats.acresSavedFromBurning} acres spared from fire</p>
        </div>

        <div className="rounded-2xl border border-emerald-900/10 bg-[#DCFCE7]/50 p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase text-[#166534]">Farmer Earnings</span>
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
          <h2 className="text-lg font-bold text-slate-900">Tonnes Diverted by State</h2>
          <p className="text-xs text-slate-500">Punjab, Haryana, and Uttar Pradesh (Completed Only)</p>
          <div className="mt-4 h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.byState}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="state" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="tonnesDiverted" name="Tonnes Diverted" fill="#166534" radius={[8, 8, 0, 0]} />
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
    </div>
  );
}
