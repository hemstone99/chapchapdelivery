import { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Navigation, Phone } from 'lucide-react';
import Shell, { partnerNav } from '../../components/Shell';
import MapView from '../../components/MapView';
import StatusBadge from '../../components/StatusBadge';
import { api, kes } from '../../lib/api';
import type { Delivery } from '../../lib/types';

export default function JobNav() {
  const { id } = useParams();
  const [d, setD] = useState<Delivery | null>(null);
  const [route, setRoute] = useState<[number, number][]>([]);
  const [here, setHere] = useState<{ lat: number; lng: number } | null>(null);
  const [receiver, setReceiver] = useState('');
  const [note, setNote] = useState('');
  const [photo, setPhoto] = useState<File | null>(null);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);

  const load = async () => {
    const row = await api<Delivery>(`/api/deliveries?id=${id}`);
    setD(row);
    const r = await api<{ geometry: [number, number][] }>(
      `/api/geo?from=${row.pickup_lat},${row.pickup_lng}&to=${row.dest_lat},${row.dest_lng}`
    );
    setRoute(r.geometry || []);
  };

  useEffect(() => {
    load();
    const watch = navigator.geolocation?.watchPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        setHere({ lat, lng });
        try {
          await api('/api/partners', {
            method: 'PUT',
            body: JSON.stringify({ action: 'location', lat, lng, delivery_id: Number(id) }),
          });
        } catch {
          /* ignore */
        }
      },
      () => {},
      { enableHighAccuracy: true }
    );
    const t = setInterval(load, 8000);
    return () => {
      clearInterval(t);
      if (watch && navigator.geolocation) navigator.geolocation.clearWatch(watch);
    };
  }, [id]);

  const startDraw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    drawing.current = true;
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    const r = c.getBoundingClientRect();
    ctx.beginPath();
    ctx.moveTo(e.clientX - r.left, e.clientY - r.top);
  };
  const moveDraw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawing.current) return;
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    const r = c.getBoundingClientRect();
    ctx.lineTo(e.clientX - r.left, e.clientY - r.top);
    ctx.strokeStyle = '#0B3D4A';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.stroke();
  };

  const submitProof = async () => {
    if (!d) return;
    setBusy(true);
    setErr('');
    try {
      const sig = canvasRef.current?.toDataURL('image/png') || '';
      const blank = !sig || sig.length < 2000;
      if (!photo && blank) throw new Error('Add a photo or a signature');
      let fileName: string | undefined;
      let fileBase64: string | undefined;
      let contentType: string | undefined;
      if (photo) {
        fileName = photo.name;
        contentType = photo.type;
        fileBase64 = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result).split(',')[1]);
          reader.onerror = () => reject(new Error('Could not read photo'));
          reader.readAsDataURL(photo);
        });
      }
      await api('/api/proof', {
        method: 'POST',
        body: JSON.stringify({
          delivery_id: d.id,
          fileName,
          fileBase64,
          contentType,
          signature: blank ? null : sig,
          receiver_name: receiver,
          note,
        }),
      });
      setMsg('Proof captured. Complete the job to earn.');
      load();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (!d) {
    return (
      <Shell items={partnerNav}>
        <p>Loading job…</p>
      </Shell>
    );
  }

  const maps = `https://www.google.com/maps/dir/?api=1&origin=${d.pickup_lat},${d.pickup_lng}&destination=${d.dest_lat},${d.dest_lng}`;

  return (
    <Shell items={partnerNav}>
      <div className="flex items-center justify-between mb-4">
        <h1 className="font-display text-3xl">Job #{d.id}</h1>
        <StatusBadge status={d.status} />
      </div>
      <MapView
        pickup={{ lat: Number(d.pickup_lat), lng: Number(d.pickup_lng) }}
        dest={{ lat: Number(d.dest_lat), lng: Number(d.dest_lng) }}
        rider={here}
        follow={here}
        route={route}
        interactive={false}
        height="380px"
      />
      <div className="card p-4 mt-4 space-y-2">
        <p className="text-sm">Pickup: {d.pickup_address}</p>
        <p className="text-sm">Drop: {d.dest_address}</p>
        <p className="text-sm text-[var(--muted)]">
          {d.goods_desc} · call pickup {d.contact_pickup} · receiver {d.contact_dest}
        </p>
        <p className="font-display text-2xl">{kes(d.partner_earning)} for you (after 15%)</p>
        <div className="flex gap-2">
          <a className="btn-primary" href={maps} target="_blank" rel="noreferrer">
            <Navigation size={16} /> Open navigation
          </a>
          <a className="btn-ghost" href={`tel:${d.contact_pickup}`}>
            <Phone size={16} /> Call
          </a>
        </div>
      </div>

      {['arrived', 'in_transit', 'delivered'].includes(d.status) && d.status !== 'completed' && (
        <div className="card p-4 mt-4 space-y-3">
          <h2 className="font-semibold">Proof of delivery</h2>
          <p className="text-sm text-[var(--muted)]">Photo of the goods handed over and/or receiver signature.</p>
          <input className="field" placeholder="Receiver name" value={receiver} onChange={(e) => setReceiver(e.target.value)} />
          <input type="file" accept="image/*" capture="environment" onChange={(e) => setPhoto(e.target.files?.[0] || null)} />
          <p className="text-xs text-[var(--muted)]">Sign below</p>
          <canvas
            ref={canvasRef}
            width={320}
            height={120}
            className="w-full max-w-sm h-28 bg-white rounded-xl border border-[var(--line)] touch-none"
            onPointerDown={startDraw}
            onPointerMove={moveDraw}
            onPointerUp={() => {
              drawing.current = false;
            }}
            onPointerLeave={() => {
              drawing.current = false;
            }}
          />
          <button
            type="button"
            className="text-xs text-[var(--muted)]"
            onClick={() => {
              const c = canvasRef.current;
              c?.getContext('2d')?.clearRect(0, 0, c.width, c.height);
            }}
          >
            Clear signature
          </button>
          <textarea className="field" placeholder="Note (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
          <button className="btn-primary" disabled={busy} onClick={submitProof}>
            {busy ? 'Saving…' : 'Submit proof'}
          </button>
          {msg && <p className="text-sm text-emerald-600">{msg}</p>}
          {err && <p className="text-sm text-rose-600">{err}</p>}
        </div>
      )}
    </Shell>
  );
}
