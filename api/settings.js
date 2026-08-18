import supabase from './db-client.js';
import { cors, requireRole } from './_auth.js';
import { invalidateSettings } from './mpesa.js';

const ALLOWED = ['mpesa_shortcode', 'mpesa_passkey', 'mpesa_env'];

export default async function handler(req, res) {
  cors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  try {
    const auth = await requireRole(req, res, ['admin']);
    if (!auth) return;

    if (req.method === 'GET') {
      const { data, error } = await supabase.from('app_settings').select('*');
      if (error) throw error;
      const map = {};
      for (const row of data || []) {
        map[row.key] = row.key === 'mpesa_passkey' && row.value ? '••••••••' : row.value;
      }
      return res.status(200).json(map);
    }

    if (req.method === 'PUT') {
      const body = req.body || {};
      for (const key of ALLOWED) {
        if (body[key] === undefined || body[key] === '' || body[key] === '••••••••') continue;
        const { data: existing } = await supabase.from('app_settings').select('id').eq('key', key).maybeSingle();
        if (existing) {
          await supabase.from('app_settings').update({ value: String(body[key]), updated_at: new Date().toISOString() }).eq('key', key);
        } else {
          await supabase.from('app_settings').insert({ key, value: String(body[key]) });
        }
      }
      invalidateSettings();
      return res.status(200).json({ ok: true });
    }

    res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('settings error', err);
    res.status(500).json({ error: err.message });
  }
}
