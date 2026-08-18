import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Shell, { customerNav } from '../../components/Shell';
import StatusBadge from '../../components/StatusBadge';
import { api, kes, formatWhen } from '../../lib/api';
import type { Delivery } from '../../lib/types';

export default function History() {
  const nav = useNavigate();
  const [rows, setRows] = useState<Delivery[] | null>(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    api<Delivery[]>('/api/deliveries')
      .then(setRows)
      .catch((e) => setErr(e.message));
  }, []);

  return (
    <Shell items={customerNav}>
      <h1 className="font-display text-3xl mb-4">Your deliveries</h1>
      {err && <p className="text-rose-600 text-sm">{err}</p>}
      {!rows && <p className="text-[var(--muted)]">Loading…</p>}
      {rows && rows.length === 0 && (
        <div className="card p-10 text-center">
          <p className="font-display text-2xl mb-2">No trips yet</p>
          <p className="text-[var(--muted)] mb-4">Send your first parcel across Mombasa.</p>
          <Link to="/app" className="btn-primary">
            Book now
          </Link>
        </div>
      )}
      <div className="space-y-3">
        {rows?.map((d) => (
          <div key={d.id} className="card p-4 flex flex-col sm:flex-row sm:items-center gap-3">
            <Link to={`/app/track/${d.id}`} className="flex-1">
              <p className="font-semibold">#{d.id} · {d.goods_desc}</p>
              <p className="text-sm text-[var(--muted)] line-clamp-1">
                {d.pickup_address} → {d.dest_address}
              </p>
              <p className="text-xs text-[var(--muted)] mt-1">{formatWhen(d.created_at)} · {d.vehicle_type}</p>
            </Link>
            <div className="text-right space-y-2">
              <p className="font-display text-xl">{kes(d.fare)}</p>
              <StatusBadge status={d.status} />
              <div className="flex sm:justify-end gap-2">
                <button className="text-xs text-[var(--coral)]" onClick={() => nav(`/app?repeat=${d.id}`)}>
                  Repeat
                </button>
                <Link to={`/app/receipt/${d.id}`} className="text-xs text-[var(--muted)]">
                  Receipt
                </Link>
              </div>
            </div>
          </div>
        ))}
      </div>
    </Shell>
  );
}
