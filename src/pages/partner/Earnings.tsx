import { useEffect, useState } from 'react';
import Shell, { partnerNav } from '../../components/Shell';
import { api, kes, formatWhen } from '../../lib/api';
import type { Payout, Wallet } from '../../lib/types';

interface Ledger {
  id: number;
  type: string;
  amount: number;
  note: string;
  created_at: string;
}

export default function Earnings() {
  const [wallet, setWallet] = useState<Wallet | null>(null);
  const [payouts, setPayouts] = useState<Payout[]>([]);
  const [ledger, setLedger] = useState<Ledger[]>([]);
  const [amount, setAmount] = useState(500);
  const [phone, setPhone] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const load = async () => {
    const r = await api<{ wallet: Wallet; payouts: Payout[]; ledger: Ledger[] }>('/api/wallet');
    setWallet(r.wallet);
    setPayouts(r.payouts);
    setLedger(r.ledger);
  };
  useEffect(() => {
    load().catch((e) => setErr(e.message));
  }, []);

  return (
    <Shell items={partnerNav}>
      <h1 className="font-display text-3xl mb-6">Earnings</h1>
      <div className="grid md:grid-cols-3 gap-4 mb-6">
        <div className="card p-5">
          <p className="text-xs uppercase tracking-wider text-[var(--muted)]">Available</p>
          <p className="font-display text-3xl">{kes(wallet?.balance || 0)}</p>
        </div>
        <div className="card p-5">
          <p className="text-xs uppercase tracking-wider text-[var(--muted)]">Pending payout</p>
          <p className="font-display text-3xl">{kes(wallet?.pending || 0)}</p>
        </div>
        <div className="card p-5">
          <p className="text-xs uppercase tracking-wider text-[var(--muted)]">Lifetime</p>
          <p className="font-display text-3xl">{kes(wallet?.lifetime_earned || 0)}</p>
        </div>
      </div>

      <div className="card p-5 mb-6 space-y-3 max-w-md">
        <h2 className="font-semibold">Withdraw to M-Pesa</h2>
        <p className="text-sm text-[var(--muted)]">
          15% ChapChap commission is already deducted from every completed job. Withdraw the remaining 85% to your M-Pesa. Admin confirms the transfer.
        </p>
        <input className="field" type="number" min={100} value={amount} onChange={(e) => setAmount(Number(e.target.value))} />
        <input className="field" placeholder="M-Pesa number" value={phone} onChange={(e) => setPhone(e.target.value)} />
        <button
          className="btn-primary"
          onClick={async () => {
            setErr('');
            try {
              await api('/api/wallet', { method: 'POST', body: JSON.stringify({ amount, phone }) });
              setMsg('Payout requested');
              load();
            } catch (e) {
              setErr((e as Error).message);
            }
          }}
        >
          Request payout
        </button>
        {msg && <p className="text-sm text-emerald-600">{msg}</p>}
        {err && <p className="text-sm text-rose-600">{err}</p>}
      </div>

      <h2 className="font-display text-xl mb-3">Payouts</h2>
      <div className="space-y-2 mb-8">
        {payouts.map((p) => (
          <div key={p.id} className="card p-3 flex justify-between text-sm">
            <span>
              {formatWhen(p.created_at)} · {p.phone} · {p.status}
            </span>
            <span className="font-semibold">{kes(p.amount)}</span>
          </div>
        ))}
        {payouts.length === 0 && <p className="text-sm text-[var(--muted)]">No payouts yet.</p>}
      </div>

      <h2 className="font-display text-xl mb-3">Ledger</h2>
      <div className="space-y-2">
        {ledger.map((l) => (
          <div key={l.id} className="flex justify-between text-sm border-b border-[var(--line)] py-2">
            <span>
              {l.note} · {formatWhen(l.created_at)}
            </span>
            <span className={Number(l.amount) < 0 ? 'text-rose-600' : 'text-emerald-600'}>{kes(l.amount)}</span>
          </div>
        ))}
      </div>
    </Shell>
  );
}
