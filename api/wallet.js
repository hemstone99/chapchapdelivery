import supabase from './db-client.js';
import { cors, requireUser, getProfile, requireRole, notify } from './_auth.js';

export default async function handler(req, res) {
  cors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  try {
    const user = await requireUser(req, res);
    if (!user) return;
    const profile = await getProfile(user.id);

    if (req.method === 'GET') {
      if (profile?.role === 'admin' && req.query?.all === '1') {
        const { data: wallets } = await supabase.from('wallets').select('*').order('updated_at', { ascending: false });
        const ids = (wallets || []).map((w) => w.user_id);
        const { data: people } = ids.length ? await supabase.from('profiles').select('*').in('id', ids) : { data: [] };
        const map = Object.fromEntries((people || []).map((p) => [p.id, p]));
        return res.status(200).json((wallets || []).map((w) => ({ ...w, profile: map[w.user_id] || null })));
      }
      const { data: wallet } = await supabase.from('wallets').select('*').eq('user_id', user.id).maybeSingle();
      const { data: payouts } = await supabase.from('payouts').select('*').eq('user_id', user.id).order('created_at', { ascending: false });
      const { data: ledger } = await supabase.from('ledger').select('*').eq('user_id', user.id).order('created_at', { ascending: false }).limit(50);
      return res.status(200).json({ wallet: wallet || { balance: 0, pending: 0, lifetime_earned: 0 }, payouts: payouts || [], ledger: ledger || [] });
    }

    if (req.method === 'POST') {
      const { amount, phone } = req.body || {};
      const n = Number(amount);
      if (!n || n < 100) return res.status(400).json({ error: 'Minimum payout is KES 100' });
      const { data: w } = await supabase.from('wallets').select('*').eq('user_id', user.id).maybeSingle();
      if (!w || Number(w.balance) < n) return res.status(400).json({ error: 'Insufficient wallet balance' });
      await supabase.from('wallets').update({
        balance: Number(w.balance) - n,
        pending: Number(w.pending) + n,
        updated_at: new Date().toISOString(),
      }).eq('user_id', user.id);
      const { data, error } = await supabase.from('payouts').insert({
        user_id: user.id,
        amount: n,
        phone: phone || profile?.phone,
        status: 'pending',
      }).select().single();
      if (error) throw error;
      await notify(user.id, 'Payout requested', `KES ${n} requested. Admin will review shortly.`, 'payout');
      return res.status(201).json(data);
    }

    if (req.method === 'PUT') {
      const auth = await requireRole(req, res, ['admin']);
      if (!auth) return;
      const { id, status, admin_notes } = req.body || {};
      const { data: p } = await supabase.from('payouts').select('*').eq('id', id).maybeSingle();
      if (!p) return res.status(404).json({ error: 'Payout not found' });
      const { data, error } = await supabase.from('payouts').update({ status, admin_notes }).eq('id', id).select().single();
      if (error) throw error;
      const { data: w } = await supabase.from('wallets').select('*').eq('user_id', p.user_id).maybeSingle();
      if (w) {
        if (status === 'approved') {
          await supabase.from('wallets').update({
            pending: Math.max(0, Number(w.pending) - Number(p.amount)),
            updated_at: new Date().toISOString(),
          }).eq('user_id', p.user_id);
          await supabase.from('ledger').insert({
            user_id: p.user_id,
            type: 'payout',
            amount: -Number(p.amount),
            note: `Payout #${p.id} approved`,
          });
          await notify(p.user_id, 'Payout approved', `KES ${p.amount} is on the way to ${p.phone}.`, 'payout');
        } else if (status === 'rejected') {
          await supabase.from('wallets').update({
            balance: Number(w.balance) + Number(p.amount),
            pending: Math.max(0, Number(w.pending) - Number(p.amount)),
            updated_at: new Date().toISOString(),
          }).eq('user_id', p.user_id);
          await notify(p.user_id, 'Payout declined', admin_notes || 'Your payout request was declined.', 'payout');
        }
      }
      return res.status(200).json(data);
    }

    res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('wallet error', err);
    res.status(500).json({ error: err.message });
  }
}
