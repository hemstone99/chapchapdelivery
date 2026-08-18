import { useEffect, useState } from 'react';
import Shell, { partnerNav } from '../../components/Shell';
import { api, VEHICLES } from '../../lib/api';
import { useAuth } from '../../contexts/AuthContext';
import type { DocumentRow, PartnerProfile, VehicleType } from '../../lib/types';

const DOCS = [
  { id: 'national_id', label: 'National ID (front & back)', required: true },
  { id: 'good_conduct', label: 'Certificate of Good Conduct (DCI)', required: true },
  { id: 'licence', label: 'Driving licence', required: true },
  { id: 'logbook', label: 'Vehicle logbook / NTSA', required: false },
  { id: 'photo', label: 'Profile photo', required: false },
  { id: 'insurance', label: 'Insurance (optional)', required: false },
];

export default function Onboard() {
  const { profile, refreshProfile } = useAuth();
  const [fullName, setFullName] = useState(profile?.full_name || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [nid, setNid] = useState(profile?.national_id || '');
  const [vehicle, setVehicle] = useState<VehicleType>('boda');
  const [reg, setReg] = useState('');
  const [licence, setLicence] = useState('');
  const [docs, setDocs] = useState<DocumentRow[]>([]);
  const [partner, setPartner] = useState<PartnerProfile | null>(null);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [uploading, setUploading] = useState('');

  const load = async () => {
    try {
      const me = await api<{ partner: PartnerProfile | null; documents: DocumentRow[] }>('/api/partners?mine=1');
      setPartner(me.partner);
      setDocs(me.documents || []);
      if (me.partner) {
        setVehicle(me.partner.vehicle_type);
        setReg(me.partner.vehicle_reg || '');
        setLicence(me.partner.licence_number || '');
      }
    } catch {
      /* new partner */
    }
  };
  useEffect(() => {
    load();
  }, []);

  const upload = (doc_type: string, file: File) => {
    setUploading(doc_type);
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const base64 = String(reader.result).split(',')[1];
        await api('/api/documents', {
          method: 'POST',
          body: JSON.stringify({
            fileName: file.name,
            fileBase64: base64,
            contentType: file.type,
            doc_type,
          }),
        });
        await load();
      } catch (e) {
        setErr((e as Error).message);
      } finally {
        setUploading('');
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <Shell items={partnerNav}>
      <h1 className="font-display text-3xl mb-2">Partner onboarding</h1>
      <p className="text-[var(--muted)] mb-6">
        Status: <strong>{partner?.verification_status || 'not submitted'}</strong>
        {partner?.verification_notes ? ` — ${partner.verification_notes}` : ''}
        . National ID and Certificate of Good Conduct are mandatory before admin can approve you.
      </p>

      <div className="grid md:grid-cols-2 gap-6">
        <div className="card p-5 space-y-3">
          <h2 className="font-semibold">Identity</h2>
          <input className="field" placeholder="Full name" value={fullName} onChange={(e) => setFullName(e.target.value)} />
          <input className="field" placeholder="Phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
          <input className="field" placeholder="National ID" value={nid} onChange={(e) => setNid(e.target.value)} />
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">Vehicle</p>
          <div className="grid grid-cols-3 gap-2">
            {VEHICLES.map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => setVehicle(v.id)}
                className={`p-3 rounded-2xl border text-sm ${
                  vehicle === v.id ? 'border-[var(--coral)] bg-[var(--coral)]/10' : 'border-[var(--line)]'
                }`}
              >
                {v.icon} {v.name}
              </button>
            ))}
          </div>
          <input className="field" placeholder="Vehicle registration" value={reg} onChange={(e) => setReg(e.target.value)} />
          <input className="field" placeholder="Licence number" value={licence} onChange={(e) => setLicence(e.target.value)} />
          <button
            className="btn-primary"
            onClick={async () => {
              setErr('');
              try {
                await api('/api/partners', {
                  method: 'POST',
                  body: JSON.stringify({
                    full_name: fullName,
                    phone,
                    national_id: nid,
                    vehicle_type: vehicle,
                    vehicle_reg: reg,
                    licence_number: licence,
                  }),
                });
                await refreshProfile();
                await load();
                setMsg('Application submitted for review');
              } catch (e) {
                setErr((e as Error).message);
              }
            }}
          >
            Submit for verification
          </button>
          {msg && <p className="text-sm text-emerald-600">{msg}</p>}
          {err && <p className="text-sm text-rose-600">{err}</p>}
        </div>

        <div className="card p-5 space-y-3">
          <h2 className="font-semibold">Required documents</h2>
          <p className="text-xs text-[var(--muted)]">Admin will not approve without ID + good conduct.</p>
          {DOCS.map((d) => {
            const existing = docs.filter((x) => x.doc_type === d.id);
            return (
              <label key={d.id} className="block border border-dashed border-[var(--line)] rounded-2xl p-3 cursor-pointer">
                <p className="text-sm font-medium">
                  {d.label} {d.required && <span className="text-[var(--coral)]">*</span>}
                </p>
                {existing.map((e) => (
                  <p key={e.id} className="text-xs text-emerald-600">
                    Uploaded · {e.status}
                  </p>
                ))}
                <input
                  type="file"
                  accept="image/*,.pdf"
                  className="mt-2 text-xs"
                  onChange={(ev) => ev.target.files?.[0] && upload(d.id, ev.target.files[0])}
                />
                {uploading === d.id && <p className="text-xs">Uploading…</p>}
              </label>
            );
          })}
        </div>
      </div>
    </Shell>
  );
}
