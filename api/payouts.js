import supabase from './db-client.js';
import { cors, requireRole } from './_auth.js';

export default async function handler(req, res) {
  cors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  try {
    const auth = await requireRole(req, res, ['admin']);
    if (!auth) return;
    const { data, error } = await supabase.from('payouts').select('*').order('created_at', { ascending: false });
    if (error) throw error;
    const ids = (data || []).map((p) => p.user_id);
    const { data: people } = ids.length ? await supabase.from('profiles').select('*').in('id', ids) : { data: [] };
    const map = Object.fromEntries((people || []).map((p) => [p.id, p]));
    return res.status(200).json((data || []).map((p) => ({ ...p, profile: map[p.user_id] || null })));
  } catch (err) {
    console.error('payouts error', err);
    res.status(500).json({ error: err.message });
  }
}
