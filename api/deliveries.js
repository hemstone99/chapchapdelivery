import supabase from './db-client.js';
import { cors, requireUser, getProfile, notify, audit, rateLimit } from './_auth.js';
import { computeQuote } from './quote.js';

export default async function handler(req, res) {
  cors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  try {
    const user = await requireUser(req, res);
    if (!user) return;
    const profile = await getProfile(user.id);
    if (!profile) return res.status(400).json({ error: 'Complete your profile first' });

    if (req.method === 'GET') {
      const { id, scope, status } = req.query || {};
      if (id) {
        const { data, error } = await supabase.from('deliveries').select('*').eq('id', id).maybeSingle();
        if (error) throw error;
        if (!data) return res.status(404).json({ error: 'Not found' });
        const can =
          profile.role === 'admin' ||
          data.customer_id === user.id ||
          data.partner_id === user.id;
        if (!can) return res.status(403).json({ error: 'Forbidden' });
        return res.status(200).json(await hydrate(data));
      }

      let q = supabase.from('deliveries').select('*').order('created_at', { ascending: false }).limit(200);
      if (profile.role === 'customer') q = q.eq('customer_id', user.id);
      else if (profile.role === 'partner') {
        if (scope === 'available') q = q.eq('status', 'requested').is('partner_id', null);
        else if (scope === 'active') q = q.eq('partner_id', user.id).in('status', ['accepted', 'arriving_pickup', 'picked_up', 'in_transit', 'arrived', 'delivered']);
        else q = q.eq('partner_id', user.id);
      }
      if (status) q = q.eq('status', status);
      const { data, error } = await q;
      if (error) throw error;
      const rows = await Promise.all((data || []).map(hydrate));
      return res.status(200).json(rows);
    }

    if (req.method === 'POST') {
      if (!rateLimit(req, res, 'book', 20, 60000)) return;
      if (profile.role !== 'customer' && profile.role !== 'admin') {
        return res.status(403).json({ error: 'Only customers can book deliveries' });
      }
      const b = req.body || {};
      const required = ['pickup_address', 'pickup_lat', 'pickup_lng', 'dest_address', 'dest_lat', 'dest_lng', 'goods_desc', 'vehicle_type'];
      for (const k of required) {
        if (b[k] === undefined || b[k] === null || b[k] === '') {
          return res.status(400).json({ error: `${k} is required` });
        }
      }
      const quote = await computeQuote({
        pickup_lat: b.pickup_lat,
        pickup_lng: b.pickup_lng,
        dest_lat: b.dest_lat,
        dest_lng: b.dest_lng,
        vehicle_type: b.vehicle_type,
        weight_kg: b.weight_kg || 1,
        waiting_mins: 0,
        discount_code: b.discount_code,
        distance_km: b.distance_km,
      });
      let assignedPartner = null;
      if (b.preferred_partner_id) {
        const { data: pp } = await supabase
          .from('partner_profiles')
          .select('*')
          .eq('user_id', b.preferred_partner_id)
          .maybeSingle();
        if (
          pp &&
          pp.verification_status === 'approved' &&
          pp.is_online &&
          pp.vehicle_type === b.vehicle_type
        ) {
          assignedPartner = pp;
        }
      }

      const row = {
        customer_id: user.id,
        partner_id: assignedPartner ? assignedPartner.user_id : null,
        pickup_address: b.pickup_address,
        pickup_lat: b.pickup_lat,
        pickup_lng: b.pickup_lng,
        dest_address: b.dest_address,
        dest_lat: b.dest_lat,
        dest_lng: b.dest_lng,
        goods_desc: b.goods_desc,
        quantity: b.quantity || 1,
        weight_kg: b.weight_kg || 1,
        size: b.size || 'small',
        contact_pickup: b.contact_pickup || profile.phone,
        contact_dest: b.contact_dest || profile.phone,
        special_instructions: b.special_instructions || null,
        vehicle_type: b.vehicle_type,
        distance_km: quote.distance_km,
        eta_mins: quote.eta_mins,
        fare: quote.fare,
        commission: quote.commission,
        partner_earning: quote.partner_earning,
        status: assignedPartner ? 'accepted' : 'requested',
        payment_status: 'unpaid',
        payment_method: null,
        discount_code: b.discount_code || null,
        waiting_mins: 0,
      };
      const { data, error } = await supabase.from('deliveries').insert(row).select().single();
      if (error) throw error;
      await supabase.from('delivery_items').insert({
        delivery_id: data.id,
        description: data.goods_desc,
        quantity: data.quantity,
        weight_kg: data.weight_kg,
        size: data.size,
      });
      await supabase.from('tracking_points').insert({
        delivery_id: data.id,
        lat: assignedPartner?.current_lat || data.pickup_lat,
        lng: assignedPartner?.current_lng || data.pickup_lng,
        status: data.status,
        note: assignedPartner ? 'Assigned nearest rider' : 'Delivery requested',
      });
      await audit(user.id, 'delivery_booked', 'delivery', data.id, { fare: data.fare, vehicle: data.vehicle_type });
      if (assignedPartner) {
        const { data: pprof } = await supabase.from('profiles').select('full_name').eq('id', assignedPartner.user_id).maybeSingle();
        await notify(
          user.id,
          'Rider assigned',
          `${pprof?.full_name || 'A verified rider'} is heading to your pickup for #${data.id}.`,
          'delivery'
        );
        await notify(
          assignedPartner.user_id,
          'New job assigned',
          `A customer picked you for #${data.id} · you earn KES ${quote.partner_earning}.`,
          'delivery'
        );
      } else {
        await notify(user.id, 'Delivery requested', `Order #${data.id} · ${quote.fare} KES. Searching for a ${b.vehicle_type} nearby.`, 'delivery');
      }
      return res.status(201).json(await hydrate(data));
    }

    if (req.method === 'PUT') {
      const { id, action, cancel_reason, waiting_mins } = req.body || {};
      if (!id) return res.status(400).json({ error: 'id required' });
      const { data: d, error: fe } = await supabase.from('deliveries').select('*').eq('id', id).maybeSingle();
      if (fe) throw fe;
      if (!d) return res.status(404).json({ error: 'Not found' });

      const patch = { updated_at: new Date().toISOString() };

      if (action === 'accept') {
        if (profile.role !== 'partner') return res.status(403).json({ error: 'Partners only' });
        const { data: pp } = await supabase.from('partner_profiles').select('*').eq('user_id', user.id).maybeSingle();
        if (!pp || pp.verification_status !== 'approved') {
          return res.status(403).json({ error: 'Partner not verified' });
        }
        if (d.status !== 'requested' || d.partner_id) return res.status(400).json({ error: 'Job no longer available' });
        if (pp.vehicle_type !== d.vehicle_type) {
          return res.status(400).json({ error: 'Vehicle type does not match this job' });
        }
        patch.status = 'accepted';
        patch.partner_id = user.id;
        await notify(d.customer_id, 'Rider assigned', `${profile.full_name} accepted your delivery #${d.id}.`, 'delivery');
      } else if (action === 'reject') {
        if (profile.role !== 'partner') return res.status(403).json({ error: 'Partners only' });
        return res.status(200).json({ ok: true, skipped: true });
      } else if (action === 'arriving_pickup') {
        if (d.partner_id !== user.id) return res.status(403).json({ error: 'Not your job' });
        patch.status = 'arriving_pickup';
        await notify(d.customer_id, 'Rider arriving', `${profile.full_name} is arriving at pickup for #${d.id}.`, 'delivery');
      } else if (action === 'picked_up') {
        if (d.partner_id !== user.id) return res.status(403).json({ error: 'Not your job' });
        patch.status = 'picked_up';
        await notify(d.customer_id, 'Goods collected', `Your parcel for delivery #${d.id} has been picked up.`, 'delivery');
      } else if (action === 'in_transit') {
        if (d.partner_id !== user.id) return res.status(403).json({ error: 'Not your job' });
        patch.status = 'in_transit';
        await notify(d.customer_id, 'On the way', `Your rider is heading to the destination for #${d.id}.`, 'delivery');
      } else if (action === 'arrived') {
        if (d.partner_id !== user.id) return res.status(403).json({ error: 'Not your job' });
        patch.status = 'arrived';
        await notify(d.customer_id, 'Rider has arrived', `Your delivery #${d.id} is at the destination.`, 'delivery');
      } else if (action === 'delivered') {
        if (d.partner_id !== user.id) return res.status(403).json({ error: 'Not your job' });
        const { data: pod } = await supabase.from('proofs').select('id').eq('delivery_id', d.id).maybeSingle();
        if (!pod) return res.status(400).json({ error: 'Capture proof of delivery (photo or signature) first' });
        patch.status = 'delivered';
        await notify(d.customer_id, 'Delivered', `Goods handed over for #${d.id}.`, 'delivery');
      } else if (action === 'complete') {
        if (d.partner_id !== user.id && profile.role !== 'admin') return res.status(403).json({ error: 'Not your job' });
        if (d.status === 'completed') return res.status(400).json({ error: 'Already completed' });
        if (!['paid', 'cash_on_delivery'].includes(d.payment_status)) {
          return res.status(400).json({ error: 'Payment must be confirmed before completing' });
        }
        patch.status = 'completed';
        if (waiting_mins) {
          const quote = await computeQuote({
            pickup_lat: d.pickup_lat,
            pickup_lng: d.pickup_lng,
            dest_lat: d.dest_lat,
            dest_lng: d.dest_lng,
            vehicle_type: d.vehicle_type,
            weight_kg: d.weight_kg,
            waiting_mins,
            discount_code: d.discount_code,
            distance_km: d.distance_km,
          });
          patch.waiting_mins = waiting_mins;
          patch.fare = quote.fare;
        }
        const fare = Number(patch.fare || d.fare || 0);
        const commission = Math.round(fare * 0.15);
        const earning = fare - commission;
        patch.commission = commission;
        patch.partner_earning = earning;
        await creditPartner(d.partner_id, earning, d.id);
        const { data: comm } = await supabase.from('commissions').select('id').eq('delivery_id', d.id).maybeSingle();
        if (comm) {
          await supabase.from('commissions').update({ amount: commission, status: 'collected' }).eq('id', comm.id);
        } else {
          await supabase.from('commissions').insert({ delivery_id: d.id, amount: commission, status: 'collected' });
        }
        await audit(user.id, 'delivery_completed', 'delivery', d.id, { fare: patch.fare || d.fare, commission, earning });
        if (d.partner_id) {
          const { data: pp } = await supabase.from('partner_profiles').select('*').eq('user_id', d.partner_id).maybeSingle();
          if (pp) {
            await supabase
              .from('partner_profiles')
              .update({ total_deliveries: (pp.total_deliveries || 0) + 1 })
              .eq('user_id', d.partner_id);
          }
        }
        await notify(d.customer_id, 'Delivered', `Delivery #${d.id} is complete. Asante for using ChapChap.`, 'delivery');
        if (d.partner_id) {
          await notify(d.partner_id, 'Job complete', `You earned KES ${patch.partner_earning || d.partner_earning} on #${d.id}.`, 'earning');
        }
      } else if (action === 'cancel') {
        const isOwner = d.customer_id === user.id || profile.role === 'admin';
        if (!isOwner) return res.status(403).json({ error: 'Cannot cancel' });
        if (['completed', 'cancelled'].includes(d.status)) {
          return res.status(400).json({ error: 'Cannot cancel this delivery' });
        }
        patch.status = 'cancelled';
        patch.cancel_reason = cancel_reason || 'Cancelled by customer';
        await notify(d.customer_id, 'Delivery cancelled', `Order #${d.id} was cancelled.`, 'delivery');
        if (d.partner_id) await notify(d.partner_id, 'Job cancelled', `Delivery #${d.id} was cancelled.`, 'delivery');
      } else if (action === 'reassign' && profile.role === 'admin') {
        patch.partner_id = req.body.partner_id || null;
        patch.status = req.body.partner_id ? 'accepted' : 'requested';
      } else {
        return res.status(400).json({ error: 'Unknown action' });
      }

      const { data: updated, error } = await supabase.from('deliveries').update(patch).eq('id', id).select().single();
      if (error) throw error;
      await supabase.from('tracking_points').insert({
        delivery_id: id,
        lat: updated.dest_lat,
        lng: updated.dest_lng,
        status: updated.status,
        note: action,
      });
      return res.status(200).json(await hydrate(updated));
    }

    res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('deliveries error', err);
    res.status(500).json({ error: err.message });
  }
}

