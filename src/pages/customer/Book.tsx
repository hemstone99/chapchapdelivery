import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { BadgeCheck, Search, Sparkles } from 'lucide-react';
import Shell, { customerNav } from '../../components/Shell';
import MapView, { LandmarkChips } from '../../components/MapView';
import { api, kes, VEHICLES } from '../../lib/api';
import { useAuth } from '../../contexts/AuthContext';
import type { Delivery, LiveRider, Quote, SavedAddress, VehicleType } from '../../lib/types';

interface Pin {
  lat: number;
  lng: number;
  address: string;
}

export default function Book() {
  const { profile } = useAuth();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const [stepPin, setStepPin] = useState<'pickup' | 'dest'>('pickup');
  const [pickup, setPickup] = useState<Pin | null>(null);
  const [dest, setDest] = useState<Pin | null>(null);
  const [route, setRoute] = useState<[number, number][]>([]);
  const [q, setQ] = useState('');
  const [hits, setHits] = useState<{ address: string; lat: number; lng: number }[]>([]);
  const [addresses, setAddresses] = useState<SavedAddress[]>([]);
  const [vehicle, setVehicle] = useState<VehicleType>('boda');
  const [goods, setGoods] = useState('');
  const [qty, setQty] = useState(1);
  const [weight, setWeight] = useState(2);
  const [size, setSize] = useState('small');
  const [cPickup, setCPickup] = useState(profile?.phone || '');
  const [cDest, setCDest] = useState(profile?.phone || '');
  const [notes, setNotes] = useState('');
  const [code, setCode] = useState('');
  const [quote, setQuote] = useState<Quote | null>(null);
  const [quoting, setQuoting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [liveRiders, setLiveRiders] = useState<LiveRider[]>([]);
  const [pickedRider, setPickedRider] = useState<string | null>(null);

  useEffect(() => {
    api<SavedAddress[]>('/api/addresses').then(setAddresses).catch(() => {});
  }, []);

  useEffect(() => {
    const rid = params.get('repeat');
    if (!rid) return;
    api<Delivery>(`/api/deliveries?id=${rid}`)
      .then((d) => {
        setPickup({ lat: Number(d.pickup_lat), lng: Number(d.pickup_lng), address: d.pickup_address });
        setDest({ lat: Number(d.dest_lat), lng: Number(d.dest_lng), address: d.dest_address });
        setGoods(d.goods_desc);
        setQty(d.quantity || 1);
        setWeight(Number(d.weight_kg) || 2);
        setSize(d.size || 'small');
        setVehicle(d.vehicle_type);
        setCPickup(d.contact_pickup || '');
        setCDest(d.contact_dest || '');
        setNotes(d.special_instructions || '');
        setStepPin('dest');
      })
      .catch(() => {});
  }, [params]);

  useEffect(() => {
    let live = true;
    const loadRiders = async () => {
      try {
        const params = new URLSearchParams({ vehicle_type: vehicle });
        if (pickup) {
          params.set('lat', String(pickup.lat));
          params.set('lng', String(pickup.lng));
        }
        const list = await api<LiveRider[]>(`/api/riders?${params.toString()}`);
        if (live) setLiveRiders(list);
      } catch {
        /* keep last snapshot */
      }
    };
    loadRiders();
    const t = setInterval(loadRiders, 5000);
    return () => {
      live = false;
      clearInterval(t);
    };
  }, [vehicle, pickup?.lat, pickup?.lng]);

  useEffect(() => {
    setPickedRider(null);
  }, [vehicle]);

  useEffect(() => {
    setCPickup((p) => p || profile?.phone || '');
    setCDest((p) => p || profile?.phone || '');
  }, [profile?.phone]);

  const reverse = async (lat: number, lng: number) => {
    try {
      const r = await api<{ address: string }>(`/api/geo?lat=${lat}&lng=${lng}`);
      return r.address;
    } catch {
      return `${lat.toFixed(4)}, ${lng.toFixed(4)} · Mombasa`;
    }
  };

  const drop = async (lat: number, lng: number, name?: string) => {
    const address = name || (await reverse(lat, lng));
    if (stepPin === 'pickup') {
      setPickup({ lat, lng, address });
      setStepPin('dest');
    } else {
      setDest({ lat, lng, address });
    }
  };

  useEffect(() => {
    if (!pickup || !dest) return;
    let live = true;
    (async () => {
      try {
        const r = await api<{ distance_km: number; eta_mins: number; geometry: [number, number][] }>(
          `/api/geo?from=${pickup.lat},${pickup.lng}&to=${dest.lat},${dest.lng}`
        );
        if (!live) return;
        setRoute(r.geometry || []);
        setQuoting(true);
        const qq = await api<Quote>('/api/quote', {
          method: 'POST',
          body: JSON.stringify({
            pickup_lat: pickup.lat,
            pickup_lng: pickup.lng,
            dest_lat: dest.lat,
            dest_lng: dest.lng,
            vehicle_type: vehicle,
            weight_kg: weight,
            discount_code: code,
            distance_km: r.distance_km,
          }),
        });
        if (live) setQuote(qq);
      } catch (e) {
        if (live) setErr((e as Error).message);
      } finally {
        if (live) setQuoting(false);
      }
    })();
    return () => {
      live = false;
    };
  }, [pickup, dest, vehicle, weight, code]);

  const search = async () => {
    if (q.trim().length < 2) return;
    const r = await api<{ address: string; lat: number; lng: number }[]>(`/api/geo?q=${encodeURIComponent(q)}`);
    setHits(r);
  };

  const book = async () => {
    if (!pickup || !dest) return;
    if (!goods.trim()) {
      setErr('Describe the goods you are sending');
      return;
    }
    setBusy(true);
    setErr('');
    try {
      const d = await api<{ id: number }>('/api/deliveries', {
        method: 'POST',
        body: JSON.stringify({
          pickup_address: pickup.address,
          pickup_lat: pickup.lat,
          pickup_lng: pickup.lng,
          dest_address: dest.address,
          dest_lat: dest.lat,
          dest_lng: dest.lng,
          goods_desc: goods,
          quantity: qty,
          weight_kg: weight,
          size,
          contact_pickup: cPickup,
          contact_dest: cDest,
          special_instructions: notes,
          vehicle_type: vehicle,
          discount_code: code || undefined,
          distance_km: quote?.distance_km,
          preferred_partner_id: pickedRider || undefined,
        }),
      });
      nav(`/app/track/${d.id}`);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Shell items={customerNav}>
      <div className="grid lg:grid-cols-5 gap-6">
        <div className="lg:col-span-3 space-y-3">
          <div className="flex items-end justify-between">
            <div>
              <p className="text-xs uppercase tracking-[0.2em] text-[var(--coral)] font-semibold">New delivery</p>
              <h1 className="font-display text-3xl">Where to, {profile?.full_name?.split(' ')[0] || 'rafiki'}?</h1>
            </div>
            <div className="flex gap-2 text-xs">
              <button
                className={`px-3 py-1.5 rounded-full ${stepPin === 'pickup' ? 'bg-[var(--ocean)] text-white' : 'bg-[var(--card)] border border-[var(--line)]'}`}
                onClick={() => setStepPin('pickup')}
              >
                1 · Pickup
              </button>
              <button
                className={`px-3 py-1.5 rounded-full ${stepPin === 'dest' ? 'bg-[var(--coral)] text-white' : 'bg-[var(--card)] border border-[var(--line)]'}`}
                onClick={() => setStepPin('dest')}
              >
                2 · Drop-off
              </button>
            </div>
          </div>
          <div className="relative">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
            <input
              className="field pl-9"
              placeholder={`Search ${stepPin === 'pickup' ? 'pickup' : 'destination'} in Mombasa…`}
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), search())}
            />
          </div>
          {hits.length > 0 && (
            <div className="card divide-y divide-[var(--line)]">
              {hits.map((h) => (
                <button
                  key={h.address}
                  className="w-full text-left px-4 py-2 text-sm hover:bg-[var(--sand)] dark:hover:bg-white/5"
                  onClick={() => {
                    drop(h.lat, h.lng, h.address);
                    setHits([]);
                    setQ('');
                  }}
                >
                  {h.address}
                </button>
              ))}
            </div>
          )}
          <LandmarkChips onPick={(lat, lng, name) => drop(lat, lng, name)} />
          {addresses.length > 0 && (
            <div className="flex gap-2 overflow-x-auto no-scrollbar">
              {addresses.map((a) => (
                <button
                  key={a.id}
                  onClick={() => drop(Number(a.lat), Number(a.lng), a.address)}
                  className="shrink-0 px-3 py-1.5 rounded-full text-xs bg-[var(--ocean)] text-white"
                >
                  {a.label}
                </button>
              ))}
            </div>
          )}
          <MapView
            pickup={pickup ? { lat: pickup.lat, lng: pickup.lng, label: 'Pickup' } : null}
            dest={dest ? { lat: dest.lat, lng: dest.lng, label: 'Drop' } : null}
            riders={liveRiders.map((r) => ({
              id: r.user_id,
              lat: r.lat,
              lng: r.lng,
              label: `${r.full_name.split(' ')[0]} · ${r.distance_km != null ? `${r.distance_km} km` : r.vehicle_type}`,
              vehicle: r.vehicle_type,
            }))}
            selectedRiderId={pickedRider}
            onRiderClick={(id) => setPickedRider(id)}
            route={route}
            onPick={(lat, lng) => drop(lat, lng)}
            height="420px"
          />
          <p className="text-xs text-[var(--muted)]">
            {liveRiders.length} verified {vehicle} rider{liveRiders.length === 1 ? '' : 's'} online across Mombasa
            {pickup ? ' · sorted by distance to pickup' : ''}. Tap a pin to pick the closest.
          </p>
        </div>

        <motion.aside initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="lg:col-span-2 space-y-4">
          <div className="card p-4 space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">Route</p>
            <div className="text-sm">
              <p className="font-medium">A · {pickup?.address || 'Tap map for pickup'}</p>
              <p className="mt-2 font-medium">B · {dest?.address || 'Then drop-off'}</p>
            </div>
          </div>

          <div className="card p-4 space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">Vehicle</p>
            <div className="grid grid-cols-3 gap-2">
              {VEHICLES.map((v) => (
                <button
                  key={v.id}
                  onClick={() => setVehicle(v.id)}
                  className={`p-3 rounded-2xl border text-center ${
                    vehicle === v.id ? 'border-[var(--coral)] bg-[var(--coral)]/10' : 'border-[var(--line)]'
                  }`}
                >
                  <div className="text-2xl">{v.icon}</div>
                  <p className="text-xs font-semibold mt-1">{v.name}</p>
                </button>
              ))}
            </div>
          </div>

          <div className="card p-4 space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">Nearest riders</p>
              {pickedRider && (
                <button className="text-[11px] text-[var(--coral)]" onClick={() => setPickedRider(null)}>
                  Auto-match instead
                </button>
              )}
            </div>
            {liveRiders.length === 0 && (
              <p className="text-sm text-[var(--muted)]">No verified riders online for this vehicle yet. You can still book — we'll search.</p>
            )}
            <div className="space-y-2 max-h-52 overflow-auto">
              {liveRiders.slice(0, 6).map((r, i) => {
                const selected = pickedRider === r.user_id;
                return (
                  <button
                    key={r.user_id}
                    type="button"
                    onClick={() => setPickedRider(r.user_id)}
                    className={`w-full text-left p-3 rounded-2xl border flex items-center gap-3 ${
                      selected ? 'border-[var(--coral)] bg-[var(--coral)]/10' : 'border-[var(--line)]'
                    }`}
                  >
                    <div className="h-10 w-10 rounded-full bg-[var(--ocean)] text-white grid place-items-center font-semibold shrink-0">
                      {r.full_name[0]}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-sm flex items-center gap-1">
                        {r.full_name}
                        <BadgeCheck size={13} className="text-emerald-500" />
                        {i === 0 && pickup && (
                          <span className="text-[10px] uppercase tracking-wider text-[var(--coral)]">Closest</span>
                        )}
                      </p>
                      <p className="text-[11px] text-[var(--muted)] truncate">
                        {r.vehicle_reg} · ★ {r.rating_avg || '—'} · {r.total_deliveries} trips
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-sm font-semibold">{r.distance_km != null ? `${r.distance_km} km` : '—'}</p>
                      <p className="text-[11px] text-[var(--muted)]">{r.eta_mins != null ? `~${r.eta_mins} min` : ''}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="card p-4 space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">Goods</p>
            <input className="field" value={goods} onChange={(e) => setGoods(e.target.value)} placeholder="What are we moving?" />
            <div className="grid grid-cols-3 gap-2">
              <label className="text-xs text-[var(--muted)]">
                Qty
                <input className="field mt-1" type="number" min={1} value={qty} onChange={(e) => setQty(Number(e.target.value))} />
              </label>
              <label className="text-xs text-[var(--muted)]">
                Weight kg
                <input className="field mt-1" type="number" min={0.5} step={0.5} value={weight} onChange={(e) => setWeight(Number(e.target.value))} />
              </label>
              <label className="text-xs text-[var(--muted)]">
                Size
                <select className="field mt-1" value={size} onChange={(e) => setSize(e.target.value)}>
                  <option value="small">Small</option>
                  <option value="medium">Medium</option>
                  <option value="large">Large</option>
                </select>
              </label>
            </div>
            <input className="field" placeholder="Pickup contact" value={cPickup} onChange={(e) => setCPickup(e.target.value)} />
            <input className="field" placeholder="Receiver contact" value={cDest} onChange={(e) => setCDest(e.target.value)} />
            <textarea className="field min-h-20" placeholder="Special instructions (gate code, call on arrival…)" value={notes} onChange={(e) => setNotes(e.target.value)} />
            <input className="field" placeholder="Promo code" value={code} onChange={(e) => setCode(e.target.value)} />
          </div>

          <div className="card p-4">
            <div className="flex items-center justify-between mb-2">
              <p className="font-display text-lg">Fare estimate</p>
              {quote?.is_peak && (
                <span className="text-[11px] px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 flex items-center gap-1">
                  <Sparkles size={12} /> Peak
                </span>
              )}
            </div>
            {quoting && <p className="text-sm text-[var(--muted)]">Calculating…</p>}
            {!quote && !quoting && <p className="text-sm text-[var(--muted)]">Set both pins to see the price.</p>}
            {quote && (
              <>
                <p className="font-display text-4xl text-[var(--coral)]">{kes(quote.fare)}</p>
                <p className="text-xs text-[var(--muted)] mb-3">
                  {quote.distance_km} km · ~{quote.eta_mins} min
                </p>
                <ul className="text-xs space-y-1 text-[var(--muted)]">
                  {quote.breakdown.map((b) => (
                    <li key={b.label} className="flex justify-between">
                      <span>{b.label}</span>
                      <span>{kes(b.amount)}</span>
                    </li>
                  ))}
                </ul>
              </>
            )}
            {err && <p className="text-sm text-rose-600 mt-2">{err}</p>}
            <button className="btn-primary w-full justify-center mt-4 py-3" disabled={!pickup || !dest || busy} onClick={book}>
              {busy
                ? 'Booking…'
                : pickedRider
                  ? `Book closest rider · ${kes(quote?.fare || 0)}`
                  : 'Confirm delivery'}
            </button>
          </div>
        </motion.aside>
      </div>
    </Shell>
  );
}
