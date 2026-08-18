import supabase from './db-client.js';
import { cors, requireUser, requireRole } from './_auth.js';

export default async function handler(req, res) {
  cors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  try {
    const user = await requireUser(req, res);
    if (!user) return;

    if (req.method === 'GET') {
      const target = req.query?.user_id;
      if (target && target !== user.id) {
        const auth = await requireRole(req, res, ['admin']);
        if (!auth) return;
        const { data, error } = await supabase.from('documents').select('*').eq('user_id', target).order('id');
        if (error) throw error;
        return res.status(200).json(data);
      }
      const { data, error } = await supabase.from('documents').select('*').eq('user_id', user.id).order('id');
      if (error) throw error;
      return res.status(200).json(data);
    }

    if (req.method === 'POST') {
      const { fileName, fileBase64, contentType, doc_type } = req.body || {};
      if (!fileName || !fileBase64 || !doc_type) {
        return res.status(400).json({ error: 'fileName, fileBase64 and doc_type required' });
      }
      const safe = `${user.id}/${Date.now()}-${String(fileName).replace(/[^a-zA-Z0-9._-]/g, '_')}`;
      const buffer = Buffer.from(fileBase64, 'base64');
      const { error: upErr } = await supabase.storage.from('chapchap-docs').upload(safe, buffer, {
        contentType: contentType || 'image/jpeg',
        upsert: true,
      });
      if (upErr) throw upErr;
      const { data: urlData } = supabase.storage.from('chapchap-docs').getPublicUrl(safe);
      const { data, error } = await supabase
        .from('documents')
        .insert({ user_id: user.id, doc_type, file_url: urlData.publicUrl, status: 'pending' })
        .select()
        .single();
      if (error) throw error;
      return res.status(201).json(data);
    }

    if (req.method === 'PUT') {
      const auth = await requireRole(req, res, ['admin']);
      if (!auth) return;
      const { id, status, notes } = req.body || {};
      const { data, error } = await supabase.from('documents').update({ status, notes }).eq('id', id).select().single();
      if (error) throw error;
      return res.status(200).json(data);
    }

    res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('documents error', err);
    res.status(500).json({ error: err.message });
  }
}
