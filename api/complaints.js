import supabase from './db-client.js';
import { cors, requireUser, getProfile, requireRole, notify } from './_auth.js';

export default async function handler(req, res) {
  cors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  try {
    const user = await requireUser(req, res);
    if (!user) return;
    const profile = await getProfile(user.id);

    if (req.method === 'GET') {
      let q = supabase.from('complaints').select('*').order('created_at', { ascending: false });
      if (profile?.role !== 'admin') q = q.eq('user_id', user.id);
      const { data, error } = await q;
      if (error) throw error;
      if (profile?.role === 'admin') {
        const ids = (data || []).map((c) => c.user_id);
        const { data: people } = ids.length ? await supabase.from('profiles').select('*').in('id', ids) : { data: [] };
        const map = Object.fromEntries((people || []).map((p) => [p.id, p]));
        return res.status(200).json((data || []).map((c) => ({ ...c, profile: map[c.user_id] || null })));
      }
      return res.status(200).json(data);
    }

    if (req.method === 'POST') {
      const { delivery_id, subject, message } = req.body || {};
      if (!subject || !message) return res.status(400).json({ error: 'subject and message required' });
      const { data, error } = await supabase.from('complaints').insert({
        user_id: user.id,
        delivery_id: delivery_id || null,
        subject,
        message,
        status: 'open',
      }).select().single();
      if (error) throw error;
      await notify(user.id, 'Complaint received', 'Our support team will get back to you shortly.', 'support');
      return res.status(201).json(data);
    }

    if (req.method === 'PUT') {
      const auth = await requireRole(req, res, ['admin']);
      if (!auth) return;
      const { id, status, admin_response } = req.body || {};
      const { data, error } = await supabase.from('complaints').update({ status, admin_response }).eq('id', id).select().single();
      if (error) throw error;
      await notify(data.user_id, 'Support update', admin_response || `Your complaint is now ${status}.`, 'support');
      return res.status(200).json(data);
    }

    res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('complaints error', err);
    res.status(500).json({ error: err.message });
  }
}
