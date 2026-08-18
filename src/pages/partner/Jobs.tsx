import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Power } from 'lucide-react';
import Shell, { partnerNav } from '../../components/Shell';
import StatusBadge from '../../components/StatusBadge';
import { api, kes, formatWhen } from '../../lib/api';
import type { Delivery, DocumentRow, PartnerProfile } from '../../lib/types';

export default function Jobs() {
  const [partner, setPartner] = useState<PartnerProfile | null>(null);
  const [docs, setDocs] = useState<DocumentRow[]>([]);
  const [available, setAvailable] = useState<Delivery[]>([]);
  const [active, setActive] = useState<Delivery[]>([]);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const load = async () => {
    try {
      const me = await api<{ partner: PartnerProfile; documents: DocumentRow[] }>('/api/partners?mine=1');
      setPartner(me.partner);
      setDocs(me.documents || []);
      const [av, ac] = await Promise.all([
        api<Delivery[]>('/api/deliveries?scope=available'),
        api<Delivery[]>('/api/deliveries?scope=active'),
      ]);
      setAvailable(av);
      setActive(ac);
    } catch (e) {
      setErr((e as Error).message);
    }
  };

  useEffect(() => {
    load();
    const t = setInterval(load, 8000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (!partner?.is_online || partner.verification_status !== 'approved') return;
    let watch: number | null = null;
    const push = async (lat: number, lng: number) => {
      try {
        await api('/api/partners', {
          method: 'PUT',
          body: JSON.stringify({ action: 'location', lat, lng, delivery_id: active[0]?.id }),
        });
      } catch {
        /* ignore */
      }
    };
    if (navigator.geolocation) {
      watch = navigator.geolocation.watchPosition(
        (pos) => push(pos.coords.latitude, pos.coords.longitude),
        () => {},
        { enableHighAccuracy: true, maximumAge: 4000 }
      );
    }
    const tick = setInterval(() => {
      navigator.geolocation?.getCurrentPosition(
        (pos) => push(pos.coords.latitude, pos.coords.longitude),
        () => {},
        { enableHighAccuracy: true, timeout: 4000 }
      );
    }, 8000);
    return () => {
      if (watch != null && navigator.geolocation) navigator.geolocation.clearWatch(watch);
      clearInterval(tick);
    };
  }, [partner?.is_online, partner?.verification_status, active[0]?.id]);

  const toggle = async () => {
    if (!partner) return;
    setBusy(true);
    try {
      const pos = await new Promise<GeolocationPosition | null>((resolve) => {
        if (!navigator.geolocation) return resolve(null);
        navigator.geolocation.getCurrentPosition(
          resolve,
          () => resolve(null),
          { enableHighAccuracy: true, timeout: 4000 }
        );
      });
      const updated = await api<PartnerProfile>('/api/partners', {
        method: 'PUT',
        body: JSON.stringify({
          action: 'presence',
          is_online: !partner.is_online,
          lat: pos?.coords.latitude ?? -4.0435,
          lng: pos?.coords.longitude ?? 39.6682,
        }),
      });
      setPartner(updated);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const act = async (id: number, action: string) => {
    await api('/api/deliveries', { method: 'PUT', body: JSON.stringify({ id, action }) });
    load();
  };

  const verified = partner?.verification_status === 'approved';

  return (
    <Shell items={partnerNav}>
      <div className="flex items-start justify-between gap-4 mb-6">
        <div>
          <p className="text-xs uppercase tracking-wider text-[var(--coral)] font-semibold">Partner hub</p>
          <h1 className="font-display text-3xl">Jobs around Mombasa</h1>
        </div>
        <button
          onClick={toggle}
          disabled={!verified || busy}
          className={`flex items-center gap-2 px-4 py-2 rounded-full font-semibold ${
            partner?.is_online ? 'bg-emerald-500 text-white' : 'bg-[var(--card)] border border-[var(--line)]'
          }`}
        >
          <Power size={16} />
          {partner?.is_online ? 'Online' : 'Offline'}
        </button>
      </div>

      {!verified && (
        <div className="card p-5 mb-6 border-[var(--coral)]">
          <p className="font-semibold mb-1">Verification: {partner?.verification_status || 'not started'}</p>
          <p className="text-sm text-[var(--muted)] mb-3">
            {partner?.verification_notes ||
              'Upload your National ID and Certificate of Good Conduct. Admin must approve both before you can go online or receive jobs.'}
          </p>
          <Link to="/partner/account" className="btn-primary">
            Finish onboarding
          </Link>
        </div>
      )}

      {err && <p className="text-sm text-rose-600 mb-3">{err}</p>}

      {active.length > 0 && (
        <section className="mb-8">
          <h2 className="font-display text-xl mb-3">Active</h2>
          <div className="space-y-3">
            {active.map((d) => (
              <div key={d.id} className="card p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold">#{d.id} · {d.goods_desc}</p>
                    <p className="text-sm text-[var(--muted)]">
                      {d.pickup_address} → {d.dest_address}
                    </p>
                    <p className="text-xs mt-1">You earn {kes(d.partner_earning)}</p>
                  </div>
                  <StatusBadge status={d.status} />
                </div>
                <div className="flex flex-wrap gap-2 mt-3">
                  {d.status === 'accepted' && (
                    <button className="btn-primary" onClick={() => act(d.id, 'arriving_pickup')}>
                      Arriving at pickup
                    </button>
                  )}
                  {d.status === 'arriving_pickup' && (
                    <button className="btn-primary" onClick={() => act(d.id, 'picked_up')}>
                      Goods collected
                    </button>
                  )}
                  {d.status === 'picked_up' && (
                    <button className="btn-primary" onClick={() => act(d.id, 'in_transit')}>
                      Start trip
                    </button>
                  )}
                  {d.status === 'in_transit' && (
                    <button className="btn-primary" onClick={() => act(d.id, 'arrived')}>
                      Arriving at drop-off
                    </button>
                  )}
                  {d.status === 'arrived' && (
                    <Link to={`/partner/job/${d.id}`} className="btn-primary">
                      Proof of delivery
                    </Link>
                  )}
                  {d.status === 'delivered' && (
                    <button className="btn-primary" onClick={() => act(d.id, 'complete')}>
                      Complete & earn 85%
                    </button>
                  )}
                  <Link to={`/partner/job/${d.id}`} className="btn-ghost">
                    Navigate
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <section>
        <h2 className="font-display text-xl mb-3">Incoming requests</h2>
        {available.length === 0 && <p className="text-[var(--muted)]">No matching jobs right now. Stay online.</p>}
        <div className="space-y-3">
          {available.map((d) => (
            <div key={d.id} className="card p-4 flex flex-col sm:flex-row sm:items-center gap-3">
              <div className="flex-1">
                <p className="font-semibold">
                  {d.vehicle_type.toUpperCase()} · {d.distance_km} km · {kes(d.partner_earning)} for you
                </p>
                <p className="text-sm text-[var(--muted)]">
                  {d.pickup_address} → {d.dest_address}
                </p>
                <p className="text-xs text-[var(--muted)]">{d.goods_desc} · {d.weight_kg} kg · {formatWhen(d.created_at)}</p>
              </div>
              <div className="flex gap-2">
                <button className="btn-ghost" onClick={() => act(d.id, 'reject')}>
                  Skip
                </button>
                <button className="btn-primary" disabled={!verified} onClick={() => act(d.id, 'accept')}>
                  Accept
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
      {docs.length > 0 && (
        <p className="text-xs text-[var(--muted)] mt-6">{docs.length} document(s) on file.</p>
      )}
    </Shell>
  );
}
