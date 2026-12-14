import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CreditCard } from 'lucide-react';
import { StageStepper } from '../components/StageStepper';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { api, formatInr } from '../lib/api';
import { TRANSACTION_STAGES, type Bid, type Transaction } from '../types';

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export function BuyerDashboardPage() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const [bids, setBids] = useState<Bid[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadData = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [bRes, tRes] = await Promise.all([
        api.getBids({ buyer_id: String(user.id) }),
        api.getTransactions({ buyer_id: String(user.id) }),
      ]);
      setBids(bRes.bids);
      setTransactions(tRes.transactions);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load buyer data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user?.role === 'buyer') {
      loadData();
    } else {
      setLoading(false);
    }
  }, [user]);

  if (!user) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <h1 className="text-2xl font-bold text-slate-900">Buyer Dashboard</h1>
        <p className="mt-2 text-slate-600">Sign in with a Demo Buyer account to view bids and deliveries.</p>
        <Link to="/login" className="mt-4 inline-flex rounded-xl bg-[#166534] px-5 py-2.5 text-sm font-semibold text-white">
          Go to Login
        </Link>
      </div>
    );
  }

  if (user.role !== 'buyer') {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <h1 className="text-2xl font-bold text-slate-900">Buyer Access Only</h1>
        <p className="mt-2 text-slate-600">
          You are logged in as a Farmer ({user.name}). Visit the Farmer Dashboard or switch accounts.
        </p>
        <Link to="/farmer" className="mt-4 inline-flex rounded-xl bg-[#166534] px-5 py-2.5 text-sm font-semibold text-white">
          Go to Farmer Dashboard
        </Link>
      </div>
    );
  }

  const handleAdvanceStage = async (tx: Transaction) => {
    const idx = TRANSACTION_STAGES.indexOf(tx.stage);
    if (idx < 0 || idx >= TRANSACTION_STAGES.length - 1) return;
    const nextStage = TRANSACTION_STAGES[idx + 1];
    setError('');
    try {
      await api.advanceTransactionStage(tx.id, { stage: nextStage });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update stage');
    }
  };

  const handleRazorpayPay = async (tx: Transaction) => {
    setError('');
    try {
      const order = await api.createPaymentOrder(tx.id);
      if (order.mode === 'razorpay_test' && order.keyId) {
        const loaded = await loadRazorpayScript();
        if (!loaded || !window.Razorpay) {
          throw new Error('Could not load Razorpay Checkout script.');
        }
        const rzp = new window.Razorpay({
          key: order.keyId,
          amount: order.amount,
          currency: order.currency,
          name: 'AgroCycle India',
          description: `${tx.listing_title || 'Crop Residue'} (${tx.quantity_tonnes} T)`,
          order_id: order.orderId,
          handler: async (response: {
            razorpay_order_id: string;
            razorpay_payment_id: string;
            razorpay_signature: string;
          }) => {
            await api.verifyPayment({
              transaction_id: tx.id,
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            });
            await loadData();
          },
          prefill: {
            name: user.name,
            email: user.email,
            contact: user.phone,
          },
          theme: { color: '#166534' },
        });
        rzp.open();
      } else {
        // Test-mode fallback when RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET are not set in backend .env
        await api.verifyPayment({
          transaction_id: tx.id,
          razorpay_order_id: order.orderId,
          razorpay_payment_id: `pay_test_${tx.id}_${Date.now()}`,
        });
        await loadData();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Payment failed');
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-amber-700">Buyer Hub</span>
          <h1 className="text-3xl font-bold text-slate-900">Welcome, {user.name}</h1>
          <p className="text-sm text-slate-600">
            {user.organization ? `${user.organization} • ` : ''}
            {user.district}, {user.state}
          </p>
        </div>

        <Link
          to="/marketplace"
          className="inline-flex items-center gap-2 rounded-xl bg-[#166534] px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-900"
        >
          Find More Residue
          <ArrowRight className="h-4 w-4 text-[#EAB308]" />
        </Link>
      </div>

      {error && (
        <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <p className="mt-8 text-sm text-slate-500">Loading your bids &amp; transactions...</p>
      ) : (
        <div className="mt-8 space-y-10">
          {/* Active & Completed Transactions */}
          <section>
            <h2 className="text-xl font-bold text-slate-900">My Transactions ({transactions.length})</h2>
            {transactions.length === 0 ? (
              <p className="mt-2 text-sm text-slate-500">No accepted transactions yet.</p>
            ) : (
              <div className="mt-4 space-y-4">
                {transactions.map((tx) => {
                  const isDone = tx.stage === 'Transaction Completed';
                  const stageIdx = TRANSACTION_STAGES.indexOf(tx.stage);
                  const nextStage = !isDone ? TRANSACTION_STAGES[stageIdx + 1] : null;

                  return (
                    <div
                      key={tx.id}
                      className="rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-sm"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <Link
                            to={`/listings/${tx.listing_id}`}
                            className="font-bold text-slate-900 hover:text-[#166534]"
                          >
                            {tx.listing_title}
                          </Link>
                          <p className="text-xs text-slate-600">
                            Farmer: <strong>{tx.farmer_name}</strong> • {tx.quantity_tonnes} T •{' '}
                            <strong>{formatInr(tx.total_amount)}</strong>
                            {tx.pickup_date ? ` • Pickup: ${tx.pickup_date}` : ''}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {stageIdx < TRANSACTION_STAGES.indexOf('Payment Completed') && (
                            <button
                              type="button"
                              onClick={() => handleRazorpayPay(tx)}
                              className="inline-flex items-center gap-1.5 rounded-xl bg-[#EAB308] px-3.5 py-2 text-xs font-bold text-slate-900 hover:bg-amber-400"
                            >
                              <CreditCard className="h-3.5 w-3.5" />
                              {t('buyer.payRazorpay')}
                            </button>
                          )}
                          {nextStage ? (
                            <button
                              type="button"
                              onClick={() => handleAdvanceStage(tx)}
                              className="rounded-xl bg-[#166534] px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-900"
                            >
                              Advance to “{nextStage}”
                            </button>
                          ) : (
                            <span className="rounded-full bg-[#DCFCE7] px-3 py-1 text-xs font-bold text-[#166534]">
                              Transaction Completed
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="mt-3">
                        <StageStepper currentStage={tx.stage} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Placed Bids */}
          <section>
            <h2 className="text-xl font-bold text-slate-900">My Placed Bids ({bids.length})</h2>
            {bids.length === 0 ? (
              <p className="mt-2 text-sm text-slate-500">You haven&apos;t placed any bids yet.</p>
            ) : (
              <div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {bids.map((b) => (
                  <div
                    key={b.id}
                    className="rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-sm"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-slate-500">
                        {b.district}, {b.state}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          b.status === 'Accepted'
                            ? 'bg-[#DCFCE7] text-[#166534]'
                            : b.status === 'Rejected'
                              ? 'bg-red-100 text-red-700'
                              : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {b.status}
                      </span>
                    </div>
                    <Link
                      to={`/listings/${b.listing_id}`}
                      className="mt-2 block font-bold text-slate-900 hover:text-[#166534]"
                    >
                      {b.listing_title}
                    </Link>
                    <p className="mt-2 text-sm text-slate-700">
                      <strong>{b.quantity_tonnes} T</strong> @ {formatInr(b.offer_price_per_tonne)}/T
                    </p>
                    <p className="text-xs font-bold text-[#166534]">Total: {formatInr(b.total_amount)}</p>
                    {b.estimated_transport_cost != null && (
                      <p className="mt-1 text-[11px] text-slate-500">
                        Est. Transport ({b.distance_km ?? '?'} km): {formatInr(b.estimated_transport_cost)}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
