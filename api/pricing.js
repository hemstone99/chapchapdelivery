import supabase from './db-client.js';
import { cors, requireRole } from './_auth.js';

export default async function handler(req, res) {
  cors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  try {
    if (req.method === 'GET') {
      const [rules, zones, peaks, discounts] = await Promise.all([
        supabase.from('pricing_rules').select('*').order('id'),
        supabase.from('zones').select('*').order('id'),
        supabase.from('peak_windows').select('*').order('id'),
        supabase.from('discounts').select('*').order('id'),
      ]);
      if (rules.error) throw rules.error;
      return res.status(200).json({
        rules: rules.data,
        zones: zones.data,
        peaks: peaks.data,
        discounts: discounts.data,
      });
    }

    const auth = await requireRole(req, res, ['admin']);
    if (!auth) return;

    if (req.method === 'POST') {
      const { table, row } = req.body || {};
      const allowed = ['pricing_rules', 'zones', 'peak_windows', 'discounts'];
      if (!allowed.includes(table)) return res.status(400).json({ error: 'Invalid table' });
      const { data, error } = await supabase.from(table).insert(row).select().single();
      if (error) throw error;
      return res.status(201).json(data);
    }

    if (req.method === 'PUT') {
      const { table, id, row } = req.body || {};
      const allowed = ['pricing_rules', 'zones', 'peak_windows', 'discounts'];
      if (!allowed.includes(table)) return res.status(400).json({ error: 'Invalid table' });
      const { data, error } = await supabase.from(table).update(row).eq('id', id).select().single();
      if (error) throw error;
      return res.status(200).json(data);
    }

    if (req.method === 'DELETE') {
      const { table, id } = req.body || {};
      const allowed = ['zones', 'peak_windows', 'discounts'];
      if (!allowed.includes(table)) return res.status(400).json({ error: 'Invalid table' });
      const { error } = await supabase.from(table).delete().eq('id', id);
      if (error) throw error;
      return res.status(200).json({ ok: true });
    }

    res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('pricing error', err);
    res.status(500).json({ error: err.message });
  }
}
