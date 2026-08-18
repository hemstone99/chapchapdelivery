import supabase from './db-client.js';
import { cors, requireUser, getProfile, notify, rateLimit, audit } from './_auth.js';
import {
  formatMsisdn,
  stkPush,
  stkQuery,
  markPaymentPaid,
  markPaymentFailed,
  getMpesaConfig,
} from './mpesa.js';

export default async function handler(req, res) {
  cors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  try {
    const user = await requireUser(req, res);
    if (!user) return;
    const profile = await getProfile(user.id);

    if (req.method === 'GET') {
      const { checkout, delivery_id } = req.query || {};
      if (checkout) {
        const { data: pay } = await supabase
          .from('payments')
          .select('*')
          .eq('checkout_request_id', checkout)
          .maybeSingle();
        if (!pay) return res.status(404).json({ error: 'Payment not found' });
        if (pay.status === 'paid' || pay.status === 'failed') return res.status(200).json(pay);

        try {
          const q = await stkQuery(checkout);
          const code = q.ResultCode != null ? Number(q.ResultCode) : null;
          if (code === 0) {
            const updated = await markPaymentPaid(pay, q.MpesaReceiptNumber || pay.mpesa_ref, { via: 'query' });
            return res.status(200).json(updated);
          }
          if (code != null && code !== 4999 && code !== 1037) {
            const updated = await markPaymentFailed(pay, q.ResultDesc || `Result ${code}`);
            return res.status(200).json(updated);
          }
        } catch (e) {
          console.error('stk query', e.message);
        }
        return res.status(200).json(pay);
      }

      let q = supabase.from('payments').select('*').order('created_at', { ascending: false }).limit(200);
      if (profile?.role !== 'admin') q = q.eq('user_id', user.id);
      if (delivery_id) q = q.eq('delivery_id', delivery_id);
      const { data, error } = await q;
      if (error) throw error;
      return res.status(200).json(data);
    }

    if (req.method === 'POST') {
      if (!rateLimit(req, res, 'pay', 8, 60000)) return;
      const { delivery_id, phone, method } = req.body || {};
      const { data: d } = await supabase.from('deliveries').select('*').eq('id', delivery_id).maybeSingle();
      if (!d) return res.status(404).json({ error: 'Delivery not found' });
      if (d.customer_id !== user.id && profile?.role !== 'admin') return res.status(403).json({ error: 'Forbidden' });
      if (d.payment_status === 'paid') return res.status(400).json({ error: 'Already paid' });

      const amount = Math.round(Number(d.fare));
      if (!amount || amount < 1) return res.status(400).json({ error: 'Invalid fare amount' });

      const formatted = formatMsisdn(phone || profile?.phone);
      if (!formatted) {
        return res.status(400).json({ error: 'Enter a valid Kenyan M-Pesa number (07xx or 01xx)' });
      }

      if (method === 'cash') {
        const { data, error } = await supabase
          .from('payments')
          .insert({
            delivery_id,
            user_id: user.id,
            amount,
            method: 'cash',
            status: 'pending',
            phone: formatted,
          })
          .select()
          .single();
        if (error) throw error;
        await supabase
          .from('deliveries')
          .update({ payment_method: 'cash', payment_status: 'cash_on_delivery' })
          .eq('id', delivery_id);
        await audit(user.id, 'cash_cod', 'payment', data.id, { delivery_id });
        return res.status(201).json(data);
      }

      const cfg = await getMpesaConfig();
      if (!cfg.ready) {
        return res.status(503).json({
          error: `M-Pesa is not fully configured. Missing ${cfg.missing.join(', ')}.`,
        });
      }

      const proto = req.headers['x-forwarded-proto'] || 'https';
      const host = req.headers['x-forwarded-host'] || req.headers.host;
      const callback = process.env.MPESA_CALLBACK_URL || `${proto}://${host}/api/mpesa-callback`;

      let push;
      try {
        push = await stkPush({ amount, phone: formatted, deliveryId: delivery_id, callbackUrl: callback });
      } catch (e) {
        return res.status(400).json({ error: e.message || 'STK Push failed' });
      }

      const { data, error } = await supabase
        .from('payments')
        .insert({
          delivery_id,
          user_id: user.id,
          amount,
          method: 'mpesa',
          status: 'pending',
          phone: formatted,
          checkout_request_id: push.CheckoutRequestID,
        })
        .select()
        .single();
      if (error) throw error;
      await notify(
        user.id,
        'M-Pesa prompt sent',
        push.CustomerMessage || `Enter your PIN on ${formatted} to pay KES ${amount}.`,
        'payment'
      );
      await audit(user.id, 'stk_push', 'payment', data.id, { delivery_id, checkout: push.CheckoutRequestID });
      return res.status(201).json({
        ...data,
        customer_message: push.CustomerMessage || 'Check your phone and enter your M-Pesa PIN.',
        live: true,
      });
    }

    res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('payments error', err);
    res.status(500).json({ error: err.message });
  }
}
