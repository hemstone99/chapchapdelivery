import supabase from './db-client.js';
import { cors, requireRole } from './_auth.js';

export default async function handler(req, res) {
  cors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  try {
    const auth = await requireRole(req, res, ['admin']);
    if (!auth) return;
    if (req.method === 'GET') {
      const role = req.query?.role;
      let q = supabase.from('profiles').select('*').order('created_at', { ascending: false });
      if (role) q = q.eq('role', role);
      const { data, error } = await q;
      if (error) throw error;
      return res.status(200).json(data);
    }
    if (req.method === 'PUT') {
      const { id, status, role } = req.body || {};
      const patch = {};
      if (status) patch.status = status;
      if (role) patch.role = role;
      const { data, error } = await supabase.from('profiles').update(patch).eq('id', id).select().single();
      if (error) throw error;
      return res.status(200).json(data);
    }
    res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('users error', err);
    res.status(500).json({ error: err.message });
  }
}
