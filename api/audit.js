import supabase from './db-client.js';
import { cors, requireRole } from './_auth.js';

export default async function handler(req, res) {
  cors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  try {
    const auth = await requireRole(req, res, ['admin']);
    if (!auth) return;
    const { data, error } = await supabase.from('audit_logs').select('*').order('created_at', { ascending: false }).limit(200);
    if (error) throw error;
    return res.status(200).json(data || []);
  } catch (err) {
    console.error('audit error', err);
    res.status(500).json({ error: err.message });
  }
}
