export type UserRole = 'farmer' | 'buyer';

export interface User {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  state: string;
  district: string;
  phone: string;
  organization: string | null;
}

export type CropType =
  | 'Paddy Straw (Parali)'
  | 'Wheat Straw (Bhusa)'
  | 'Sugarcane Trash'
  | 'Mustard Stalks'
  | 'Cotton Stalks';

export type ResidueForm = 'Baled' | 'Loose' | 'Chopped' | 'Pellets';
export type ListingStatus = 'Active' | 'Sold Out' | 'Paused';

export interface Listing {
  id: number;
  farmer_id: number;
  farmer_name?: string;
  farmer_phone?: string;
  title: string;
  crop_type: CropType;
  residue_form: ResidueForm;
  total_quantity_tonnes: number;
  available_quantity_tonnes: number;
  price_per_tonne: number;
  state: 'Punjab' | 'Haryana' | 'Uttar Pradesh';
  district: string;
  village: string;
  latitude: number;
  longitude: number;
  moisture_percent: number;
  harvest_date: string;
  description: string;
  status: ListingStatus;
  created_at: string;
}

export type BidStatus = 'Pending' | 'Accepted' | 'Rejected';

export interface Bid {
  id: number;
  listing_id: number;
  buyer_id: number;
  buyer_name?: string;
  buyer_organization?: string | null;
  listing_title?: string;
  crop_type?: string;
  state?: string;
  district?: string;
  available_quantity_tonnes?: number;
  quantity_tonnes: number;
  offer_price_per_tonne: number;
  total_amount: number;
  message: string;
  status: BidStatus;
  created_at: string;
}

export const TRANSACTION_STAGES = [
  'Bid Accepted',
  'Pickup Scheduled',
  'Residue Collected',
  'Payment Completed',
  'Transaction Completed',
] as const;

export type TransactionStage = (typeof TRANSACTION_STAGES)[number];

export interface Transaction {
  id: number;
  bid_id: number;
  listing_id: number;
  farmer_id: number;
  buyer_id: number;
  farmer_name?: string;
  buyer_name?: string;
  buyer_organization?: string | null;
  listing_title?: string;
  crop_type?: string;
  state?: string;
  district?: string;
  quantity_tonnes: number;
  price_per_tonne: number;
  total_amount: number;
  stage: TransactionStage;
  pickup_date: string | null;
  vehicle_number: string | null;
  updated_at: string;
  created_at: string;
}

export interface ImpactStats {
  scope: string;
  completedTransactionsCount: number;
  totalTonnesDiverted: number;
  co2ePreventedTonnes: number;
  pm25AvoidedKg: number;
  acresSavedFromBurning: number;
  farmerEarningsInr: number;
  byState: Array<{
    state: string;
    transactionsCount: number;
    tonnesDiverted: number;
    co2ePreventedTonnes: number;
    earningsInr: number;
  }>;
  byCropType: Array<{
    cropType: string;
    transactionsCount: number;
    tonnesDiverted: number;
    earningsInr: number;
  }>;
}

export interface FireHotspot {
  id: string;
  state: 'Punjab' | 'Haryana' | 'Uttar Pradesh';
  district: string;
  latitude: number;
  longitude: number;
  intensity_frp_mw: number;
  confidence: 'High' | 'Medium' | 'Low';
  detected_at: string;
  estimated_acres_affected: number;
  nearby_listing_id: number | null;
  simulated: true;
}

export interface FireHotspotsResponse {
  simulated: true;
  label: string;
  disclaimer: string;
  hotspots: FireHotspot[];
}
