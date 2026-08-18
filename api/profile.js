import supabase from './db-client.js';
import { cors, requireUser, notify } from './_auth.js';

export default async function handler(req, res) {
  cors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();

  try {
    const user = await requireUser(req, res);
    if (!user) return;

    if (req.method === 'GET') {
      const { data, error } = await supabase.from('profiles').select('*').eq('id', user.id).maybeSingle();
      if (error) throw error;
      if (!data) return res.status(404).json({ error: 'Profile not found' });
      return res.status(200).json(data);
    }

    if (req.method === 'POST') {
      const { full_name, phone, role, email, national_id, avatar_url } = req.body || {};
      const { data: existing } = await supabase.from('profiles').select('*').eq('id', user.id).maybeSingle();
      if (existing) return res.status(200).json(existing);

      const mail = (email || user.email || '').toLowerCase();
      let finalRole = role === 'partner' ? 'partner' : 'customer';
      const { data: existingAdmin } = await supabase.from('profiles').select('id').eq('role', 'admin').limit(1);
      if (mail === 'admin@chapchap.ke' && (!existingAdmin || existingAdmin.length === 0)) {
        finalRole = 'admin';
      }

      const row = {
        id: user.id,
        email: mail,
        full_name: full_name || user.user_metadata?.full_name || mail.split('@')[0],
        phone: phone || '',
        role: finalRole,
        avatar_url: avatar_url || user.user_metadata?.avatar_url || null,
        national_id: national_id || null,
        status: 'active',
      };
      const { data, error } = await supabase.from('profiles').insert(row).select().single();
      if (error) throw error;

      if (finalRole === 'partner') {
        await supabase.from('partner_profiles').insert({
          user_id: user.id,
          vehicle_type: 'boda',
          vehicle_reg: '',
          licence_number: '',
          verification_status: 'pending',
          is_online: false,
          rating_avg: 0,
          rating_count: 0,
          total_deliveries: 0,
        });
        await supabase.from('wallets').insert({
          user_id: user.id,
          balance: 0,
          pending: 0,
          lifetime_earned: 0,
        });
      }

      await notify(
        user.id,
        'Karibu ChapChap!',
        finalRole === 'partner'
          ? 'Your partner account is ready. Upload National ID and Certificate of Good Conduct for verification.'
          : 'Welcome to ChapChap Mombasa. Book a delivery in seconds.',
        'welcome'
      );
      return res.status(201).json(data);
    }

    if (req.method === 'PUT') {
      const allowed = ['full_name', 'phone', 'avatar_url', 'national_id'];
      const patch = {};
      for (const k of allowed) if (req.body?.[k] !== undefined) patch[k] = req.body[k];
      const { data, error } = await supabase.from('profiles').update(patch).eq('id', user.id).select().single();
      if (error) throw error;
      return res.status(200).json(data);
    }

    res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('profile error', err);
    res.status(500).json({ error: err.message });
  }
}
