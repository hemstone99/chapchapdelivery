export type Role = 'customer' | 'partner' | 'admin';
export type VehicleType = 'boda' | 'tuktuk' | 'pickup';
export type DeliveryStatus =
  | 'requested'
  | 'searching'
  | 'accepted'
  | 'arriving_pickup'
  | 'picked_up'
  | 'in_transit'
  | 'arrived'
  | 'delivered'
  | 'completed'
  | 'cancelled';
export type VerifyStatus = 'pending' | 'approved' | 'rejected' | 'suspended' | 'correction';

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  phone: string;
  role: Role;
  avatar_url: string | null;
  national_id: string | null;
  status: string;
  created_at: string;
}

export interface PartnerProfile {
  id: number;
  user_id: string;
  vehicle_type: VehicleType;
  vehicle_reg: string;
  licence_number: string;
  verification_status: VerifyStatus;
  verification_notes: string | null;
  is_online: boolean;
  current_lat: number | null;
  current_lng: number | null;
  rating_avg: number;
  rating_count: number;
  total_deliveries: number;
  created_at: string;
  profile?: Profile;
}

export interface LiveRider {
  user_id: string;
  full_name: string;
  phone: string;
  avatar_url: string | null;
  vehicle_type: VehicleType;
  vehicle_reg: string;
  rating_avg: number;
  rating_count: number;
  total_deliveries: number;
  lat: number;
  lng: number;
  distance_km: number | null;
  eta_mins: number | null;
  verified: boolean;
}

export interface SavedAddress {
  id: number;
  user_id: string;
  label: string;
  address: string;
  lat: number;
  lng: number;
  notes: string | null;
  created_at: string;
}

export interface PricingRule {
  id: number;
  name: string;
  vehicle_type: VehicleType;
  base_fare: number;
  price_per_km: number;
  weight_per_kg: number;
  weight_free_kg: number;
  min_fare: number;
  waiting_per_min: number;
  peak_multiplier: number;
  cancellation_fee: number;
  commission_pct: number;
  is_active: boolean;
}

export interface Zone {
  id: number;
  name: string;
  center_lat: number;
  center_lng: number;
  radius_km: number;
  surcharge: number;
  is_active: boolean;
}

export interface PeakWindow {
  id: number;
  name: string;
  start_hour: number;
  end_hour: number;
  days: string;
  multiplier: number;
  is_active: boolean;
}

export interface Discount {
  id: number;
  code: string;
  description: string;
  percent: number;
  max_amount: number;
  is_active: boolean;
  expires_at: string | null;
}

export interface Delivery {
  id: number;
  customer_id: string;
  partner_id: string | null;
  pickup_address: string;
  pickup_lat: number;
  pickup_lng: number;
  dest_address: string;
  dest_lat: number;
  dest_lng: number;
  goods_desc: string;
  quantity: number;
  weight_kg: number;
  size: string;
  contact_pickup: string;
  contact_dest: string;
  special_instructions: string | null;
  vehicle_type: VehicleType;
  distance_km: number;
  eta_mins: number;
  fare: number;
  commission: number;
  partner_earning: number;
  status: DeliveryStatus;
  payment_status: string;
  payment_method: string | null;
  discount_code: string | null;
  waiting_mins: number;
  cancel_reason: string | null;
  created_at: string;
  updated_at: string;
  customer?: Profile;
  partner?: Profile;
  partner_info?: PartnerProfile;
}

export interface Payment {
  id: number;
  delivery_id: number;
  user_id: string;
  amount: number;
  method: string;
  mpesa_ref: string | null;
  checkout_request_id: string | null;
  status: string;
  phone: string;
  created_at: string;
}

export interface Wallet {
  id: number;
  user_id: string;
  balance: number;
  pending: number;
  lifetime_earned: number;
  updated_at: string;
}

export interface Payout {
  id: number;
  user_id: string;
  amount: number;
  phone: string;
  status: string;
  admin_notes: string | null;
  created_at: string;
  profile?: Profile;
}

export interface Rating {
  id: number;
  delivery_id: number;
  from_user_id: string;
  to_user_id: string;
  stars: number;
  comment: string | null;
  created_at: string;
}

export interface Complaint {
  id: number;
  user_id: string;
  delivery_id: number | null;
  subject: string;
  message: string;
  status: string;
  admin_response: string | null;
  created_at: string;
  profile?: Profile;
}

export interface AppNotification {
  id: number;
  user_id: string;
  title: string;
  body: string;
  type: string;
  is_read: boolean;
  created_at: string;
}

export interface DocumentRow {
  id: number;
  user_id: string;
  doc_type: string;
  file_url: string;
  status: string;
  notes: string | null;
  created_at: string;
}

export interface TrackPoint {
  id: number;
  delivery_id: number;
  lat: number;
  lng: number;
  status: string | null;
  note: string | null;
  created_at: string;
}

export interface Quote {
  distance_km: number;
  eta_mins: number;
  base_fare: number;
  distance_charge: number;
  weight_charge: number;
  waiting_charge: number;
  zone_surcharge: number;
  peak_multiplier: number;
  discount_amount: number;
  subtotal: number;
  fare: number;
  commission: number;
  partner_earning: number;
  min_fare: number;
  is_peak: boolean;
  vehicle_type: VehicleType;
  breakdown: { label: string; amount: number }[];
}
