import { cors, requireRole } from './_auth.js';
import { getMpesaConfig } from './mpesa.js';

export default async function handler(req, res) {
  cors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });
  try {
    const auth = await requireRole(req, res, ['admin']);
    if (!auth) return;
    const cfg = await getMpesaConfig();
    return res.status(200).json({
      ready: cfg.ready,
      missing: cfg.missing,
      host: cfg.host,
      env: cfg.env,
      shortcode: cfg.shortcode,
      shortcode_set: Boolean(cfg.shortcode),
      passkey_set: Boolean(cfg.passkey),
      consumer_set: Boolean(cfg.consumerKey && cfg.consumerSecret),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}
