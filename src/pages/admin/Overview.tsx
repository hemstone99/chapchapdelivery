import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Activity, Bike, Package, ShieldAlert, Users, Wallet } from 'lucide-react';
import Shell, { adminNav } from '../../components/Shell';
import { api, kes } from '../../lib/api';

interface Stats {
  customers: number;
  partners: number;
  pending_partners: number;
  online_partners: number;
  deliveries: number;
  active: number;
  completed: number;
  cancelled: number;
  revenue: number;
  commission: number;
  partner_payouts_pending: number;
  open_complaints: number;
  byStatus: Record<string, number>;
  byVehicle: Record<string, number>;
  series: { date: string; count: number; revenue: number }[];
  recent: { id: number; status: string; fare: number; pickup_address: string; dest_address: string }[];
}

export default function Overview() {
  const [s, setS] = useState<Stats | null>(null);
  const [err, setErr] = useState('');
  useEffect(() => {
    api<Stats>('/api/admin')
      .then(setS)
      .catch((e) => setErr(e.message));
  }, []);

  if (!s) {
    return (
      <Shell items={adminNav}>
        <p>{err || 'Loading analytics…'}</p>
      </Shell>
    );
  }

  const max = Math.max(1, ...s.series.map((x) => x.count));

  return (
    <Shell items={adminNav}>
      <div className="flex items-end justify-between mb-6">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-[var(--coral)] font-semibold">Control room</p>
          <h1 className="font-display text-3xl">Mombasa operations</h1>
        </div>
        <Link to="/admin/partners" className="btn-primary">
          Review partners ({s.pending_partners})
        </Link>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        <Kpi icon={<Wallet size={16} />} label="Gross revenue" value={kes(s.revenue)} />
        <Kpi icon={<Activity size={16} />} label="Commission 15%" value={kes(s.commission)} />
        <Kpi icon={<Package size={16} />} label="Active jobs" value={String(s.active)} />
        <Kpi icon={<Bike size={16} />} label="Riders online" value={String(s.online_partners)} />
        <Kpi icon={<Users size={16} />} label="Customers" value={String(s.customers)} />
        <Kpi icon={<Users size={16} />} label="Partners" value={String(s.partners)} />
        <Kpi icon={<ShieldAlert size={16} />} label="Open complaints" value={String(s.open_complaints)} />
        <Kpi icon={<Wallet size={16} />} label="Payouts pending" value={String(s.partner_payouts_pending)} />
      </div>

      <div className="grid lg:grid-cols-3 gap-4">
        <div className="card p-5 lg:col-span-2">
          <h2 className="font-semibold mb-4">Volume · last 14 days</h2>
          <div className="flex items-end gap-1 h-40">
            {s.series.map((d) => (
              <div key={d.date} className="flex-1 flex flex-col items-center gap-1">
                <div
                  className="w-full rounded-t-md bg-[var(--coral)]"
                  style={{ height: `${(d.count / max) * 100}%`, minHeight: d.count ? 6 : 2 }}
                  title={`${d.date}: ${d.count}`}
                />
                <span className="text-[9px] text-[var(--muted)]">{d.date.slice(5)}</span>
              </div>
            ))}
            {s.series.length === 0 && <p className="text-sm text-[var(--muted)]">No data yet</p>}
          </div>
        </div>
        <div className="card p-5">
          <h2 className="font-semibold mb-3">By vehicle</h2>
          {Object.entries(s.byVehicle).map(([k, v]) => (
            <div key={k} className="flex justify-between text-sm py-1">
              <span className="capitalize">{k}</span>
              <span className="font-semibold">{v}</span>
            </div>
          ))}
          <h2 className="font-semibold mt-4 mb-3">By status</h2>
          {Object.entries(s.byStatus).map(([k, v]) => (
            <div key={k} className="flex justify-between text-sm py-1">
              <span className="capitalize">{k.replace('_', ' ')}</span>
              <span className="font-semibold">{v}</span>
            </div>
          ))}
        </div>
      </div>

      <h2 className="font-display text-xl mt-8 mb-3">Latest deliveries</h2>
      <div className="space-y-2">
        {s.recent.map((d) => (
          <Link key={d.id} to="/admin/deliveries" className="card p-3 flex justify-between text-sm">
            <span className="line-clamp-1">
              #{d.id} · {d.pickup_address} → {d.dest_address}
            </span>
            <span>
              {kes(d.fare)} · {d.status}
            </span>
          </Link>
        ))}
      </div>
    </Shell>
  );
}

function Kpi({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="card p-4">
      <div className="flex items-center gap-2 text-[var(--muted)] text-xs uppercase tracking-wider mb-1">
        {icon} {label}
      </div>
      <p className="font-display text-2xl">{value}</p>
    </div>
  );
}
