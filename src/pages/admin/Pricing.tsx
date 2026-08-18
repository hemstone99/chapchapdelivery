import { useEffect, useState } from 'react';
import Shell, { adminNav } from '../../components/Shell';
import { api } from '../../lib/api';
import type { Discount, PeakWindow, PricingRule, Zone } from '../../lib/types';

interface Bundle {
  rules: PricingRule[];
  zones: Zone[];
  peaks: PeakWindow[];
  discounts: Discount[];
}

export default function PricingAdmin() {
  const [data, setData] = useState<Bundle | null>(null);
  const [msg, setMsg] = useState('');

  const load = () => api<Bundle>('/api/pricing').then(setData);
  useEffect(() => {
    load().catch(() => {});
  }, []);

  const saveRule = async (r: PricingRule) => {
    await api('/api/pricing', { method: 'PUT', body: JSON.stringify({ table: 'pricing_rules', id: r.id, row: r }) });
    setMsg('Pricing saved');
    load();
  };

  if (!data) {
    return (
      <Shell items={adminNav}>
        <p>Loading pricing…</p>
      </Shell>
    );
  }

  return (
    <Shell items={adminNav}>
      <h1 className="font-display text-3xl mb-2">Pricing & zones</h1>
      <p className="text-[var(--muted)] mb-6">All amounts in KES. Commission is applied automatically at 15% unless you change it.</p>
      {msg && <p className="text-sm text-emerald-600 mb-3">{msg}</p>}

      <div className="space-y-4 mb-10">
        {data.rules.map((r) => (
          <RuleEditor key={r.id} rule={r} onSave={saveRule} />
        ))}
      </div>

      <h2 className="font-display text-xl mb-3">Zones</h2>
      <div className="space-y-2 mb-4">
        {data.zones.map((z) => (
          <div key={z.id} className="card p-3 flex flex-wrap gap-2 items-center text-sm">
            <span className="font-semibold w-40">{z.name}</span>
            <span>surcharge {z.surcharge}</span>
            <span>radius {z.radius_km} km</span>
            <button
              className="ml-auto text-xs"
              onClick={async () => {
                await api('/api/pricing', {
                  method: 'PUT',
                  body: JSON.stringify({ table: 'zones', id: z.id, row: { is_active: !z.is_active } }),
                });
                load();
              }}
            >
              {z.is_active ? 'On' : 'Off'}
            </button>
          </div>
        ))}
      </div>
      <NewZone onDone={load} />

      <h2 className="font-display text-xl mt-8 mb-3">Peak windows</h2>
      {data.peaks.map((p) => (
        <div key={p.id} className="card p-3 mb-2 flex flex-wrap gap-3 text-sm items-center">
          <span className="font-semibold">{p.name}</span>
          <span>
            {p.start_hour}:00–{p.end_hour}:00 ×{p.multiplier}
          </span>
          <button
            className="ml-auto text-xs"
            onClick={async () => {
              await api('/api/pricing', {
                method: 'PUT',
                body: JSON.stringify({ table: 'peak_windows', id: p.id, row: { is_active: !p.is_active } }),
              });
              load();
            }}
          >
            {p.is_active ? 'On' : 'Off'}
          </button>
        </div>
      ))}
      <NewPeak onDone={load} />

      <h2 className="font-display text-xl mt-8 mb-3">Discounts</h2>
      {data.discounts.map((d) => (
        <div key={d.id} className="card p-3 mb-2 flex justify-between text-sm">
          <span>
            <strong>{d.code}</strong> · {d.percent}% off, max {d.max_amount} · {d.description}
          </span>
          <button
            onClick={async () => {
              await api('/api/pricing', {
                method: 'PUT',
                body: JSON.stringify({ table: 'discounts', id: d.id, row: { is_active: !d.is_active } }),
              });
              load();
            }}
          >
            {d.is_active ? 'Active' : 'Off'}
          </button>
        </div>
      ))}
      <NewDiscount onDone={load} />
    </Shell>
  );
}

function RuleEditor({ rule, onSave }: { rule: PricingRule; onSave: (r: PricingRule) => void }) {
  const [r, setR] = useState(rule);
  useEffect(() => setR(rule), [rule]);
  const set = (k: keyof PricingRule, v: number | boolean) => setR({ ...r, [k]: v });
  return (
    <div className="card p-5">
      <div className="flex items-center justify-between mb-3">
        <h3 className="font-display text-xl capitalize">{r.vehicle_type}</h3>
        <button className="btn-primary" onClick={() => onSave(r)}>
          Save
        </button>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
        {(
          [
            ['base_fare', 'Base fare'],
            ['price_per_km', 'KES / km'],
            ['weight_per_kg', 'KES / extra kg'],
            ['weight_free_kg', 'Free kg'],
            ['min_fare', 'Minimum'],
            ['waiting_per_min', 'Waiting / min'],
            ['peak_multiplier', 'Peak ×'],
            ['cancellation_fee', 'Cancel fee'],
            ['commission_pct', 'Commission %'],
          ] as [keyof PricingRule, string][]
        ).map(([k, label]) => (
          <label key={k} className="text-xs text-[var(--muted)]">
            {label}
            <input
              className="field mt-1"
              type="number"
              step="0.1"
              value={Number(r[k])}
              onChange={(e) => set(k, Number(e.target.value))}
            />
          </label>
        ))}
      </div>
    </div>
  );
}

function NewZone({ onDone }: { onDone: () => void }) {
  const [name, setName] = useState('Likoni');
  const [surcharge, setSurcharge] = useState(40);
  return (
    <div className="flex flex-wrap gap-2">
      <input className="field max-w-40" value={name} onChange={(e) => setName(e.target.value)} />
      <input className="field max-w-28" type="number" value={surcharge} onChange={(e) => setSurcharge(Number(e.target.value))} />
      <button
        className="btn-ghost"
        onClick={async () => {
          await api('/api/pricing', {
            method: 'POST',
            body: JSON.stringify({
              table: 'zones',
              row: { name, center_lat: -4.07, center_lng: 39.66, radius_km: 4, surcharge, is_active: true },
            }),
          });
          onDone();
        }}
      >
        Add zone
      </button>
    </div>
  );
}

function NewPeak({ onDone }: { onDone: () => void }) {
  const [name, setName] = useState('Lunch rush');
  return (
    <button
      className="btn-ghost mt-2"
      onClick={async () => {
        await api('/api/pricing', {
          method: 'POST',
          body: JSON.stringify({
            table: 'peak_windows',
            row: { name, start_hour: 12, end_hour: 14, days: '1,2,3,4,5', multiplier: 1.2, is_active: true },
          }),
        });
        onDone();
      }}
    >
      Add sample peak ({name})
    </button>
  );
}

function NewDiscount({ onDone }: { onDone: () => void }) {
  const [code, setCode] = useState('RAMADAN10');
  return (
    <div className="flex gap-2 mt-2">
      <input className="field max-w-40" value={code} onChange={(e) => setCode(e.target.value)} />
      <button
        className="btn-ghost"
        onClick={async () => {
          await api('/api/pricing', {
            method: 'POST',
            body: JSON.stringify({
              table: 'discounts',
              row: { code, description: 'Season promo', percent: 10, max_amount: 150, is_active: true },
            }),
          });
          onDone();
        }}
      >
        Add discount
      </button>
    </div>
  );
}
