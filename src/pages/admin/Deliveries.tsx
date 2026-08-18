import { useEffect, useState } from 'react';
import Shell, { adminNav } from '../../components/Shell';
import MapView from '../../components/MapView';
import StatusBadge from '../../components/StatusBadge';
import { api, kes, formatWhen } from '../../lib/api';
import type { Delivery, LiveRider } from '../../lib/types';

export default function DeliveriesAdmin() {
  const [rows, setRows] = useState<Delivery[] | null>(null);
  const [sel, setSel] = useState<Delivery | null>(null);
  const [status, setStatus] = useState('');
  const [fleet, setFleet] = useState<LiveRider[]>([]);

  const load = () => {
    const q = status ? `?status=${status}` : '';
    api<Delivery[]>(`/api/deliveries${q}`).then(setRows).catch(() => setRows([]));
    api<LiveRider[]>('/api/riders').then(setFleet).catch(() => {});
  };
  useEffect(load, [status]);
  useEffect(() => {
    const t = setInterval(async () => {
      load();
      if (sel) {
        try {
          const fresh = await api<Delivery>(`/api/deliveries?id=${sel.id}`);
          setSel(fresh);
        } catch {
          /* ignore */
        }
      }
    }, 6000);
    return () => clearInterval(t);
  }, [sel?.id, status]);

  return (
    <Shell items={adminNav}>
      <div className="flex items-center justify-between mb-4">
        <h1 className="font-display text-3xl">Live deliveries</h1>
        <select className="field w-auto" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All</option>
          {['requested', 'accepted', 'arriving_pickup', 'picked_up', 'in_transit', 'arrived', 'delivered', 'completed', 'cancelled'].map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
      </div>
      <div className="grid lg:grid-cols-2 gap-4">
        <div className="space-y-2 max-h-[70vh] overflow-auto">
          {rows?.map((d) => (
            <button key={d.id} onClick={() => setSel(d)} className="card p-3 w-full text-left">
              <div className="flex justify-between">
                <span className="font-semibold">#{d.id} · {d.vehicle_type}</span>
                <StatusBadge status={d.status} />
              </div>
              <p className="text-xs text-[var(--muted)] line-clamp-2">
                {d.pickup_address} → {d.dest_address}
              </p>
              <p className="text-xs mt-1">
                {kes(d.fare)} · {d.customer?.full_name} · {d.partner?.full_name || 'unassigned'} · {formatWhen(d.created_at)}
              </p>
            </button>
          ))}
        </div>
        <div>
          {sel ? (
            <>
              <MapView
                pickup={{ lat: Number(sel.pickup_lat), lng: Number(sel.pickup_lng) }}
                dest={{ lat: Number(sel.dest_lat), lng: Number(sel.dest_lng) }}
                rider={
                  sel.partner_info?.current_lat
                    ? {
                        lat: Number(sel.partner_info.current_lat),
                        lng: Number(sel.partner_info.current_lng),
                        label: sel.partner?.full_name || 'Rider',
                      }
                    : null
                }
                follow={
                  sel.partner_info?.current_lat
                    ? { lat: Number(sel.partner_info.current_lat), lng: Number(sel.partner_info.current_lng) }
                    : null
                }
                riders={fleet.map((r) => ({
                  id: r.user_id,
                  lat: r.lat,
                  lng: r.lng,
                  label: r.full_name.split(' ')[0],
                }))}
                interactive={false}
                height="360px"
              />
              <div className="card p-4 mt-3 text-sm space-y-1">
                <p>Goods: {sel.goods_desc}</p>
                <p>Pay: {sel.payment_status} · {sel.payment_method || '—'}</p>
                <p>Commission {kes(sel.commission)} · Partner {kes(sel.partner_earning)}</p>
                {sel.status !== 'cancelled' && sel.status !== 'completed' && (
                  <button
                    className="btn-ghost mt-2"
                    onClick={async () => {
                      await api('/api/deliveries', { method: 'PUT', body: JSON.stringify({ id: sel.id, action: 'cancel', cancel_reason: 'Cancelled by ops' }) });
                      load();
                      setSel(null);
                    }}
                  >
                    Force cancel
                  </button>
                )}
              </div>
            </>
          ) : (
            <div className="card p-10 text-center text-[var(--muted)]">Select a delivery to track</div>
          )}
        </div>
      </div>
    </Shell>
  );
}
