import supabase from './db-client.js';
import { cors, requireUser } from './_auth.js';

export default async function handler(req, res) {
  cors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  try {
    const user = await requireUser(req, res);
    if (!user) return;

    if (req.method === 'GET') {
      const { data, error } = await supabase
        .from('saved_addresses')
        .select('*')
        .eq('user_id', user.id)
        .order('id', { ascending: false });
      if (error) throw error;
      return res.status(200).json(data);
    }

    if (req.method === 'POST') {
      const { label, address, lat, lng, notes } = req.body || {};
      if (!label || !address || lat == null || lng == null) {
        return res.status(400).json({ error: 'label, address, lat and lng are required' });
      }
      const { data, error } = await supabase
        .from('saved_addresses')
        .insert({ user_id: user.id, label, address, lat, lng, notes: notes || null })
        .select()
        .single();
      if (error) throw error;
      return res.status(201).json(data);
    }

    if (req.method === 'PUT') {
      const { id, label, address, lat, lng, notes } = req.body || {};
      const { data, error } = await supabase
        .from('saved_addresses')
        .update({ label, address, lat, lng, notes })
        .eq('id', id)
        .eq('user_id', user.id)
        .select()
        .single();
      if (error) throw error;
      return res.status(200).json(data);
    }

    if (req.method === 'DELETE') {
      const { id } = req.body || {};
      const { error } = await supabase.from('saved_addresses').delete().eq('id', id).eq('user_id', user.id);
      if (error) throw error;
      return res.status(200).json({ ok: true });
    }

    res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('addresses error', err);
    res.status(500).json({ error: err.message });
  }
}
