import { useEffect, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Calendar, Droplets, Flame, IndianRupee, MapPin, ShieldCheck, User } from 'lucide-react';
import { LeafletMap } from '../components/LeafletMap';
import { useAuth } from '../context/AuthContext';
import { API_URL, api, formatInr } from '../lib/api';
import type { Bid, Listing } from '../types';

export function ListingDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();

  const [listing, setListing] = useState<Listing | null>(null);
  const [bids, setBids] = useState<Bid[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [qty, setQty] = useState('');
  const [offerPrice, setOfferPrice] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [bidSuccess, setBidSuccess] = useState('');
  const [bidError, setBidError] = useState('');

  const loadListing = async () => {
    if (!id) return;
    setLoading(true);
    setError('');
    try {
      const res = await api.getListing(Number(id));
      setListing(res.listing);
      setBids(res.bids);
      setOfferPrice(String(res.listing.price_per_tonne));
      setQty(String(Math.min(20, Math.max(1, res.listing.available_quantity_tonnes))));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load listing');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadListing();
  }, [id]);

  const handlePlaceBid = async (e: FormEvent) => {
    e.preventDefault();
    if (!listing) return;
    setBidError('');
    setBidSuccess('');

    const numQty = Number(qty);
    const numPrice = Number(offerPrice);

    if (numQty > listing.available_quantity_tonnes) {
      setBidError(
        `Cannot bid ${numQty} T: only ${listing.available_quantity_tonnes} T available. Overselling is blocked.`
      );
      return;
    }

    setSubmitting(true);
    try {
      await api.placeBid({
        listing_id: listing.id,
        quantity_tonnes: numQty,
        offer_price_per_tonne: numPrice,
        message,
      });
      setBidSuccess('Bid submitted! The farmer can now review and accept it.');
      setMessage('');
      await loadListing();
    } catch (err) {
      setBidError(err instanceof Error ? err.message : 'Failed to place bid');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <div className="mx-auto max-w-5xl px-4 py-12 text-center text-slate-500">Loading listing...</div>;
  }

  if (error || !listing) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12 text-center">
        <p className="text-red-600">{error || 'Listing not found'}</p>
        <Link to="/marketplace" className="mt-4 inline-block text-sm font-semibold text-[#166534] underline">
          Back to Marketplace
        </Link>
      </div>
    );
  }

  const estimatedTotal = (Number(qty) || 0) * (Number(offerPrice) || 0);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <Link
        to="/marketplace"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#166534] hover:underline"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Marketplace
      </Link>

      <div className="mt-5 grid gap-8 lg:grid-cols-12">
        {/* Left Details */}
        <div className="space-y-6 lg:col-span-7">
          <div className="rounded-2xl border border-emerald-900/10 bg-white p-6 shadow-sm">
            {listing.photo_url && (
              <img
                src={listing.photo_url.startsWith('http') ? listing.photo_url : `${API_URL}${listing.photo_url}`}
                alt={listing.title}
                className="mb-5 h-64 w-full rounded-xl object-cover"
              />
            )}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="rounded-full bg-[#DCFCE7] px-3 py-1 text-xs font-semibold text-[#166534]">
                {listing.crop_type} • {listing.residue_form}
              </span>
              <span
                className={`rounded-full px-3 py-1 text-xs font-semibold ${
                  listing.status === 'Active'
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                {listing.status}
              </span>
            </div>

            <h1 className="mt-4 text-2xl font-bold text-slate-900 sm:text-3xl">{listing.title}</h1>
            <p className="mt-2 flex items-center gap-1.5 text-sm text-slate-600">
              <MapPin className="h-4 w-4 text-[#166534]" />
              {listing.village}, {listing.district}, {listing.state}
            </p>

            {(listing.nearby_fire_count ?? 0) > 0 && (
              <div className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-900">
                <Flame className="h-3.5 w-3.5 text-amber-600" />
                High fire activity nearby ({listing.nearby_fire_count} NASA FIRMS detections within 10 km)
              </div>
            )}

            <p className="mt-4 text-sm leading-relaxed text-slate-700">{listing.description}</p>

            <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
              <div className="rounded-xl bg-[#F8FAF5] p-3">
                <span className="text-xs text-slate-500">Available</span>
                <p className="mt-0.5 text-lg font-bold text-[#166534]">
                  {listing.available_quantity_tonnes} T
                </p>
                <span className="text-[11px] text-slate-400">of {listing.total_quantity_tonnes} T</span>
              </div>
              <div className="rounded-xl bg-[#F8FAF5] p-3">
                <span className="text-xs text-slate-500">Ask Price</span>
                <p className="mt-0.5 text-lg font-bold text-slate-900">
                  {formatInr(listing.price_per_tonne)}
                </p>
                <span className="text-[11px] text-slate-400">per tonne</span>
              </div>
              <div className="rounded-xl bg-[#F8FAF5] p-3">
                <span className="flex items-center gap-1 text-xs text-slate-500">
                  <Droplets className="h-3.5 w-3.5" /> Moisture
                </span>
                <p className="mt-0.5 text-lg font-bold text-slate-900">{listing.moisture_percent}%</p>
              </div>
              <div className="rounded-xl bg-[#F8FAF5] p-3">
                <span className="flex items-center gap-1 text-xs text-slate-500">
                  <Calendar className="h-3.5 w-3.5" /> Harvested
                </span>
                <p className="mt-0.5 text-sm font-bold text-slate-900">{listing.harvest_date}</p>
              </div>
            </div>

            <div className="mt-5 flex items-center gap-3 border-t border-slate-100 pt-4 text-sm text-slate-600">
              <User className="h-4 w-4 text-[#166534]" />
              <span>
                Listed by <strong className="text-slate-900">{listing.farmer_name}</strong> ({listing.farmer_phone})
              </span>
            </div>
          </div>

          {/* Map Location */}
          <div className="rounded-2xl border border-emerald-900/10 bg-white p-4 shadow-sm">
            <h2 className="mb-3 text-sm font-bold text-slate-900">Farm-Gate Pickup Location</h2>
            <LeafletMap
              heightClass="h-[280px]"
              markers={[
                {
                  id: listing.id,
                  lat: listing.latitude,
                  lng: listing.longitude,
                  color: '#166534',
                  fillColor: '#22c55e',
                  radius: 10,
                  popupHtml: `<strong>${listing.village}, ${listing.district}</strong><br/>${listing.available_quantity_tonnes} T available`,
                },
              ]}
            />
          </div>
        </div>

        {/* Right Bid Form & Recent Bids */}
        <div className="space-y-6 lg:col-span-5">
          <div className="rounded-2xl border border-emerald-900/10 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold text-slate-900">Place a Bid</h2>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-xs font-semibold text-[#166534]">
                <ShieldCheck className="h-3.5 w-3.5" /> No Overselling
              </span>
            </div>

            {!user ? (
              <div className="mt-4 rounded-xl bg-[#F8FAF5] p-4 text-sm text-slate-700">
                <p>Sign in as a Buyer to place a bid on this residue lot.</p>
                <Link
                  to="/login"
                  className="mt-3 inline-flex rounded-lg bg-[#166534] px-4 py-2 text-xs font-semibold text-white"
                >
                  Login as Demo Buyer
                </Link>
              </div>
            ) : user.role !== 'buyer' ? (
              <div className="mt-4 rounded-xl bg-amber-50 p-4 text-sm text-amber-900">
                You are signed in as a <strong>Farmer</strong>. Switch to a Buyer demo account on the Login
                page to place bids.
              </div>
            ) : listing.status !== 'Active' || listing.available_quantity_tonnes <= 0 ? (
              <div className="mt-4 rounded-xl bg-slate-100 p-4 text-sm text-slate-600">
                This listing is currently <strong>{listing.status}</strong> with 0 tonnes available.
              </div>
            ) : (
              <form onSubmit={handlePlaceBid} className="mt-4 space-y-4">
                {bidError && (
                  <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
                    {bidError}
                  </div>
                )}
                {bidSuccess && (
                  <div className="rounded-xl border border-emerald-200 bg-[#DCFCE7] px-3.5 py-2.5 text-xs font-medium text-[#166534]">
                    {bidSuccess}
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Quantity (Tonnes) — Max {listing.available_quantity_tonnes} T
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="0.5"
                    max={listing.available_quantity_tonnes}
                    required
                    value={qty}
                    onChange={(e) => setQty(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-[#166534] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Offer Price per Tonne (₹)
                  </label>
                  <div className="relative mt-1">
                    <IndianRupee className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
                    <input
                      type="number"
                      min="100"
                      required
                      value={offerPrice}
                      onChange={(e) => setOfferPrice(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 py-2.5 pl-9 pr-3.5 text-sm focus:border-[#166534] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Pickup Note / Message
                  </label>
                  <textarea
                    rows={2}
                    placeholder="e.g., Can send 20T hydraulic trucks within 48 hours"
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-[#166534] focus:outline-none"
                  />
                </div>

                <div className="flex items-center justify-between rounded-xl bg-[#F8FAF5] px-4 py-3 text-sm">
                  <span className="text-slate-600">Estimated Bid Value</span>
                  <span className="text-lg font-bold text-[#166534]">{formatInr(estimatedTotal)}</span>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full rounded-xl bg-[#166534] px-4 py-3 text-sm font-semibold text-white hover:bg-emerald-900 disabled:opacity-50"
                >
                  {submitting ? 'Submitting Bid...' : 'Submit Bid'}
                </button>
              </form>
            )}
          </div>

          {/* Bids on this listing */}
          <div className="rounded-2xl border border-emerald-900/10 bg-white p-6 shadow-sm">
            <h3 className="text-base font-bold text-slate-900">Bids on this Listing ({bids.length})</h3>
            {bids.length === 0 ? (
              <p className="mt-2 text-xs text-slate-500">No bids placed yet.</p>
            ) : (
              <div className="mt-3 space-y-3">
                {bids.map((b) => (
                  <div
                    key={b.id}
                    className="rounded-xl border border-slate-100 bg-[#F8FAF5] p-3 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-900">
                        {b.buyer_organization || b.buyer_name}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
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
                    <p className="mt-1 text-slate-700">
                      <strong>{b.quantity_tonnes} T</strong> @ {formatInr(b.offer_price_per_tonne)}/T ={' '}
                      <strong>{formatInr(b.total_amount)}</strong>
                    </p>
                    {b.estimated_transport_cost != null && (
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        Est. Transport ({b.distance_km ?? '?'} km): {formatInr(b.estimated_transport_cost)}
                      </p>
                    )}
                    {b.message && <p className="mt-1 text-slate-500">“{b.message}”</p>}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
