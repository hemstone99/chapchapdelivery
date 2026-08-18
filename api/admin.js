import supabase from './db-client.js';
import { cors, requireRole } from './_auth.js';

export default async function handler(req, res) {
  cors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  try {
    const auth = await requireRole(req, res, ['admin']);
    if (!auth) return;

    if (req.method === 'GET') {
      const [customers, partners, deliveries, payments, payouts, complaints] = await Promise.all([
        supabase.from('profiles').select('*').eq('role', 'customer'),
        supabase.from('partner_profiles').select('*'),
        supabase.from('deliveries').select('*').order('created_at', { ascending: false }).limit(400),
        supabase.from('payments').select('*'),
        supabase.from('payouts').select('*'),
        supabase.from('complaints').select('*').eq('status', 'open'),
      ]);
      const dels = deliveries.data || [];
      const pays = (payments.data || []).filter((p) => p.status === 'paid');
      const revenue = pays.reduce((s, p) => s + Number(p.amount || 0), 0);
      const commission = dels.filter((d) => d.status === 'completed').reduce((s, d) => s + Number(d.commission || 0), 0);
      const byStatus = dels.reduce((acc, d) => {
        acc[d.status] = (acc[d.status] || 0) + 1;
        return acc;
      }, {});
      const byVehicle = dels.reduce((acc, d) => {
        acc[d.vehicle_type] = (acc[d.vehicle_type] || 0) + 1;
        return acc;
      }, {});
      const days = {};
      for (const d of dels) {
        const key = String(d.created_at).slice(0, 10);
        if (!days[key]) days[key] = { date: key, count: 0, revenue: 0 };
        days[key].count += 1;
        if (d.status === 'completed') days[key].revenue += Number(d.fare || 0);
      }
      const series = Object.values(days).sort((a, b) => a.date.localeCompare(b.date)).slice(-14);
      return res.status(200).json({
        customers: customers.data?.length || 0,
        partners: partners.data?.length || 0,
        pending_partners: (partners.data || []).filter((p) => p.verification_status === 'pending').length,
        online_partners: (partners.data || []).filter((p) => p.is_online).length,
        deliveries: dels.length,
        active: dels.filter((d) => ['requested', 'accepted', 'picked_up', 'in_transit', 'arrived'].includes(d.status)).length,
        completed: dels.filter((d) => d.status === 'completed').length,
        cancelled: dels.filter((d) => d.status === 'cancelled').length,
        revenue,
        commission,
        partner_payouts_pending: (payouts.data || []).filter((p) => p.status === 'pending').length,
        open_complaints: complaints.data?.length || 0,
        byStatus,
        byVehicle,
        series,
        recent: dels.slice(0, 8),
      });
    }

    if (req.method === 'PUT') {
      const { action, user_id, status } = req.body || {};
      if (action === 'user_status') {
        const { data, error } = await supabase.from('profiles').update({ status }).eq('id', user_id).select().single();
        if (error) throw error;
        return res.status(200).json(data);
      }
      return res.status(400).json({ error: 'Unknown action' });
    }

    res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('admin error', err);
    res.status(500).json({ error: err.message });
  }
}
