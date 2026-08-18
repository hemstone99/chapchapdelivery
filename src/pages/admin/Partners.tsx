import { useEffect, useState } from 'react';
import Shell, { adminNav } from '../../components/Shell';
import StatusBadge from '../../components/StatusBadge';
import { api } from '../../lib/api';
import type { DocumentRow, PartnerProfile } from '../../lib/types';

export default function PartnersAdmin() {
  const [rows, setRows] = useState<PartnerProfile[] | null>(null);
  const [filter, setFilter] = useState('');
  const [docs, setDocs] = useState<DocumentRow[]>([]);
  const [sel, setSel] = useState<PartnerProfile | null>(null);
  const [notes, setNotes] = useState('');

  const load = () => {
    const q = filter ? `?status=${filter}` : '';
    api<PartnerProfile[]>(`/api/partners${q}`).then(setRows).catch(() => setRows([]));
  };
  useEffect(load, [filter]);

  const open = async (p: PartnerProfile) => {
    setSel(p);
    setNotes(p.verification_notes || '');
    const d = await api<DocumentRow[]>(`/api/documents?user_id=${p.user_id}`);
    setDocs(d);
  };

  const verify = async (status: string) => {
    if (!sel) return;
    await api('/api/partners', {
      method: 'PUT',
      body: JSON.stringify({ action: 'verify', user_id: sel.user_id, verification_status: status, verification_notes: notes }),
    });
    setSel(null);
    load();
  };

  return (
    <Shell items={adminNav}>
      <div className="flex items-center justify-between mb-4">
        <h1 className="font-display text-3xl">Partner verification</h1>
        <select className="field w-auto" value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="">All</option>
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
          <option value="suspended">Suspended</option>
          <option value="correction">Needs correction</option>
        </select>
      </div>
      {!rows && <p>Loading…</p>}
      <div className="space-y-2">
        {rows?.map((p) => (
          <button key={p.id} onClick={() => open(p)} className="card p-4 w-full text-left flex items-center justify-between">
            <div>
              <p className="font-semibold">{p.profile?.full_name || p.user_id}</p>
              <p className="text-sm text-[var(--muted)]">
                {p.vehicle_type} · {p.vehicle_reg} · {p.profile?.phone} · ★ {p.rating_avg} ({p.rating_count})
              </p>
            </div>
            <StatusBadge status={p.verification_status} />
          </button>
        ))}
      </div>

      {sel && (
        <div className="fixed inset-0 z-50 bg-black/40 grid place-items-center p-4" onClick={() => setSel(null)}>
          <div className="card max-w-lg w-full p-5 space-y-3 max-h-[90vh] overflow-auto" onClick={(e) => e.stopPropagation()}>
            <h2 className="font-display text-2xl">{sel.profile?.full_name}</h2>
            <p className="text-sm text-[var(--muted)]">
              {sel.profile?.email} · {sel.profile?.phone} · ID {sel.profile?.national_id || '—'}
            </p>
            <p className="text-sm">
              {sel.vehicle_type} · {sel.vehicle_reg} · licence {sel.licence_number}
            </p>
            <div className="space-y-2">
              {['national_id', 'good_conduct', 'licence', 'logbook', 'photo', 'insurance'].map((need) => {
                const found = docs.filter((d) => d.doc_type === need);
                const required = need === 'national_id' || need === 'good_conduct';
                return (
                  <div key={need} className="text-sm flex items-center justify-between gap-2">
                    <span className="capitalize">{need.replace('_', ' ')} {required && '*'}</span>
                    {found.length ? (
                      <a href={found[0].file_url} target="_blank" rel="noreferrer" className="text-[var(--coral)] underline">
                        {found[0].status} · view
                      </a>
                    ) : (
                      <span className={required ? 'text-rose-600' : 'text-[var(--muted)]'}>{required ? 'Missing' : '—'}</span>
                    )}
                  </div>
                );
              })}
            </div>
            {(!docs.some((d) => d.doc_type === 'national_id') || !docs.some((d) => d.doc_type === 'good_conduct')) && (
              <p className="text-xs text-rose-600">Cannot approve until National ID and Certificate of Good Conduct are on file.</p>
            )}
            <textarea className="field" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Notes to partner" />
            <div className="flex flex-wrap gap-2">
              <button className="btn-primary" onClick={() => verify('approved')}>Approve</button>
              <button className="btn-ghost" onClick={() => verify('correction')}>Request correction</button>
              <button className="btn-ghost" onClick={() => verify('rejected')}>Reject</button>
              <button className="btn-ghost" onClick={() => verify('suspended')}>Suspend</button>
            </div>
          </div>
        </div>
      )}
    </Shell>
  );
}
