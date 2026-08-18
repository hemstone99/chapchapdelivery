import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Shell, { partnerNav } from '../../components/Shell';
import StatusBadge from '../../components/StatusBadge';
import { api, kes, formatWhen } from '../../lib/api';
import type { Delivery } from '../../lib/types';

export default function PartnerHistory() {
  const [rows, setRows] = useState<Delivery[] | null>(null);
  useEffect(() => {
    api<Delivery[]>('/api/deliveries').then(setRows).catch(() => setRows([]));
  }, []);
  return (
    <Shell items={partnerNav}>
      <h1 className="font-display text-3xl mb-4">Trip history</h1>
      <div className="space-y-3">
        {rows?.map((d) => (
          <Link key={d.id} to={`/partner/job/${d.id}`} className="card p-4 flex justify-between">
            <div>
              <p className="font-semibold">#{d.id} · {d.goods_desc}</p>
              <p className="text-sm text-[var(--muted)] line-clamp-1">
                {d.pickup_address} → {d.dest_address}
              </p>
              <p className="text-xs text-[var(--muted)]">{formatWhen(d.created_at)}</p>
            </div>
            <div className="text-right">
              <p className="font-display">{kes(d.partner_earning)}</p>
              <StatusBadge status={d.status} />
            </div>
          </Link>
        ))}
        {rows?.length === 0 && <p className="text-[var(--muted)]">No completed jobs yet.</p>}
      </div>
    </Shell>
  );
}
