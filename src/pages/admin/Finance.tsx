import { useEffect, useState } from 'react';
import Shell, { adminNav } from '../../components/Shell';
import { api, kes, formatWhen } from '../../lib/api';
import type { Complaint, Payment, Payout, Profile } from '../../lib/types';

export default function Finance() {
  const [pays, setPays] = useState<Payment[]>([]);
  const [payouts, setPayouts] = useState<Payout[]>([]);
  const [users, setUsers] = useState<Profile[]>([]);
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [resp, setResp] = useState('');

  const load = () => {
    api<Payment[]>('/api/payments').then(setPays).catch(() => {});
    api<Payout[]>('/api/payouts').then(setPayouts).catch(() => {});
    api<Profile[]>('/api/users').then(setUsers).catch(() => {});
    api<Complaint[]>('/api/complaints').then(setComplaints).catch(() => {});
  };
  useEffect(load, []);

  const decide = async (id: number, status: string) => {
    await api('/api/wallet', { method: 'PUT', body: JSON.stringify({ id, status }) });
    load();
  };

  return (
    <Shell items={adminNav}>
      <h1 className="font-display text-3xl mb-6">Finance & support</h1>

      <h2 className="font-display text-xl mb-3">Payout requests</h2>
      <div className="space-y-2 mb-8">
        {payouts.map((p) => (
          <div key={p.id} className="card p-3 flex flex-wrap items-center justify-between gap-2">
            <div className="text-sm">
              <p className="font-semibold">{p.profile?.full_name || p.user_id}</p>
              <p className="text-[var(--muted)]">
                {kes(p.amount)} → {p.phone} · {p.status} · {formatWhen(p.created_at)}
              </p>
            </div>
            {p.status === 'pending' && (
              <div className="flex gap-2">
                <button className="btn-primary" onClick={() => decide(p.id, 'approved')}>Approve</button>
                <button className="btn-ghost" onClick={() => decide(p.id, 'rejected')}>Reject</button>
              </div>
            )}
          </div>
        ))}
        {payouts.length === 0 && <p className="text-sm text-[var(--muted)]">No payouts.</p>}
      </div>

      <h2 className="font-display text-xl mb-3">Payments</h2>
      <div className="overflow-auto mb-8">
        <table className="w-full text-sm">
          <thead className="text-left text-[var(--muted)]">
            <tr>
              <th className="py-2">When</th>
              <th>Order</th>
              <th>Method</th>
              <th>Ref</th>
              <th>Status</th>
              <th>Amount</th>
              <th>15% fee</th>
              <th>Partner 85%</th>
            </tr>
          </thead>
          <tbody>
            {pays.map((p) => (
              <tr key={p.id} className="border-t border-[var(--line)]">
                <td className="py-2">{formatWhen(p.created_at)}</td>
                <td>#{p.delivery_id}</td>
                <td>{p.method}</td>
                <td>{p.mpesa_ref || '—'}</td>
                <td>{p.status}</td>
                <td>{kes(p.amount)}</td>
                <td>{p.status === 'paid' ? kes(Math.round(Number(p.amount) * 0.15)) : '—'}</td>
                <td>{p.status === 'paid' ? kes(Number(p.amount) - Math.round(Number(p.amount) * 0.15)) : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2 className="font-display text-xl mb-3">Customers</h2>
      <div className="grid md:grid-cols-2 gap-2 mb-8">
        {users.filter((u) => u.role !== 'admin').map((u) => (
          <div key={u.id} className="card p-3 text-sm flex justify-between">
            <div>
              <p className="font-semibold">{u.full_name}</p>
              <p className="text-[var(--muted)]">
                {u.email} · {u.phone} · {u.role}
              </p>
            </div>
            <button
              className="text-xs"
              onClick={async () => {
                await api('/api/users', {
                  method: 'PUT',
                  body: JSON.stringify({ id: u.id, status: u.status === 'active' ? 'suspended' : 'active' }),
                });
                load();
              }}
            >
              {u.status}
            </button>
          </div>
        ))}
      </div>

      <h2 className="font-display text-xl mb-3">Complaints</h2>
      <div className="space-y-2">
        {complaints.map((c) => (
          <div key={c.id} className="card p-3 space-y-2">
            <p className="font-semibold">
              {c.subject} · {c.profile?.full_name} · {c.status}
            </p>
            <p className="text-sm text-[var(--muted)]">{c.message}</p>
            {c.status === 'open' && (
              <div className="flex gap-2">
                <input className="field" value={resp} onChange={(e) => setResp(e.target.value)} placeholder="Reply" />
                <button
                  className="btn-primary"
                  onClick={async () => {
                    await api('/api/complaints', {
                      method: 'PUT',
                      body: JSON.stringify({ id: c.id, status: 'resolved', admin_response: resp }),
                    });
                    setResp('');
                    load();
                  }}
                >
                  Resolve
                </button>
              </div>
            )}
            {c.admin_response && <p className="text-sm">Reply: {c.admin_response}</p>}
          </div>
        ))}
      </div>
    </Shell>
  );
}
