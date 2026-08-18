import supabase from './db-client.js';
import { cors, requireUser } from './_auth.js';

function haversine(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export default async function handler(req, res) {
  cors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });

  try {
    const user = await requireUser(req, res);
    if (!user) return;

    const { lat, lng, vehicle_type } = req.query || {};
    let q = supabase
      .from('partner_profiles')
      .select('*')
      .eq('is_online', true)
      .eq('verification_status', 'approved')
      .not('current_lat', 'is', null)
      .not('current_lng', 'is', null);
    if (vehicle_type) q = q.eq('vehicle_type', vehicle_type);
    const { data, error } = await q;
    if (error) throw error;

    const ids = (data || []).map((p) => p.user_id);
    const { data: people } = ids.length
      ? await supabase.from('profiles').select('id, full_name, phone, avatar_url')
          .in('id', ids)
      : { data: [] };
    const map = Object.fromEntries((people || []).map((p) => [p.id, p]));
    const originLat = lat != null ? Number(lat) : null;
    const originLng = lng != null ? Number(lng) : null;

    const riders = (data || [])
      .map((p) => {
        const prof = map[p.user_id] || {};
        const rlat = Number(p.current_lat);
        const rlng = Number(p.current_lng);
        const distance_km =
          originLat != null && originLng != null && !Number.isNaN(originLat)
            ? Number(haversine(originLat, originLng, rlat, rlng).toFixed(2))
            : null;
        return {
          user_id: p.user_id,
          full_name: prof.full_name || 'Verified rider',
          phone: prof.phone || '',
          avatar_url: prof.avatar_url || null,
          vehicle_type: p.vehicle_type,
          vehicle_reg: p.vehicle_reg,
          rating_avg: Number(p.rating_avg || 0),
          rating_count: Number(p.rating_count || 0),
          total_deliveries: Number(p.total_deliveries || 0),
          lat: rlat,
          lng: rlng,
          distance_km,
          eta_mins: distance_km != null ? Math.max(2, Math.round((distance_km / 22) * 60) + 2) : null,
          verified: true,
        };
      })
      .sort((a, b) => {
        if (a.distance_km == null) return 0;
        return a.distance_km - (b.distance_km || 0);
      });

    return res.status(200).json(riders);
  } catch (err) {
    console.error('riders error', err);
    res.status(500).json({ error: err.message });
  }
}
