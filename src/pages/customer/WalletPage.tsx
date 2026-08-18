import { useEffect, useState } from 'react';
import Shell, { customerNav } from '../../components/Shell';
import { api, kes, formatWhen } from '../../lib/api';
import type { Payment } from '../../lib/types';

export default function WalletPage() {
  const [rows, setRows] = useState<Payment[] | null>(null);
  useEffect(() => {
    const load = () => api<Payment[]>('/api/payments').then(setRows).catch(() => setRows([]));
    load();
    const t = setInterval(load, 8000);
    return () => clearInterval(t);
  }, []);
  return (
    <Shell items={customerNav}>
      <h1 className="font-display text-3xl mb-2">Payments</h1>
      <p className="text-[var(--muted)] mb-6">Live M-Pesa STK receipts. Confirmed payments show the Safaricom reference.</p>
      {!rows && <p>Loading…</p>}
      <div className="space-y-2">
        {rows?.map((p) => (
          <div key={p.id} className="card p-4 flex items-center justify-between">
            <div>
              <p className="font-medium">#{p.delivery_id} · {p.method.toUpperCase()}</p>
              <p className="text-xs text-[var(--muted)]">
                {formatWhen(p.created_at)} · {p.mpesa_ref || p.phone} · {p.status}
              </p>
            </div>
            <p className="font-display text-xl">{kes(p.amount)}</p>
          </div>
        ))}
        {rows?.length === 0 && <p className="text-[var(--muted)]">No payments yet.</p>}
      </div>
    </Shell>
  );
}
