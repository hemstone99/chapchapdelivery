import { useEffect, useMemo, useRef, useState } from 'react';
import { LocateFixed, MapPin, Navigation } from 'lucide-react';
import { LANDMARKS, MOMBASA } from '../lib/geo';

interface Pin {
  lat: number;
  lng: number;
  label?: string;
  color?: string;
}

export interface MapRider extends Pin {
  id?: string;
  vehicle?: string;
}

interface Props {
  pickup?: Pin | null;
  dest?: Pin | null;
  rider?: Pin | null;
  riders?: MapRider[];
  selectedRiderId?: string | null;
  onRiderClick?: (id: string) => void;
  route?: [number, number][];
  onPick?: (lat: number, lng: number) => void;
  height?: string;
  interactive?: boolean;
  follow?: Pin | null;
}

function project(lat: number, lng: number, z: number) {
  const s = 256 * 2 ** z;
  const x = ((lng + 180) / 360) * s;
  const sin = Math.sin((lat * Math.PI) / 180);
  const y = (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * s;
  return { x, y };
}

export default function MapView({
  pickup,
  dest,
  rider,
  riders = [],
  selectedRiderId,
  onRiderClick,
  route = [],
  onPick,
  height = '360px',
  interactive = true,
  follow,
}: Props) {
  const [center, setCenter] = useState({ lat: MOMBASA.lat, lng: MOMBASA.lng });
  const [zoom, setZoom] = useState(12);
  const wrap = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; lat: number; lng: number } | null>(null);

  useEffect(() => {
    if (follow) {
      setCenter({ lat: follow.lat, lng: follow.lng });
      return;
    }
    if (pickup && dest) {
      setCenter({
        lat: (pickup.lat + dest.lat) / 2,
        lng: (pickup.lng + dest.lng) / 2,
      });
    } else if (pickup) setCenter({ lat: pickup.lat, lng: pickup.lng });
    else if (rider) setCenter({ lat: rider.lat, lng: rider.lng });
  }, [pickup?.lat, pickup?.lng, dest?.lat, dest?.lng, rider?.lat, rider?.lng, follow?.lat, follow?.lng]);

  const tiles = useMemo(() => {
    const z = Math.round(zoom);
    const n = 2 ** z;
    const { x, y } = project(center.lat, center.lng, z);
    const cols: { tx: number; ty: number; px: number; py: number }[] = [];
    const w = 640;
    const h = 420;
    const cx = w / 2;
    const cy = h / 2;
    for (let i = -2; i <= 2; i++) {
      for (let j = -2; j <= 2; j++) {
        const tx = Math.floor(x / 256) + i;
        const ty = Math.floor(y / 256) + j;
        if (tx < 0 || ty < 0 || tx >= n || ty >= n) continue;
        cols.push({
          tx,
          ty,
          px: cx + (tx * 256 - x),
          py: cy + (ty * 256 - y),
        });
      }
    }
    return { cols, z, x, y, w, h, cx, cy };
  }, [center.lat, center.lng, zoom]);

  const toPx = (lat: number, lng: number) => {
    const p = project(lat, lng, Math.round(zoom));
    return { left: tiles.cx + (p.x - tiles.x), top: tiles.cy + (p.y - tiles.y) };
  };

  const fromPx = (clientX: number, clientY: number) => {
    const box = wrap.current!.getBoundingClientRect();
    const dx = clientX - box.left - tiles.cx;
    const dy = clientY - box.top - tiles.cy;
    const px = tiles.x + dx;
    const py = tiles.y + dy;
    const s = 256 * 2 ** Math.round(zoom);
    const lng = (px / s) * 360 - 180;
    const n = Math.PI - (2 * Math.PI * py) / s;
    const lat = (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
    return { lat, lng };
  };

  const onDown = (e: React.PointerEvent) => {
    if (!interactive) return;
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, lat: center.lat, lng: center.lng };
  };
  const onMove = (e: React.PointerEvent) => {
    if (!drag.current) return;
    const dx = e.clientX - drag.current.x;
    const dy = e.clientY - drag.current.y;
    if (Math.abs(dx) + Math.abs(dy) < 2) return;
    const s = 256 * 2 ** Math.round(zoom);
    const lng = drag.current.lng - (dx / s) * 360;
    const n0 = Math.PI - (2 * Math.PI * project(drag.current.lat, drag.current.lng, Math.round(zoom)).y) / s;
    void n0;
    const py = project(drag.current.lat, drag.current.lng, Math.round(zoom)).y - dy;
    const n = Math.PI - (2 * Math.PI * py) / s;
    const lat = (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
    setCenter({ lat, lng });
    drag.current = { ...drag.current, moved: true } as typeof drag.current & { moved: boolean };
  };
  const onUp = (e: React.PointerEvent) => {
    const start = drag.current as (typeof drag.current & { moved?: boolean }) | null;
    drag.current = null;
    if (!start || start.moved) return;
    if (!onPick) return;
    const p = fromPx(e.clientX, e.clientY);
    onPick(Number(p.lat.toFixed(6)), Number(p.lng.toFixed(6)));
  };

  const path = route.length
    ? route
        .map((pt, i) => {
          const p = toPx(pt[0], pt[1]);
          return `${i === 0 ? 'M' : 'L'} ${p.left} ${p.top}`;
        })
        .join(' ')
    : pickup && dest
      ? (() => {
          const a = toPx(pickup.lat, pickup.lng);
          const b = toPx(dest.lat, dest.lng);
          return `M ${a.left} ${a.top} L ${b.left} ${b.top}`;
        })()
      : '';

  return (
    <div className="relative overflow-hidden rounded-3xl border border-[var(--line)] bg-[#d7e4d2] shadow-inner" style={{ height }}>
      <div
        ref={wrap}
        className="absolute inset-0 cursor-grab active:cursor-grabbing select-none"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
      >
        {tiles.cols.map((t) => (
          <img
            key={`${t.tx}-${t.ty}-${tiles.z}`}
            alt=""
            draggable={false}
            className="absolute pointer-events-none"
            style={{ left: t.px, top: t.py, width: 256, height: 256 }}
            src={`https://tile.openstreetmap.org/${tiles.z}/${t.tx}/${t.ty}.png`}
          />
        ))}
        <svg className="absolute inset-0 w-full h-full pointer-events-none">
          {path && (
            <path d={path} fill="none" stroke="#F05A28" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" opacity="0.9" />
          )}
        </svg>
        {pickup && <PinDot p={toPx(pickup.lat, pickup.lng)} color="#0B3D4A" label={pickup.label || 'Pickup'} />}
        {dest && <PinDot p={toPx(dest.lat, dest.lng)} color="#F05A28" label={dest.label || 'Drop-off'} />}
        {rider && <PinDot p={toPx(rider.lat, rider.lng)} color="#1FA2A0" label={rider.label || 'Rider'} pulse />}
        {riders.map((r) => {
          const selected = r.id && r.id === selectedRiderId;
          return (
            <PinDot
              key={r.id || `${r.lat}-${r.lng}`}
              p={toPx(r.lat, r.lng)}
              color={selected ? '#F05A28' : '#1FA2A0'}
              label={r.label || 'Rider'}
              pulse={!!selected}
              onClick={r.id && onRiderClick ? () => onRiderClick(r.id!) : undefined}
            />
          );
        })}
      </div>

      <div className="absolute top-3 right-3 flex flex-col gap-2">
        <button
          type="button"
          onClick={() => setZoom((z) => Math.min(16, z + 1))}
          className="h-8 w-8 rounded-xl bg-white/90 dark:bg-zinc-900/90 shadow text-lg font-bold"
        >
          +
        </button>
        <button
          type="button"
          onClick={() => setZoom((z) => Math.max(10, z - 1))}
          className="h-8 w-8 rounded-xl bg-white/90 dark:bg-zinc-900/90 shadow text-lg font-bold"
        >
          −
        </button>
        <button
          type="button"
          onClick={() => {
            setCenter({ lat: MOMBASA.lat, lng: MOMBASA.lng });
            setZoom(12);
          }}
          className="h-8 w-8 rounded-xl bg-white/90 dark:bg-zinc-900/90 shadow grid place-items-center"
        >
          <LocateFixed size={14} />
        </button>
      </div>

      {interactive && (
        <div className="absolute left-3 bottom-3 max-w-[70%] rounded-2xl bg-white/90 dark:bg-zinc-900/90 backdrop-blur px-3 py-2 text-[11px] text-[var(--muted)] flex items-center gap-1.5">
          <MapPin size={12} className="text-[var(--coral)]" />
          Tap the map to drop a pin · Mombasa County
        </div>
      )}
    </div>
  );
}

function PinDot({
  p,
  color,
  label,
  pulse,
  onClick,
}: {
  p: { left: number; top: number };
  color: string;
  label: string;
  pulse?: boolean;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onClick?.();
      }}
      onPointerDown={(e) => e.stopPropagation()}
      onPointerUp={(e) => e.stopPropagation()}
      className={`absolute -translate-x-1/2 -translate-y-full ${onClick ? 'pointer-events-auto cursor-pointer' : 'pointer-events-none'}`}
      style={{ left: p.left, top: p.top }}
    >
      {pulse && (
        <span className="absolute left-1/2 top-3 -translate-x-1/2 h-6 w-6 rounded-full animate-ping" style={{ background: color, opacity: 0.35 }} />
      )}
      <div className="flex flex-col items-center">
        <span className="mb-1 px-1.5 py-0.5 rounded-md text-[10px] font-semibold text-white shadow whitespace-nowrap" style={{ background: color }}>
          {label}
        </span>
        <Navigation size={22} fill={color} color={color} />
      </div>
    </button>
  );
}

export function LandmarkChips({ onPick }: { onPick: (lat: number, lng: number, name: string) => void }) {
  return (
    <div className="flex gap-2 overflow-x-auto no-scrollbar py-1">
      {LANDMARKS.slice(0, 10).map((l) => (
        <button
          key={l.name}
          type="button"
          onClick={() => onPick(l.lat, l.lng, l.name)}
          className="shrink-0 px-3 py-1.5 rounded-full text-xs font-medium bg-[var(--card)] border border-[var(--line)] hover:border-[var(--coral)] hover:text-[var(--coral)] transition"
        >
          {l.name}
        </button>
      ))}
    </div>
  );
}
