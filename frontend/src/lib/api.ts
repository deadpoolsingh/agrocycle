import type {
  Bid,
  FireHotspotsResponse,
  ImpactStats,
  Listing,
  Transaction,
  TransactionStage,
  User,
} from '../types';

export const API_URL = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/+$/, '') || 'http://localhost:4000';

const TOKEN_KEY = 'agrocycle_token';

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
  }
  return data as T;
}

export function formatInr(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export const api = {
  getDemoUsers: () => request<{ users: User[] }>('/api/auth/demo-users'),

  login: (payload: { email?: string; password?: string; userId?: number }) =>
    request<{ token: string; user: User }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  register: (payload: {
    name: string;
    email: string;
    password: string;
    role: 'farmer' | 'buyer';
    state: 'Punjab' | 'Haryana' | 'Uttar Pradesh' | 'Karnataka';
    district: string;
    phone: string;
    organization?: string;
  }) =>
    request<{ token: string; user: User }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  me: () => request<{ user: User }>('/api/auth/me'),

  getListings: (params?: Record<string, string>) => {
    const qs = params ? new URLSearchParams(params).toString() : '';
    return request<{ listings: Listing[] }>(`/api/listings${qs ? `?${qs}` : ''}`);
  },

  getListing: (id: number) => request<{ listing: Listing; bids: Bid[] }>(`/api/listings/${id}`),

  createListing: (payload: Record<string, unknown>) =>
    request<{ listing: Listing }>('/api/listings', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateListing: (id: number, payload: Record<string, unknown>) =>
    request<{ listing: Listing }>(`/api/listings/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  deleteListing: (id: number) =>
    request<{ ok: boolean; deletedId: number }>(`/api/listings/${id}`, {
      method: 'DELETE',
    }),

  getBids: (params?: Record<string, string>) => {
    const qs = params ? new URLSearchParams(params).toString() : '';
    return request<{ bids: Bid[] }>(`/api/bids${qs ? `?${qs}` : ''}`);
  },

  placeBid: (payload: {
    listing_id: number;
    quantity_tonnes: number;
    offer_price_per_tonne: number;
    message?: string;
  }) =>
    request<{ bid: Bid }>('/api/bids', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  acceptBid: (bidId: number) =>
    request<{ ok: boolean; transaction: Transaction; remaining_quantity_tonnes: number }>(
      `/api/bids/${bidId}/accept`,
      { method: 'PATCH' }
    ),

  rejectBid: (bidId: number) =>
    request<{ ok: boolean; bidId: number; status: string }>(`/api/bids/${bidId}/reject`, {
      method: 'PATCH',
    }),

  getTransactions: (params?: Record<string, string>) => {
    const qs = params ? new URLSearchParams(params).toString() : '';
    return request<{ transactions: Transaction[]; stages: TransactionStage[] }>(
      `/api/transactions${qs ? `?${qs}` : ''}`
    );
  },

  advanceTransactionStage: (
    txId: number,
    payload: { stage: TransactionStage; pickup_date?: string; vehicle_number?: string }
  ) =>
    request<{ transaction: Transaction }>(`/api/transactions/${txId}/stage`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  getImpactStats: () => request<ImpactStats>('/api/impact'),

  getFireHotspots: (state?: string) => {
    const qs = state && state !== 'All' ? `?state=${encodeURIComponent(state)}` : '';
    return request<FireHotspotsResponse>(`/api/fire-hotspots${qs}`);
  },

  uploadListingPhoto: async (file: File) => {
    const token = getStoredToken();
    const formData = new FormData();
    formData.append('photo', file);
    const res = await fetch(`${API_URL}/api/listings/upload-photo`, {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: formData,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error((data as { error?: string }).error || `Upload failed (${res.status})`);
    }
    return data as { photo_url: string };
  },

  createPaymentOrder: (transaction_id: number) =>
    request<{
      mode: 'razorpay_test' | 'razorpay_test_simulated';
      keyId: string | null;
      orderId: string;
      amount: number;
      currency: string;
      transactionId: number;
    }>('/api/payments/create-order', {
      method: 'POST',
      body: JSON.stringify({ transaction_id }),
    }),

  verifyPayment: (payload: {
    transaction_id: number;
    razorpay_order_id: string;
    razorpay_payment_id: string;
    razorpay_signature?: string;
  }) =>
    request<{ ok: boolean; transaction: Transaction; provider: string }>('/api/payments/verify', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  resetDemoData: () =>
    request<{ ok: boolean; message: string }>('/api/reset-demo-data', {
      method: 'POST',
    }),
};
