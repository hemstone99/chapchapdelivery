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
      const { mine, status, online } = req.query || {};
      if (mine === '1' || profile?.role === 'partner') {
        if (profile?.role === 'partner' && mine !== '0') {
          const { data, error } = await supabase.from('partner_profiles').select('*').eq('user_id', user.id).maybeSingle();
          if (error) throw error;
          const { data: docs } = await supabase.from('documents').select('*').eq('user_id', user.id).order('id');
          return res.status(200).json({ partner: data, documents: docs || [] });
        }
      }
      if (profile?.role !== 'admin') return res.status(403).json({ error: 'Admin only' });
      let q = supabase.from('partner_profiles').select('*').order('created_at', { ascending: false });
      if (status) q = q.eq('verification_status', status);
      if (online === '1') q = q.eq('is_online', true);
      const { data, error } = await q;
      if (error) throw error;
      const ids = (data || []).map((p) => p.user_id);
      const { data: people } = ids.length
        ? await supabase.from('profiles').select('*').in('id', ids)
        : { data: [] };
      const map = Object.fromEntries((people || []).map((p) => [p.id, p]));
      return res.status(200).json((data || []).map((p) => ({ ...p, profile: map[p.user_id] || null })));
    }

    if (req.method === 'POST') {
      const b = req.body || {};
      const { data: docs } = await supabase.from('documents').select('doc_type').eq('user_id', user.id);
      const types = new Set((docs || []).map((d) => d.doc_type));
      if (!types.has('national_id') || !types.has('good_conduct')) {
        return res.status(400).json({
          error: 'Upload your National ID and Certificate of Good Conduct before submitting for verification',
        });
      }
      const { data: existing } = await supabase.from('partner_profiles').select('*').eq('user_id', user.id).maybeSingle();
      const payload = {
        user_id: user.id,
        vehicle_type: b.vehicle_type,
        vehicle_reg: b.vehicle_reg,
        licence_number: b.licence_number,
        verification_status: existing?.verification_status === 'approved' ? 'approved' : 'pending',
        verification_notes: existing ? 'Resubmitted for review' : null,
      };
      if (b.national_id) {
        await supabase.from('profiles').update({ national_id: b.national_id, phone: b.phone || profile?.phone, full_name: b.full_name || profile?.full_name }).eq('id', user.id);
      }
      let data;
      if (existing) {
        const up = await supabase.from('partner_profiles').update(payload).eq('user_id', user.id).select().single();
        if (up.error) throw up.error;
        data = up.data;
      } else {
        const ins = await supabase.from('partner_profiles').insert({ ...payload, is_online: false, rating_avg: 0, rating_count: 0, total_deliveries: 0 }).select().single();
        if (ins.error) throw ins.error;
        data = ins.data;
        await supabase.from('wallets').insert({ user_id: user.id, balance: 0, pending: 0, lifetime_earned: 0 });
        await supabase.from('profiles').update({ role: 'partner' }).eq('id', user.id);
      }
      await notify(user.id, 'Application received', 'Our team will review your documents shortly.', 'verify');
      return res.status(200).json(data);
    }

    if (req.method === 'PUT') {
      const b = req.body || {};
      if (b.action === 'presence') {
        const { data: pp } = await supabase.from('partner_profiles').select('*').eq('user_id', user.id).maybeSingle();
        if (!pp) return res.status(400).json({ error: 'Partner profile missing' });
        if (b.is_online && pp.verification_status !== 'approved') {
          return res.status(403).json({ error: 'You must be verified before going online' });
        }
        const patch = {
          is_online: !!b.is_online,
          current_lat: b.lat ?? pp.current_lat,
          current_lng: b.lng ?? pp.current_lng,
        };
        const { data, error } = await supabase.from('partner_profiles').update(patch).eq('user_id', user.id).select().single();
        if (error) throw error;
        return res.status(200).json(data);
      }

      if (b.action === 'location') {
        const { data, error } = await supabase
          .from('partner_profiles')
          .update({ current_lat: b.lat, current_lng: b.lng })
          .eq('user_id', user.id)
          .select()
          .single();
        if (error) throw error;
        if (b.delivery_id) {
          await supabase.from('tracking_points').insert({
            delivery_id: b.delivery_id,
            lat: b.lat,
            lng: b.lng,
            status: 'gps',
            note: 'live',
          });
        }
        return res.status(200).json(data);
      }

      if (b.action === 'verify') {
        const auth = await requireRole(req, res, ['admin']);
        if (!auth) return;
        const { user_id, verification_status, verification_notes } = b;
        if (!['approved', 'rejected', 'suspended', 'correction', 'pending'].includes(verification_status)) {
          return res.status(400).json({ error: 'Invalid status' });
        }
        if (verification_status === 'approved') {
          const { data: docs } = await supabase.from('documents').select('doc_type').eq('user_id', user_id);
          const types = new Set((docs || []).map((d) => d.doc_type));
          if (!types.has('national_id') || !types.has('good_conduct')) {
            return res.status(400).json({
              error: 'Cannot approve: National ID and Certificate of Good Conduct are required',
            });
          }
        }
        const { data, error } = await supabase
          .from('partner_profiles')
          .update({ verification_status, verification_notes: verification_notes || null, is_online: verification_status === 'approved' ? undefined : false })
          .eq('user_id', user_id)
          .select()
          .single();
        if (error) throw error;
        if (verification_status !== 'approved') {
          await supabase.from('partner_profiles').update({ is_online: false }).eq('user_id', user_id);
        }
        const titles = {
          approved: 'You are verified!',
          rejected: 'Application rejected',
          suspended: 'Account suspended',
          correction: 'Corrections needed',
          pending: 'Back in review',
        };
        await notify(user_id, titles[verification_status], verification_notes || titles[verification_status], 'verify');
        return res.status(200).json(data);
      }

      return res.status(400).json({ error: 'Unknown action' });
    }

    res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('partners error', err);
    res.status(500).json({ error: err.message });
  }
}
