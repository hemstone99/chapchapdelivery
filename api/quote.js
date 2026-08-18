import supabase from './db-client.js';
import { cors } from './_auth.js';

function haversine(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export async function computeQuote({
  pickup_lat,
  pickup_lng,
  dest_lat,
  dest_lng,
  vehicle_type,
  weight_kg = 1,
  waiting_mins = 0,
  discount_code,
  distance_km: givenDistance,
}) {
  const { data: rule } = await supabase
    .from('pricing_rules')
    .select('*')
    .eq('vehicle_type', vehicle_type)
    .eq('is_active', true)
    .maybeSingle();

  const fallback = {
    boda: { base_fare: 80, price_per_km: 25, weight_per_kg: 15, weight_free_kg: 5, min_fare: 100, waiting_per_min: 5, peak_multiplier: 1.3, commission_pct: 15 },
    tuktuk: { base_fare: 150, price_per_km: 35, weight_per_kg: 10, weight_free_kg: 15, min_fare: 180, waiting_per_min: 8, peak_multiplier: 1.3, commission_pct: 15 },
    pickup: { base_fare: 300, price_per_km: 55, weight_per_kg: 8, weight_free_kg: 50, min_fare: 400, waiting_per_min: 12, peak_multiplier: 1.25, commission_pct: 15 },
  };
  const r = rule || fallback[vehicle_type] || fallback.boda;

  let distance_km = Number(givenDistance);
  if (!distance_km || Number.isNaN(distance_km)) {
    distance_km = haversine(Number(pickup_lat), Number(pickup_lng), Number(dest_lat), Number(dest_lng)) * 1.25;
  }
  distance_km = Number(distance_km.toFixed(2));
  const eta_mins = Math.max(6, Math.round((distance_km / 22) * 60) + 4);

  const base_fare = Number(r.base_fare);
  const distance_charge = Number(r.price_per_km) * distance_km;
  const extraKg = Math.max(0, Number(weight_kg || 0) - Number(r.weight_free_kg || 0));
  const weight_charge = extraKg * Number(r.weight_per_kg || 0);
  const waiting_charge = Math.max(0, Number(waiting_mins || 0)) * Number(r.waiting_per_min || 0);

  const { data: zones } = await supabase.from('zones').select('*').eq('is_active', true);
  let zone_surcharge = 0;
  for (const z of zones || []) {
    const d1 = haversine(Number(pickup_lat), Number(pickup_lng), Number(z.center_lat), Number(z.center_lng));
    const d2 = haversine(Number(dest_lat), Number(dest_lng), Number(z.center_lat), Number(z.center_lng));
    if (d1 <= Number(z.radius_km) || d2 <= Number(z.radius_km)) {
      zone_surcharge = Math.max(zone_surcharge, Number(z.surcharge || 0));
    }
  }

  const now = new Date();
  const hour = now.getHours();
  const day = now.getDay();
  const { data: peaks } = await supabase.from('peak_windows').select('*').eq('is_active', true);
  let peak_multiplier = 1;
  let is_peak = false;
  for (const p of peaks || []) {
    const days = String(p.days || '0,1,2,3,4,5,6').split(',').map((x) => Number(x.trim()));
    const inDay = days.includes(day);
    const inHour =
      Number(p.start_hour) <= Number(p.end_hour)
        ? hour >= Number(p.start_hour) && hour < Number(p.end_hour)
        : hour >= Number(p.start_hour) || hour < Number(p.end_hour);
    if (inDay && inHour) {
      peak_multiplier = Math.max(peak_multiplier, Number(p.multiplier || r.peak_multiplier || 1.3));
      is_peak = true;
    }
  }

  let subtotal = base_fare + distance_charge + weight_charge + waiting_charge + zone_surcharge;
  subtotal *= peak_multiplier;

  let discount_amount = 0;
  if (discount_code) {
    const { data: disc } = await supabase
      .from('discounts')
      .select('*')
      .ilike('code', String(discount_code).trim())
      .eq('is_active', true)
      .maybeSingle();
    if (disc) {
      const expired = disc.expires_at && new Date(disc.expires_at) < now;
      if (!expired) {
        discount_amount = Math.min(subtotal * (Number(disc.percent) / 100), Number(disc.max_amount || subtotal));
      }
    }
  }

  let fare = Math.max(subtotal - discount_amount, Number(r.min_fare || 0));
  fare = Math.round(fare);
  const commission_pct = Number(r.commission_pct || 15);
  const commission = Math.round(fare * (commission_pct / 100));
  const partner_earning = fare - commission;

  const breakdown = [
    { label: 'Base fare', amount: Math.round(base_fare) },
    { label: `Distance (${distance_km} km)`, amount: Math.round(distance_charge) },
  ];
  if (weight_charge) breakdown.push({ label: 'Weight charge', amount: Math.round(weight_charge) });
  if (waiting_charge) breakdown.push({ label: 'Waiting time', amount: Math.round(waiting_charge) });
  if (zone_surcharge) breakdown.push({ label: 'Zone surcharge', amount: Math.round(zone_surcharge) });
  if (is_peak) breakdown.push({ label: `Peak ×${peak_multiplier}`, amount: Math.round(subtotal / peak_multiplier * (peak_multiplier - 1)) });
  if (discount_amount) breakdown.push({ label: 'Discount', amount: -Math.round(discount_amount) });

  return {
    distance_km,
    eta_mins,
    base_fare: Math.round(base_fare),
    distance_charge: Math.round(distance_charge),
    weight_charge: Math.round(weight_charge),
    waiting_charge: Math.round(waiting_charge),
    zone_surcharge: Math.round(zone_surcharge),
    peak_multiplier,
    discount_amount: Math.round(discount_amount),
    subtotal: Math.round(subtotal),
    fare,
    commission,
    partner_earning,
    min_fare: Number(r.min_fare),
    is_peak,
    vehicle_type,
    breakdown,
  };
}

export default async function handler(req, res) {
  cors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  try {
    const quote = await computeQuote(req.body || {});
    return res.status(200).json(quote);
  } catch (err) {
    console.error('quote error', err);
    res.status(500).json({ error: err.message });
  }
}
