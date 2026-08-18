import { useEffect, useState } from 'react';
import Shell, { adminNav } from '../../components/Shell';
import { api, kes, formatWhen } from '../../lib/api';

interface Audit {
  id: number;
  user_id: string | null;
  action: string;
  entity: string;
  entity_id: string | null;
  created_at: string;
}

interface Refund {
  id: number;
  delivery_id: number;
  amount: number;
  reason: string;
  status: string;
  created_at: string;
}

interface MpesaStatus {
  ready: boolean;
  missing: string[];
  host: string;
  env?: string;
  shortcode?: string;
  shortcode_set: boolean;
  passkey_set: boolean;
  consumer_set: boolean;
}

export default function Reports() {
  const [logs, setLogs] = useState<Audit[]>([]);
  const [refunds, setRefunds] = useState<Refund[]>([]);
  const [notes, setNotes] = useState('');
  const [mpesa, setMpesa] = useState<MpesaStatus | null>(null);
  const [shortcode, setShortcode] = useState('');
  const [passkey, setPasskey] = useState('');
  const [env, setEnv] = useState('sandbox');
  const [saved, setSaved] = useState('');

  const load = () => {
    api<Audit[]>('/api/audit').then(setLogs).catch(() => setLogs([]));
    api<Refund[]>('/api/refunds').then(setRefunds).catch(() => setRefunds([]));
    api<MpesaStatus>('/api/mpesa-status').then(setMpesa).catch(() => setMpesa(null));
  };
  useEffect(load, []);

  return (
    <Shell items={adminNav}>
      <h1 className="font-display text-3xl mb-2">Reports & settings</h1>
      <p className="text-[var(--muted)] mb-6">Audit trail, refunds, and M-Pesa configuration.</p>

      {mpesa && (
        <div className={`card p-4 mb-6 text-sm ${mpesa.ready ? 'border-emerald-400' : 'border-amber-400'}`}>
          <p className="font-semibold mb-1">M-Pesa Daraja · {mpesa.host}</p>
          <p>Consumer key: {mpesa.consumer_set ? 'set' : 'missing'}</p>
          <p>Shortcode: {mpesa.shortcode_set ? 'set' : 'missing'}</p>
          <p>Passkey: {mpesa.passkey_set ? 'set' : 'missing'}</p>
          {!mpesa.ready && (
            <p className="mt-2 text-amber-700 dark:text-amber-300">
              Add {mpesa.missing.join(', ')} in the Secrets tab to enable live STK Push.
            </p>
          )}
          {mpesa.ready && (
            <p className="mt-2 text-emerald-700 dark:text-emerald-300">
              STK Push is live ({mpesa.env || 'sandbox'} · till/paybill {mpesa.shortcode}). Payments verify via Daraja callback and query. 15% commission is reserved on every successful payment.
            </p>
          )}
          <div className="grid sm:grid-cols-3 gap-2 mt-4">
            <input className="field" placeholder="Shortcode / till" value={shortcode} onChange={(e) => setShortcode(e.target.value)} />
            <input className="field" placeholder="Passkey" value={passkey} onChange={(e) => setPasskey(e.target.value)} />
            <select className="field" value={env} onChange={(e) => setEnv(e.target.value)}>
              <option value="sandbox">Sandbox</option>
              <option value="production">Production</option>
            </select>
          </div>
          <button
            className="btn-primary mt-3"
            onClick={async () => {
              await api('/api/settings', {
                method: 'PUT',
                body: JSON.stringify({ mpesa_shortcode: shortcode, mpesa_passkey: passkey, mpesa_env: env }),
              });
              setSaved('M-Pesa settings saved');
              load();
            }}
          >
            Save M-Pesa settings
          </button>
          {saved && <p className="text-emerald-600 text-xs mt-2">{saved}</p>}
        </div>
      )}

      <h2 className="font-display text-xl mb-3">Refund queue</h2>
      <div className="space-y-2 mb-8">
        {refunds.map((r) => (
          <div key={r.id} className="card p-3 flex flex-wrap items-center justify-between gap-2">
            <div className="text-sm">
              <p className="font-semibold">#{r.delivery_id} · {kes(r.amount)} · {r.status}</p>
              <p className="text-[var(--muted)]">{r.reason} · {formatWhen(r.created_at)}</p>
            </div>
            {r.status === 'pending' && (
              <div className="flex gap-2">
                <input className="field w-40" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Notes" />
                <button
                  className="btn-primary"
                  onClick={async () => {
                    await api('/api/refunds', { method: 'PUT', body: JSON.stringify({ id: r.id, status: 'approved', admin_notes: notes }) });
                    load();
                  }}
                >
                  Approve
                </button>
                <button
                  className="btn-ghost"
                  onClick={async () => {
                    await api('/api/refunds', { method: 'PUT', body: JSON.stringify({ id: r.id, status: 'rejected', admin_notes: notes }) });
                    load();
                  }}
                >
                  Reject
                </button>
              </div>
            )}
          </div>
        ))}
        {refunds.length === 0 && <p className="text-sm text-[var(--muted)]">No refund requests.</p>}
      </div>

      <h2 className="font-display text-xl mb-3">Audit log</h2>
      <div className="overflow-auto card">
        <table className="w-full text-sm">
          <thead className="text-left text-[var(--muted)]">
            <tr>
              <th className="p-3">When</th>
              <th>Action</th>
              <th>Entity</th>
              <th>ID</th>
            </tr>
          </thead>
          <tbody>
            {logs.map((l) => (
              <tr key={l.id} className="border-t border-[var(--line)]">
                <td className="p-3">{formatWhen(l.created_at)}</td>
                <td>{l.action}</td>
                <td>{l.entity}</td>
                <td>{l.entity_id}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {logs.length === 0 && <p className="p-4 text-sm text-[var(--muted)]">No audit events yet.</p>}
      </div>
    </Shell>
  );
}
