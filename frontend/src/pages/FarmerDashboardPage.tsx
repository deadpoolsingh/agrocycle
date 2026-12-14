import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Check, Plus, Trash2, X } from 'lucide-react';
import { StageStepper } from '../components/StageStepper';
import { useAuth } from '../context/AuthContext';
import { api, formatInr } from '../lib/api';
import {
  TRANSACTION_STAGES,
  type Bid,
  type CropType,
  type Listing,
  type ResidueForm,
  type Transaction,
} from '../types';

const STATE_COORDS: Record<'Punjab' | 'Haryana' | 'Uttar Pradesh' | 'Karnataka', { lat: number; lng: number }> = {
  Punjab: { lat: 30.7333, lng: 75.8573 },
  Haryana: { lat: 29.6857, lng: 76.9905 },
  'Uttar Pradesh': { lat: 29.1014, lng: 77.9182 },
  Karnataka: { lat: 12.5218, lng: 76.8951 },
};

export function FarmerDashboardPage() {
  const { user } = useAuth();
  const [listings, setListings] = useState<Listing[]>([]);
  const [bids, setBids] = useState<Bid[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showCreate, setShowCreate] = useState(false);

  // Create listing form state
  const [title, setTitle] = useState('');
  const [cropType, setCropType] = useState<CropType>('Paddy Straw (Parali)');
  const [residueForm, setResidueForm] = useState<ResidueForm>('Baled');
  const [totalQty, setTotalQty] = useState('50');
  const [pricePerTonne, setPricePerTonne] = useState('1800');
  const [state, setState] = useState<'Punjab' | 'Haryana' | 'Uttar Pradesh' | 'Karnataka'>('Punjab');
  const [district, setDistrict] = useState('Ludhiana');
  const [village, setVillage] = useState('');
  const [moisture, setMoisture] = useState('13');
  const [description, setDescription] = useState('');
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  // Stage update metadata
  const [pickupDate, setPickupDate] = useState('2026-12-20');
  const [vehicleNo, setVehicleNo] = useState('PB-10-AC-2026');

  const loadData = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [lRes, bRes, tRes] = await Promise.all([
        api.getListings({ farmer_id: String(user.id) }),
        api.getBids({ farmer_id: String(user.id) }),
        api.getTransactions({ farmer_id: String(user.id) }),
      ]);
      setListings(lRes.listings);
      setBids(bRes.bids);
      setTransactions(tRes.transactions);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load farmer data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user?.role === 'farmer') {
      loadData();
    } else {
      setLoading(false);
    }
  }, [user]);

  if (!user) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <h1 className="text-2xl font-bold text-slate-900">Farmer Dashboard</h1>
        <p className="mt-2 text-slate-600">Please sign in with a Demo Farmer account to manage listings and bids.</p>
        <Link to="/login" className="mt-4 inline-flex rounded-xl bg-[#166534] px-5 py-2.5 text-sm font-semibold text-white">
          Go to Login
        </Link>
      </div>
    );
  }

  if (user.role !== 'farmer') {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <h1 className="text-2xl font-bold text-slate-900">Farmer Access Only</h1>
        <p className="mt-2 text-slate-600">
          You are logged in as a Buyer ({user.name}). Visit the Buyer Dashboard or switch accounts.
        </p>
        <Link to="/buyer" className="mt-4 inline-flex rounded-xl bg-[#166534] px-5 py-2.5 text-sm font-semibold text-white">
          Go to Buyer Dashboard
        </Link>
      </div>
    );
  }

  const handleCreateListing = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const coords = STATE_COORDS[state];
      await api.createListing({
        title,
        crop_type: cropType,
        residue_form: residueForm,
        total_quantity_tonnes: Number(totalQty),
        price_per_tonne: Number(pricePerTonne),
        state,
        district,
        village,
        latitude: coords.lat,
        longitude: coords.lng,
        moisture_percent: Number(moisture),
        description,
        photo_url: photoUrl,
      });
      setShowCreate(false);
      setTitle('');
      setVillage('');
      setDescription('');
      setPhotoUrl(null);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create listing');
    }
  };

  const handleAcceptBid = async (bidId: number) => {
    setError('');
    try {
      await api.acceptBid(bidId);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to accept bid');
    }
  };

  const handleRejectBid = async (bidId: number) => {
    setError('');
    try {
      await api.rejectBid(bidId);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reject bid');
    }
  };

  const handleDeleteListing = async (listingId: number) => {
    if (!window.confirm('Delete this listing?')) return;
    setError('');
    try {
      await api.deleteListing(listingId);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete listing');
    }
  };

  const handleAdvanceStage = async (tx: Transaction) => {
    const idx = TRANSACTION_STAGES.indexOf(tx.stage);
    if (idx < 0 || idx >= TRANSACTION_STAGES.length - 1) return;
    const nextStage = TRANSACTION_STAGES[idx + 1];
    setError('');
    try {
      await api.advanceTransactionStage(tx.id, {
        stage: nextStage,
        pickup_date: nextStage === 'Pickup Scheduled' ? pickupDate : undefined,
        vehicle_number: nextStage === 'Pickup Scheduled' ? vehicleNo : undefined,
      });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to advance stage');
    }
  };

  const pendingBids = bids.filter((b) => b.status === 'Pending');

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-[#166534]">Farmer Hub</span>
          <h1 className="text-3xl font-bold text-slate-900">Welcome, {user.name}</h1>
          <p className="text-sm text-slate-600">
            {user.organization ? `${user.organization} • ` : ''}
            {user.district}, {user.state}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowCreate((prev) => !prev)}
          className="inline-flex items-center gap-2 rounded-xl bg-[#166534] px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-900"
        >
          <Plus className="h-4 w-4 text-[#EAB308]" />
          {showCreate ? 'Close Form' : 'New Residue Listing'}
        </button>
      </div>

      {error && (
        <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {showCreate && (
        <form
          onSubmit={handleCreateListing}
          className="mt-6 grid gap-4 rounded-2xl border border-emerald-900/15 bg-white p-6 shadow-sm md:grid-cols-3"
        >
          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-slate-700">Listing Title</label>
            <input
              required
              placeholder="e.g., Baled Parali Stock — Khanna Road"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">Crop Residue Type</label>
            <select
              value={cropType}
              onChange={(e) => setCropType(e.target.value as CropType)}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            >
              <option>Paddy Straw (Parali)</option>
              <option>Wheat Straw (Bhusa)</option>
              <option>Sugarcane Trash</option>
              <option>Mustard Stalks</option>
              <option>Cotton Stalks</option>
              <option>Maize Stover</option>
              <option>Ragi / Millet Straw</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">Form</label>
            <select
              value={residueForm}
              onChange={(e) => setResidueForm(e.target.value as ResidueForm)}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            >
              <option>Baled</option>
              <option>Loose</option>
              <option>Chopped</option>
              <option>Pellets</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">Quantity (Tonnes)</label>
            <input
              type="number"
              min="1"
              required
              value={totalQty}
              onChange={(e) => setTotalQty(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">Price per Tonne (₹)</label>
            <input
              type="number"
              min="100"
              required
              value={pricePerTonne}
              onChange={(e) => setPricePerTonne(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">State</label>
            <select
              value={state}
              onChange={(e) => setState(e.target.value as 'Punjab' | 'Haryana' | 'Uttar Pradesh' | 'Karnataka')}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            >
              <option>Punjab</option>
              <option>Haryana</option>
              <option>Uttar Pradesh</option>
              <option>Karnataka</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">District</label>
            <input
              required
              value={district}
              onChange={(e) => setDistrict(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">Village</label>
            <input
              required
              placeholder="e.g., Khanna"
              value={village}
              onChange={(e) => setVillage(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">Moisture %</label>
            <input
              type="number"
              step="0.5"
              value={moisture}
              onChange={(e) => setMoisture(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-slate-700">Description</label>
            <input
              placeholder="Storage, baling method, road access..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>

          <div className="md:col-span-3">
            <label className="block text-xs font-semibold text-slate-700">Listing Photo (optional, JPG/PNG/WebP)</label>
            <div className="mt-1 flex flex-wrap items-center gap-3">
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  setUploadingPhoto(true);
                  setError('');
                  try {
                    const res = await api.uploadListingPhoto(file);
                    setPhotoUrl(res.photo_url);
                  } catch (err) {
                    setError(err instanceof Error ? err.message : 'Photo upload failed');
                  } finally {
                    setUploadingPhoto(false);
                  }
                }}
                className="text-xs text-slate-600"
              />
              {uploadingPhoto && <span className="text-xs text-slate-500">Uploading...</span>}
              {photoUrl && <span className="text-xs font-semibold text-[#166534]">Photo uploaded</span>}
            </div>
          </div>

          <div className="md:col-span-3">
            <button
              type="submit"
              className="rounded-xl bg-[#166534] px-6 py-2.5 text-sm font-semibold text-white hover:bg-emerald-900"
            >
              Publish Listing
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <p className="mt-8 text-sm text-slate-500">Loading your dashboard...</p>
      ) : (
        <div className="mt-8 space-y-10">
          {/* Incoming Pending Bids */}
          <section>
            <h2 className="text-xl font-bold text-slate-900">
              Incoming Pending Bids ({pendingBids.length})
            </h2>
            {pendingBids.length === 0 ? (
              <p className="mt-2 text-sm text-slate-500">No pending bids right now.</p>
            ) : (
              <div className="mt-4 grid gap-4 md:grid-cols-2">
                {pendingBids.map((b) => (
                  <div
                    key={b.id}
                    className="flex flex-col justify-between rounded-2xl border border-amber-200 bg-white p-5 shadow-sm"
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-[#166534]">{b.listing_title}</span>
                        <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                          Pending
                        </span>
                      </div>
                      <p className="mt-2 text-sm font-bold text-slate-900">
                        {b.buyer_organization || b.buyer_name}
                      </p>
                      <p className="mt-1 text-sm text-slate-700">
                        Requested <strong>{b.quantity_tonnes} T</strong> @ {formatInr(b.offer_price_per_tonne)}/T ={' '}
                        <strong className="text-[#166534]">{formatInr(b.total_amount)}</strong>
                      </p>
                      {b.estimated_transport_cost != null && (
                        <p className="mt-0.5 text-xs text-slate-500">
                          Est. Transport ({b.distance_km ?? '?'} km): {formatInr(b.estimated_transport_cost)}
                        </p>
                      )}
                      {b.message && <p className="mt-1.5 text-xs text-slate-500">“{b.message}”</p>}
                    </div>

                    <div className="mt-4 flex gap-2 border-t border-slate-100 pt-3">
                      <button
                        type="button"
                        onClick={() => handleAcceptBid(b.id)}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#166534] px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-900"
                      >
                        <Check className="h-4 w-4" />
                        Accept Bid
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRejectBid(b.id)}
                        className="inline-flex items-center justify-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-red-50 hover:text-red-700"
                      >
                        <X className="h-4 w-4" />
                        Reject
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Transactions */}
          <section>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-xl font-bold text-slate-900">
                Transactions &amp; Fulfillment Stages ({transactions.length})
              </h2>
              <div className="flex items-center gap-2 text-xs">
                <input
                  type="date"
                  value={pickupDate}
                  onChange={(e) => setPickupDate(e.target.value)}
                  className="rounded-lg border border-slate-200 px-2 py-1"
                  title="Pickup Date for scheduling"
                />
                <input
                  type="text"
                  value={vehicleNo}
                  onChange={(e) => setVehicleNo(e.target.value)}
                  placeholder="Vehicle #"
                  className="w-32 rounded-lg border border-slate-200 px-2 py-1"
                />
              </div>
            </div>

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
                          <h3 className="font-bold text-slate-900">{tx.listing_title}</h3>
                          <p className="text-xs text-slate-600">
                            Buyer: <strong>{tx.buyer_organization || tx.buyer_name}</strong> •{' '}
                            {tx.quantity_tonnes} T • <strong>{formatInr(tx.total_amount)}</strong>
                            {tx.vehicle_number ? ` • Truck: ${tx.vehicle_number}` : ''}
                          </p>
                        </div>

                        {nextStage ? (
                          <button
                            type="button"
                            onClick={() => handleAdvanceStage(tx)}
                            className="rounded-xl bg-[#EAB308] px-4 py-2 text-xs font-bold text-slate-950 hover:bg-yellow-400"
                          >
                            Mark “{nextStage}”
                          </button>
                        ) : (
                          <span className="rounded-full bg-[#DCFCE7] px-3 py-1 text-xs font-bold text-[#166534]">
                            Completed &amp; Counted in Impact
                          </span>
                        )}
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

          {/* My Listings */}
          <section>
            <h2 className="text-xl font-bold text-slate-900">My Listings ({listings.length})</h2>
            <div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {listings.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col justify-between rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-sm"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-xs font-semibold text-[#166534]">
                        {item.status}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDeleteListing(item.id)}
                        className="rounded-lg p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                        title="Delete listing"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <Link to={`/listings/${item.id}`} className="mt-2 block font-bold text-slate-900 hover:text-[#166534]">
                      {item.title}
                    </Link>
                    <p className="mt-1 text-xs text-slate-500">
                      {item.village}, {item.district}, {item.state}
                    </p>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
                    <span>
                      Avail: <strong>{item.available_quantity_tonnes} / {item.total_quantity_tonnes} T</strong>
                    </span>
                    <span className="font-bold text-[#166534]">{formatInr(item.price_per_tonne)}/T</span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