async function hydrate(d) {
  const ids = [d.customer_id, d.partner_id].filter(Boolean);
  const { data: people } = await supabase.from('profiles').select('*').in('id', ids);
  const map = Object.fromEntries((people || []).map((p) => [p.id, p]));
  let partner_info = null;
  if (d.partner_id) {
    const { data } = await supabase.from('partner_profiles').select('*').eq('user_id', d.partner_id).maybeSingle();
    partner_info = data;
  }
  return { ...d, customer: map[d.customer_id] || null, partner: map[d.partner_id] || null, partner_info };
}

async function creditPartner(userId, amount, deliveryId) {
  if (!userId || !amount) return;
  const { data: w } = await supabase.from('wallets').select('*').eq('user_id', userId).maybeSingle();
  if (!w) {
    await supabase.from('wallets').insert({
      user_id: userId,
      balance: amount,
      pending: 0,
      lifetime_earned: amount,
    });
  } else {
    await supabase
      .from('wallets')
      .update({
        balance: Number(w.balance) + Number(amount),
        lifetime_earned: Number(w.lifetime_earned) + Number(amount),
        updated_at: new Date().toISOString(),
      })
      .eq('user_id', userId);
  }
  await supabase.from('ledger').insert({
    user_id: userId,
    delivery_id: deliveryId,
    type: 'earning',
    amount: amount,
    note: `Partner earning for delivery #${deliveryId}`,
  });
}
