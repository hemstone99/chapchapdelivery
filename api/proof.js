import supabase from './db-client.js';
import { cors, requireUser, getProfile, notify, audit } from './_auth.js';

export default async function handler(req, res) {
  cors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  try {
    const user = await requireUser(req, res);
    if (!user) return;
    const profile = await getProfile(user.id);

    if (req.method === 'GET') {
      const delivery_id = req.query?.delivery_id;
      if (!delivery_id) return res.status(400).json({ error: 'delivery_id required' });
      const { data: d } = await supabase.from('deliveries').select('*').eq('id', delivery_id).maybeSingle();
      if (!d) return res.status(404).json({ error: 'Not found' });
      const can = profile?.role === 'admin' || d.customer_id === user.id || d.partner_id === user.id;
      if (!can) return res.status(403).json({ error: 'Forbidden' });
      const { data, error } = await supabase.from('proofs').select('*').eq('delivery_id', delivery_id).order('id', { ascending: false }).limit(1);
      if (error) throw error;
      return res.status(200).json(data?.[0] || null);
    }

    if (req.method === 'POST') {
      const { delivery_id, fileName, fileBase64, contentType, signature, receiver_name, note } = req.body || {};
      if (!delivery_id) return res.status(400).json({ error: 'delivery_id required' });
      const { data: d } = await supabase.from('deliveries').select('*').eq('id', delivery_id).maybeSingle();
      if (!d) return res.status(404).json({ error: 'Not found' });
      if (d.partner_id !== user.id && profile?.role !== 'admin') return res.status(403).json({ error: 'Partners only' });
      if (!['arrived', 'in_transit', 'delivered'].includes(d.status)) {
        return res.status(400).json({ error: 'Capture proof when you arrive at the destination' });
      }

      let photo_url = null;
      if (fileBase64 && fileName) {
        const safe = `pod/${delivery_id}/${Date.now()}-${String(fileName).replace(/[^a-zA-Z0-9._-]/g, '_')}`;
        const buffer = Buffer.from(fileBase64, 'base64');
        const { error: upErr } = await supabase.storage.from('chapchap-docs').upload(safe, buffer, {
          contentType: contentType || 'image/jpeg',
          upsert: true,
        });
        if (upErr) throw upErr;
        const { data: urlData } = supabase.storage.from('chapchap-docs').getPublicUrl(safe);
        photo_url = urlData.publicUrl;
      }
      if (!photo_url && !signature) {
        return res.status(400).json({ error: 'Add a photo or a signature as proof of delivery' });
      }

      const { data, error } = await supabase
        .from('proofs')
        .insert({
          delivery_id,
          user_id: user.id,
          photo_url,
          signature: signature || null,
          receiver_name: receiver_name || null,
          note: note || null,
        })
        .select()
        .single();
      if (error) throw error;

      await supabase.from('deliveries').update({ status: 'delivered', updated_at: new Date().toISOString() }).eq('id', delivery_id);
      await notify(d.customer_id, 'Proof of delivery', `Photo/signature captured for #${delivery_id}. Confirm to complete.`, 'delivery');
      await audit(user.id, 'pod_captured', 'delivery', delivery_id, { has_photo: !!photo_url, has_sig: !!signature });
      return res.status(201).json(data);
    }

    res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('proof error', err);
    res.status(500).json({ error: err.message });
  }
}
