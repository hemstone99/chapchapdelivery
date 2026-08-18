import { useEffect, useState } from 'react';
import Shell, { customerNav } from '../../components/Shell';
import { api } from '../../lib/api';
import { useAuth } from '../../contexts/AuthContext';
import type { Complaint, SavedAddress } from '../../lib/types';

export default function Account() {
  const { profile, refreshProfile } = useAuth();
  const [fullName, setFullName] = useState(profile?.full_name || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [addresses, setAddresses] = useState<SavedAddress[]>([]);
  const [label, setLabel] = useState('Home');
  const [address, setAddress] = useState('');
  const [lat, setLat] = useState(-4.0435);
  const [lng, setLng] = useState(39.6682);
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [msg, setMsg] = useState('');

  const load = () => {
    api<SavedAddress[]>('/api/addresses').then(setAddresses).catch(() => {});
    api<Complaint[]>('/api/complaints').then(setComplaints).catch(() => {});
  };
  useEffect(load, []);
  useEffect(() => {
    setFullName(profile?.full_name || '');
    setPhone(profile?.phone || '');
  }, [profile]);

  return (
    <Shell items={customerNav}>
      <h1 className="font-display text-3xl mb-6">Account</h1>
      <div className="grid md:grid-cols-2 gap-6">
        <div className="card p-5 space-y-3">
          <h2 className="font-semibold">Profile</h2>
          <input className="field" value={fullName} onChange={(e) => setFullName(e.target.value)} />
          <input className="field" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Mobile" />
          <p className="text-sm text-[var(--muted)]">{profile?.email}</p>
          <button
            className="btn-primary"
            onClick={async () => {
              await api('/api/profile', { method: 'PUT', body: JSON.stringify({ full_name: fullName, phone }) });
              await refreshProfile();
              setMsg('Profile saved');
            }}
          >
            Save profile
          </button>
        </div>

        <div className="card p-5 space-y-3">
          <h2 className="font-semibold">Saved addresses</h2>
          {addresses.map((a) => (
            <div key={a.id} className="flex items-start justify-between gap-2 text-sm border-b border-[var(--line)] pb-2">
              <div>
                <p className="font-medium">{a.label}</p>
                <p className="text-[var(--muted)]">{a.address}</p>
              </div>
              <button
                className="text-rose-600 text-xs"
                onClick={async () => {
                  await api('/api/addresses', { method: 'DELETE', body: JSON.stringify({ id: a.id }) });
                  load();
                }}
              >
                Remove
              </button>
            </div>
          ))}
          <input className="field" placeholder="Label" value={label} onChange={(e) => setLabel(e.target.value)} />
          <input className="field" placeholder="Address" value={address} onChange={(e) => setAddress(e.target.value)} />
          <div className="grid grid-cols-2 gap-2">
            <input className="field" type="number" step="0.0001" value={lat} onChange={(e) => setLat(Number(e.target.value))} />
            <input className="field" type="number" step="0.0001" value={lng} onChange={(e) => setLng(Number(e.target.value))} />
          </div>
          <button
            className="btn-ghost"
            onClick={async () => {
              if (!address) return;
              await api('/api/addresses', { method: 'POST', body: JSON.stringify({ label, address, lat, lng }) });
              setAddress('');
              load();
            }}
          >
            Save address
          </button>
        </div>

        <div className="card p-5 space-y-3 md:col-span-2">
          <h2 className="font-semibold">Register a complaint</h2>
          <input className="field" placeholder="Subject" value={subject} onChange={(e) => setSubject(e.target.value)} />
          <textarea className="field min-h-24" placeholder="What happened?" value={message} onChange={(e) => setMessage(e.target.value)} />
          <button
            className="btn-primary"
            onClick={async () => {
              if (!subject || !message) return;
              await api('/api/complaints', { method: 'POST', body: JSON.stringify({ subject, message }) });
              setSubject('');
              setMessage('');
              load();
              setMsg('Complaint submitted');
            }}
          >
            Submit complaint
          </button>
          <div className="space-y-2">
            {complaints.map((c) => (
              <div key={c.id} className="text-sm p-3 rounded-xl bg-[var(--sand)] dark:bg-white/5">
                <p className="font-medium">
                  {c.subject} · {c.status}
                </p>
                <p className="text-[var(--muted)]">{c.message}</p>
                {c.admin_response && <p className="mt-1">Support: {c.admin_response}</p>}
              </div>
            ))}
          </div>
        </div>
      </div>
      {msg && <p className="mt-4 text-sm text-emerald-600">{msg}</p>}
    </Shell>
  );
}
