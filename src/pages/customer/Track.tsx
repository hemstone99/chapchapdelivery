import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { BadgeCheck, Navigation, Phone, Star } from 'lucide-react';
import Shell, { customerNav } from '../../components/Shell';
import MapView from '../../components/MapView';
import StatusBadge from '../../components/StatusBadge';
import { api, kes, formatWhen, STATUS_LABEL, STATUS_FLOW } from '../../lib/api';
import { useAuth } from '../../contexts/AuthContext';
import type { Delivery, Payment, TrackPoint } from '../../lib/types';

export default function Track() {
  const { id } = useParams();
  const nav = useNavigate();
  const { profile } = useAuth();
  const [d, setD] = useState<Delivery | null>(null);
  const [route, setRoute] = useState<[number, number][]>([]);
  const [trail, setTrail] = useState<TrackPoint[]>([]);
  const [phone, setPhone] = useState(profile?.phone || '');
  const [payMsg, setPayMsg] = useState('');
  const [stars, setStars] = useState(5);
  const [comment, setComment] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [refundReason, setRefundReason] = useState('');
  const [refundMsg, setRefundMsg] = useState('');

  const load = async () => {
    try {
      const row = await api<Delivery>(`/api/deliveries?id=${id}`);
      setD(row);
      const [r, tr] = await Promise.all([
        api<{ geometry: [number, number][] }>(`/api/geo?from=${row.pickup_lat},${row.pickup_lng}&to=${row.dest_lat},${row.dest_lng}`),
        api<{ points: TrackPoint[]; partner_info?: Delivery['partner_info'] }>(`/api/tracking?delivery_id=${id}`).catch(() => ({ points: [] })),
      ]);
      setRoute(r.geometry || []);
      setTrail(tr.points || []);
    } catch (e) {
      setErr((e as Error).message);
    }
  };

  useEffect(() => {
    load();
    const t = setInterval(load, 4000);
    return () => clearInterval(t);
  }, [id]);

  useEffect(() => {
    setPhone((p) => p || profile?.phone || '');
  }, [profile?.phone]);

  if (!d) {
    return (
      <Shell items={customerNav}>
        <div className="py-20 text-center text-[var(--muted)]">{err || 'Loading delivery…'}</div>
      </Shell>
    );
  }

  const lastGps = [...trail].reverse().find((p) => p.lat && p.lng);
  const riderLat = d.partner_info?.current_lat ?? lastGps?.lat;
  const riderLng = d.partner_info?.current_lng ?? lastGps?.lng;
  const live = ['accepted', 'arriving_pickup', 'picked_up', 'in_transit', 'arrived', 'delivered'].includes(d.status);
  const rider =
    live && riderLat != null && riderLng != null
      ? {
          lat: Number(riderLat),
          lng: Number(riderLng),
          label: `${d.partner?.full_name?.split(' ')[0] || 'Rider'} · live`,
        }
      : null;

  const pay = async (method: 'mpesa' | 'cash') => {
    setBusy(true);
    setErr('');
    try {
      const p = await api<Payment & { customer_message?: string; checkout_request_id?: string }>('/api/payments', {
        method: 'POST',
        body: JSON.stringify({ delivery_id: d.id, phone, method }),
      });
      setPayMsg(p.customer_message || 'Payment recorded');
      if (p.checkout_request_id) {
        const poll = setInterval(async () => {
          try {
            const chk = await api<Payment>(`/api/payments?checkout=${p.checkout_request_id}`);
            if (chk.status === 'paid') {
              clearInterval(poll);
              setPayMsg(`Paid · ${chk.mpesa_ref}`);
              load();
            } else if (chk.status === 'failed') {
              clearInterval(poll);
              setErr(chk.mpesa_ref || 'M-Pesa payment failed or was cancelled');
              setPayMsg('');
            }
          } catch {
            /* keep polling */
          }
        }, 3000);
        setTimeout(() => clearInterval(poll), 90000);
      }
      load();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const cancel = async () => {
    if (!confirm('Cancel this delivery?')) return;
    await api('/api/deliveries', { method: 'PUT', body: JSON.stringify({ id: d.id, action: 'cancel' }) });
    load();
  };

  const rate = async () => {
    await api('/api/ratings', { method: 'POST', body: JSON.stringify({ delivery_id: d.id, stars, comment }) });
    alert('Asante for the rating!');
  };

  return (
    <Shell items={customerNav}>
      <div className="flex items-center justify-between mb-4">
        <div>
          <p className="text-xs uppercase tracking-wider text-[var(--muted)]">Delivery #{d.id}</p>
          <h1 className="font-display text-3xl">{STATUS_LABEL[d.status]}</h1>
        </div>
        <StatusBadge status={d.status} />
      </div>

      <div className="grid lg:grid-cols-5 gap-6">
        <div className="lg:col-span-3">
          <MapView
            pickup={{ lat: Number(d.pickup_lat), lng: Number(d.pickup_lng) }}
            dest={{ lat: Number(d.dest_lat), lng: Number(d.dest_lng) }}
            rider={rider}
            follow={live ? rider : null}
            route={route}
            interactive={false}
            height="440px"
          />
          {live && rider && (
            <div className="mt-3 card p-3 flex items-center gap-3">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500 animate-pulse" />
              <div className="flex-1">
                <p className="text-sm font-semibold flex items-center gap-1">
                  <Navigation size={14} className="text-[var(--coral)]" />
                  Live location · {d.partner?.full_name || 'Your rider'}
                </p>
                <p className="text-xs text-[var(--muted)]">
                  Updates every few seconds. Pin follows the rider across Mombasa.
                </p>
              </div>
            </div>
          )}
          {d.status === 'requested' && (
            <p className="mt-3 text-sm text-[var(--muted)]">Searching for a verified {d.vehicle_type} nearby…</p>
          )}
          <ol className="mt-4 grid grid-cols-8 gap-1">
            {STATUS_FLOW.map((s) => {
              const done = STATUS_FLOW.indexOf(d.status) >= STATUS_FLOW.indexOf(s) && d.status !== 'cancelled';
              return (
                <li key={s} className={`h-1.5 rounded-full ${done ? 'bg-[var(--coral)]' : 'bg-[var(--line)]'}`} title={STATUS_LABEL[s] || s} />
              );
            })}
          </ol>
        </div>
        <div className="lg:col-span-2 space-y-4">
          <div className="card p-4 space-y-2 text-sm">
            <p>
              <span className="text-[var(--muted)]">From</span>
              <br />
              {d.pickup_address}
            </p>
            <p>
              <span className="text-[var(--muted)]">To</span>
              <br />
              {d.dest_address}
            </p>
            <p className="text-[var(--muted)]">
              {d.goods_desc} · {d.weight_kg} kg · {d.vehicle_type} · {d.distance_km} km
            </p>
            {d.special_instructions && <p className="italic">{d.special_instructions}</p>}
            <p className="font-display text-3xl text-[var(--coral)]">{kes(d.fare)}</p>
            <p className="text-xs text-[var(--muted)]">Booked {formatWhen(d.created_at)}</p>
          </div>

          {d.partner && (
            <div className="card p-4 flex items-center gap-3">
              <div className="h-12 w-12 rounded-full bg-[var(--ocean)] text-white grid place-items-center font-semibold">
                {d.partner.full_name[0]}
              </div>
              <div className="flex-1">
                <p className="font-semibold flex items-center gap-1">
                  {d.partner.full_name}
                  <BadgeCheck size={14} className="text-emerald-500" />
                </p>
                <p className="text-xs text-[var(--muted)]">
                  {d.partner_info?.vehicle_reg} · ★ {d.partner_info?.rating_avg || '—'}
                  {live ? ' · sharing GPS' : ''}
                </p>
              </div>
              {d.partner.phone && (
                <a href={`tel:${d.partner.phone}`} className="h-10 w-10 rounded-full bg-[var(--coral)] text-white grid place-items-center">
                  <Phone size={16} />
                </a>
              )}
            </div>
          )}

          {d.payment_status !== 'paid' && d.status !== 'cancelled' && (
            <div className="card p-4 space-y-3">
              <p className="font-semibold">Pay with M-Pesa</p>
              <p className="text-xs text-[var(--muted)]">We send a live Lipa na M-Pesa prompt. Enter your PIN on the phone to confirm.</p>
              <input className="field" placeholder="07xx xxx xxx" value={phone || ''} onChange={(e) => setPhone(e.target.value)} />
              <button className="btn-primary w-full justify-center" disabled={busy} onClick={() => pay('mpesa')}>
                {busy ? 'Sending prompt…' : `Pay ${kes(d.fare)} via M-Pesa`}
              </button>
              <button className="btn-ghost w-full justify-center" disabled={busy} onClick={() => pay('cash')}>
                Pay cash on delivery
              </button>
              {payMsg && <p className="text-sm text-emerald-600">{payMsg}</p>}
            </div>
          )}
          {d.payment_status === 'paid' && (
            <div className="card p-4 text-sm text-emerald-700 dark:text-emerald-300">Payment confirmed via {d.payment_method}.</div>
          )}

          {['completed', 'delivered'].includes(d.status) && (
            <Link to={`/app/receipt/${d.id}`} className="btn-ghost w-full justify-center">
              View receipt
            </Link>
          )}

          {d.payment_status === 'paid' && d.status !== 'cancelled' && (
            <div className="card p-4 space-y-2">
              <p className="font-semibold text-sm">Request refund</p>
              <input className="field" placeholder="Why?" value={refundReason} onChange={(e) => setRefundReason(e.target.value)} />
              <button
                className="btn-ghost"
                onClick={async () => {
                  if (!refundReason.trim()) return;
                  try {
                    await api('/api/refunds', { method: 'POST', body: JSON.stringify({ delivery_id: d.id, reason: refundReason }) });
                    setRefundMsg('Refund sent to support');
                  } catch (e) {
                    setErr((e as Error).message);
                  }
                }}
              >
                Submit refund request
              </button>
              {refundMsg && <p className="text-sm text-emerald-600">{refundMsg}</p>}
            </div>
          )}

          {d.status === 'completed' && (
            <div className="card p-4 space-y-2">
              <p className="font-semibold">Rate your rider</p>
              <div className="flex gap-1">
                {[1, 2, 3, 4, 5].map((s) => (
                  <button key={s} onClick={() => setStars(s)}>
                    <Star size={22} className={s <= stars ? 'text-amber-400 fill-amber-400' : 'text-zinc-300'} />
                  </button>
                ))}
              </div>
              <textarea className="field" value={comment} onChange={(e) => setComment(e.target.value)} placeholder="How was the trip?" />
              <button className="btn-primary" onClick={rate}>
                Submit rating
              </button>
            </div>
          )}

          {err && <p className="text-sm text-rose-600">{err}</p>}

          {['requested', 'accepted'].includes(d.status) && (
            <button className="text-sm text-rose-600" onClick={cancel}>
              Cancel delivery
            </button>
          )}
          <Link to="/app/support" className="block text-sm text-[var(--coral)]">
            Report a problem
          </Link>
          <button className="text-sm text-[var(--muted)]" onClick={() => nav('/app/history')}>
            Back to history
          </button>
        </div>
      </div>
    </Shell>
  );
}
