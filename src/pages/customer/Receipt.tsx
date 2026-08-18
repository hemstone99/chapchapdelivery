import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Printer } from 'lucide-react';
import Shell, { customerNav } from '../../components/Shell';
import StatusBadge from '../../components/StatusBadge';
import { api, kes, formatWhen } from '../../lib/api';
import type { Delivery, Payment } from '../../lib/types';

interface Proof {
  id: number;
  photo_url: string | null;
  signature: string | null;
  receiver_name: string | null;
}

export default function Receipt() {
  const { id } = useParams();
  const nav = useNavigate();
  const [d, setD] = useState<Delivery | null>(null);
  const [pays, setPays] = useState<Payment[]>([]);
  const [proof, setProof] = useState<Proof | null>(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    (async () => {
      try {
        const row = await api<Delivery>(`/api/deliveries?id=${id}`);
        setD(row);
        const [p, pr] = await Promise.all([
          api<Payment[]>(`/api/payments?delivery_id=${id}`).catch(() => []),
          api<Proof | null>(`/api/proof?delivery_id=${id}`).catch(() => null),
        ]);
        setPays(p);
        setProof(pr);
      } catch (e) {
        setErr((e as Error).message);
      }
    })();
  }, [id]);

  if (!d) {
    return (
      <Shell items={customerNav}>
        <p className="text-[var(--muted)]">{err || 'Loading receipt…'}</p>
      </Shell>
    );
  }

  const paid = pays.find((p) => p.status === 'paid') || pays[0];

  return (
    <Shell items={customerNav}>
      <div className="max-w-xl mx-auto">
        <div className="flex items-center justify-between mb-4 print:hidden">
          <h1 className="font-display text-3xl">Receipt #{d.id}</h1>
          <button className="btn-ghost" onClick={() => window.print()}>
            <Printer size={16} /> Print
          </button>
        </div>
        <div className="card p-6 space-y-3">
          <div className="flex items-center justify-between">
            <p className="font-display text-2xl">ChapChap</p>
            <StatusBadge status={d.status} />
          </div>
          <p className="text-xs text-[var(--muted)]">Mombasa County · KES receipt</p>
          <div className="h-px bg-[var(--line)]" />
          <p className="text-sm">
            <span className="text-[var(--muted)]">From</span>
            <br />
            {d.pickup_address}
          </p>
          <p className="text-sm">
            <span className="text-[var(--muted)]">To</span>
            <br />
            {d.dest_address}
          </p>
          <p className="text-sm text-[var(--muted)]">
            {d.goods_desc} · qty {d.quantity} · {d.weight_kg} kg · {d.vehicle_type} · {d.distance_km} km
          </p>
          <p className="text-sm">Rider: {d.partner?.full_name || '—'} · {d.partner_info?.vehicle_reg || ''}</p>
          <p className="text-sm">Booked {formatWhen(d.created_at)}</p>
          <div className="h-px bg-[var(--line)]" />
          <div className="flex justify-between text-sm">
            <span>Fare</span>
            <span>{kes(d.fare)}</span>
          </div>
          <div className="flex justify-between text-sm text-[var(--muted)]">
            <span>ChapChap commission (15%)</span>
            <span>{kes(d.commission)}</span>
          </div>
          <div className="flex justify-between text-sm text-[var(--muted)]">
            <span>Partner earning</span>
            <span>{kes(d.partner_earning)}</span>
          </div>
          <p className="font-display text-3xl text-[var(--coral)]">{kes(d.fare)}</p>
          <p className="text-sm">
            Payment: {d.payment_status} · {d.payment_method || '—'} {paid?.mpesa_ref ? `· ${paid.mpesa_ref}` : ''}
          </p>
          {proof?.photo_url && <img src={proof.photo_url} alt="Proof of delivery" className="rounded-2xl max-h-48 object-cover" />}
          {proof?.signature && (
            <div>
              <p className="text-xs text-[var(--muted)] mb-1">Receiver signature {proof.receiver_name ? `· ${proof.receiver_name}` : ''}</p>
              <img src={proof.signature} alt="Signature" className="h-20 bg-white rounded-xl border border-[var(--line)]" />
            </div>
          )}
        </div>
        <div className="flex flex-wrap gap-2 mt-4 print:hidden">
          <button
            className="btn-primary"
            onClick={() => nav(`/app?repeat=${d.id}`)}
          >
            Repeat this delivery
          </button>
          <Link to={`/app/track/${d.id}`} className="btn-ghost">
            Track / rate
          </Link>
        </div>
      </div>
    </Shell>
  );
}
