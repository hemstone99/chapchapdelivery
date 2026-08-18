import supabase from './db-client.js';
import { cors, requireUser, getProfile } from './_auth.js';

export default async function handler(req, res) {
  cors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  try {
    const user = await requireUser(req, res);
    if (!user) return;
    const profile = await getProfile(user.id);
    const id = req.query?.delivery_id || req.body?.delivery_id;
    if (!id) return res.status(400).json({ error: 'delivery_id required' });
    const { data: d } = await supabase.from('deliveries').select('*').eq('id', id).maybeSingle();
    if (!d) return res.status(404).json({ error: 'Not found' });
    const can = profile?.role === 'admin' || d.customer_id === user.id || d.partner_id === user.id;
    if (!can) return res.status(403).json({ error: 'Forbidden' });

    if (req.method === 'GET') {
      const { data: points } = await supabase.from('tracking_points').select('*').eq('delivery_id', id).order('created_at', { ascending: true }).limit(200);
      let partner = null;
      let partner_info = null;
      if (d.partner_id) {
        const { data: p } = await supabase.from('profiles').select('*').eq('id', d.partner_id).maybeSingle();
        const { data: pi } = await supabase.from('partner_profiles').select('*').eq('user_id', d.partner_id).maybeSingle();
        partner = p;
        partner_info = pi;
      }
      return res.status(200).json({ delivery: d, points: points || [], partner, partner_info });
    }

    if (req.method === 'POST') {
      if (d.partner_id !== user.id) return res.status(403).json({ error: 'Partners only' });
      const { lat, lng, note } = req.body || {};
      const { data, error } = await supabase.from('tracking_points').insert({
        delivery_id: id,
        lat,
        lng,
        status: d.status,
        note: note || 'gps',
      }).select().single();
      if (error) throw error;
      await supabase.from('partner_profiles').update({ current_lat: lat, current_lng: lng }).eq('user_id', user.id);
      return res.status(201).json(data);
    }

    res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('tracking error', err);
    res.status(500).json({ error: err.message });
  }
}
