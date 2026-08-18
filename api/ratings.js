import supabase from './db-client.js';
import { cors, requireUser } from './_auth.js';

export default async function handler(req, res) {
  cors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  try {
    const user = await requireUser(req, res);
    if (!user) return;

    if (req.method === 'GET') {
      const { delivery_id } = req.query || {};
      let q = supabase.from('ratings').select('*').order('created_at', { ascending: false });
      if (delivery_id) q = q.eq('delivery_id', delivery_id);
      else q = q.or(`from_user_id.eq.${user.id},to_user_id.eq.${user.id}`);
      const { data, error } = await q;
      if (error) throw error;
      return res.status(200).json(data);
    }

    if (req.method === 'POST') {
      const { delivery_id, stars, comment } = req.body || {};
      if (!delivery_id || !stars) return res.status(400).json({ error: 'delivery_id and stars required' });
      const { data: d } = await supabase.from('deliveries').select('*').eq('id', delivery_id).maybeSingle();
      if (!d || d.status !== 'completed') return res.status(400).json({ error: 'Can only rate completed deliveries' });
      const to = d.customer_id === user.id ? d.partner_id : d.partner_id === user.id ? d.customer_id : null;
      if (!to) return res.status(403).json({ error: 'Not part of this delivery' });
      const { data: existing } = await supabase.from('ratings').select('*').eq('delivery_id', delivery_id).eq('from_user_id', user.id).maybeSingle();
      if (existing) return res.status(400).json({ error: 'Already rated' });
      const { data, error } = await supabase.from('ratings').insert({
        delivery_id,
        from_user_id: user.id,
        to_user_id: to,
        stars: Math.min(5, Math.max(1, Number(stars))),
        comment: comment || null,
      }).select().single();
      if (error) throw error;
      const { data: all } = await supabase.from('ratings').select('stars').eq('to_user_id', to);
      const avg = (all || []).reduce((s, r) => s + Number(r.stars), 0) / Math.max(1, (all || []).length);
      await supabase.from('partner_profiles').update({ rating_avg: Number(avg.toFixed(2)), rating_count: (all || []).length }).eq('user_id', to);
      return res.status(201).json(data);
    }

    res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('ratings error', err);
    res.status(500).json({ error: err.message });
  }
}
