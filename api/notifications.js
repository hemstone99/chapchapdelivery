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
        .from('notifications')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(50);
      if (error) throw error;
      return res.status(200).json(data);
    }

    if (req.method === 'PUT') {
      const { id, all } = req.body || {};
      if (all) {
        await supabase.from('notifications').update({ is_read: true }).eq('user_id', user.id);
        return res.status(200).json({ ok: true });
      }
      const { data, error } = await supabase.from('notifications').update({ is_read: true }).eq('id', id).eq('user_id', user.id).select().single();
      if (error) throw error;
      return res.status(200).json(data);
    }

    res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('notifications error', err);
    res.status(500).json({ error: err.message });
  }
}
