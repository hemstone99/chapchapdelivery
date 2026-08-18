import supabase from './supabase';

export async function authHeaders(): Promise<Record<string, string>> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

export async function api<T = unknown>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = { ...(await authHeaders()), ...(options.headers as Record<string, string> | undefined) };
  const res = await fetch(path, { ...options, headers });
  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { error: text || 'Invalid response' };
  }
  if (!res.ok) {
    const err = data as { error?: string };
    throw new Error(err?.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export function kes(n: number | string | null | undefined) {
  const v = Number(n || 0);
  return `KES ${v.toLocaleString('en-KE', { maximumFractionDigits: 0 })}`;
}

export function formatWhen(iso: string) {
  const d = new Date(iso);
  return d.toLocaleString('en-KE', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const VEHICLES = [
  {
    id: 'boda' as const,
    name: 'Boda Boda',
    blurb: 'Fast motorbike · light parcels',
    icon: '🏍️',
    maxKg: 20,
  },
  {
    id: 'tuktuk' as const,
    name: 'Tuk-Tuk',
    blurb: 'Three-wheeler · mid-size goods',
    icon: '🛺',
    maxKg: 80,
  },
  {
    id: 'pickup' as const,
    name: 'Pickup',
    blurb: 'Van / pickup · bulky loads',
    icon: '🚚',
    maxKg: 800,
  },
];

export const STATUS_LABEL: Record<string, string> = {
  requested: 'Searching',
  searching: 'Searching',
  accepted: 'Accepted',
  arriving_pickup: 'Arriving at pickup',
  picked_up: 'Goods collected',
  in_transit: 'In transit',
  arrived: 'Arriving at destination',
  delivered: 'Delivered',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

export const STATUS_FLOW = [
  'requested',
  'accepted',
  'arriving_pickup',
  'picked_up',
  'in_transit',
  'arrived',
  'delivered',
  'completed',
];
