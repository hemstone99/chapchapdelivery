import supabase from './db-client.js';
import { cors, requireUser, getProfile, requireRole, notify, audit } from './_auth.js';

export default async function handler(req, res) {
  cors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  try {
    const user = await requireUser(req, res);
    if (!user) return;
    const profile = await getProfile(user.id);

    if (req.method === 'GET') {
      let q = supabase.from('refunds').select('*').order('created_at', { ascending: false });
      if (profile?.role !== 'admin') q = q.eq('user_id', user.id);
      const { data, error } = await q;
      if (error) throw error;
      return res.status(200).json(data || []);
    }

    if (req.method === 'POST') {
      const { delivery_id, reason } = req.body || {};
      if (!delivery_id || !reason) return res.status(400).json({ error: 'delivery_id and reason required' });
      const { data: d } = await supabase.from('deliveries').select('*').eq('id', delivery_id).maybeSingle();
      if (!d) return res.status(404).json({ error: 'Delivery not found' });
      if (d.customer_id !== user.id && profile?.role !== 'admin') return res.status(403).json({ error: 'Forbidden' });
      if (d.payment_status !== 'paid') return res.status(400).json({ error: 'Only paid trips can be refunded' });
      const { data: existing } = await supabase.from('refunds').select('*').eq('delivery_id', delivery_id).maybeSingle();
      if (existing && existing.status !== 'rejected') return res.status(400).json({ error: 'Refund already requested' });
      const { data, error } = await supabase
        .from('refunds')
        .insert({
          delivery_id,
          user_id: d.customer_id,
          amount: d.fare,
          reason,
          status: 'pending',
        })
        .select()
        .single();
      if (error) throw error;
      await notify(d.customer_id, 'Refund requested', `KES ${d.fare} refund for #${delivery_id} is with support.`, 'payment');
      await audit(user.id, 'refund_requested', 'delivery', delivery_id, { amount: d.fare });
      return res.status(201).json(data);
    }

    if (req.method === 'PUT') {
      const auth = await requireRole(req, res, ['admin']);
      if (!auth) return;
      const { id, status, admin_notes } = req.body || {};
      if (!['approved', 'rejected'].includes(status)) return res.status(400).json({ error: 'Invalid status' });
      const { data: r } = await supabase.from('refunds').select('*').eq('id', id).maybeSingle();
      if (!r) return res.status(404).json({ error: 'Refund not found' });
      const { data, error } = await supabase.from('refunds').update({ status, admin_notes: admin_notes || null }).eq('id', id).select().single();
      if (error) throw error;
      if (status === 'approved') {
        await supabase.from('deliveries').update({ payment_status: 'refunded' }).eq('id', r.delivery_id);
        await supabase.from('payments').update({ status: 'refunded' }).eq('delivery_id', r.delivery_id).eq('status', 'paid');
        await notify(r.user_id, 'Refund approved', `KES ${r.amount} will return via M-Pesa for #${r.delivery_id}.`, 'payment');
      } else {
        await notify(r.user_id, 'Refund declined', admin_notes || 'Your refund request was declined.', 'payment');
      }
      await audit(auth.user.id, 'refund_' + status, 'refund', id, { delivery_id: r.delivery_id });
      return res.status(200).json(data);
    }

    res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('refunds error', err);
    res.status(500).json({ error: err.message });
  }
}
