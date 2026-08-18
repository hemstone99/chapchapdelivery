import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Bell,
  Bike,
  LayoutDashboard,
  LogOut,
  MapPinned,
  Menu,
  Package,
  Settings,
  Shield,
  UserRound,
  Wallet,
  X,
  FileBarChart,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import ThemeToggle from './ThemeToggle';
import { api } from '../lib/api';
import type { AppNotification } from '../lib/types';

export default function Shell({
  children,
  items,
}: {
  children: React.ReactNode;
  items: { to: string; label: string; icon: React.ReactNode }[];
}) {
  const { profile, signOut } = useAuth();
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  const [notes, setNotes] = useState<AppNotification[]>([]);
  const [showNotes, setShowNotes] = useState(false);

  useEffect(() => {
    api<AppNotification[]>('/api/notifications')
      .then(setNotes)
      .catch(() => {});
  }, []);

  const unread = notes.filter((n) => !n.is_read).length;

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--ink)]">
      <header className="sticky top-0 z-40 border-b border-[var(--line)] bg-[var(--bg)]/85 backdrop-blur-xl">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center gap-3">
          <button className="md:hidden h-10 w-10 grid place-items-center" onClick={() => setOpen(true)}>
            <Menu size={20} />
          </button>
          <Link to="/" className="flex items-center gap-2 font-display text-xl tracking-tight">
            <span className="h-8 w-8 rounded-xl bg-[var(--coral)] text-white grid place-items-center shadow-lg shadow-orange-500/30">
              <Bike size={16} />
            </span>
            Chap<span className="text-[var(--coral)]">Chap</span>
          </Link>
          <nav className="hidden md:flex items-center gap-1 ml-6">
            {items.map((it) => (
              <NavLink
                key={it.to}
                to={it.to}
                end={it.to.split('/').length <= 2}
                className={({ isActive }) =>
                  `px-3 py-1.5 rounded-full text-sm font-medium flex items-center gap-1.5 transition ${
                    isActive
                      ? 'bg-[var(--coral)] text-white'
                      : 'text-[var(--muted)] hover:text-[var(--ink)] hover:bg-[var(--card)]'
                  }`
                }
              >
                {it.icon}
                {it.label}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <div className="relative">
              <button
                onClick={() => setShowNotes((s) => !s)}
                className="h-10 w-10 grid place-items-center rounded-full border border-[var(--line)] bg-[var(--card)]"
              >
                <Bell size={16} />
                {unread > 0 && (
                  <span className="absolute top-1 right-1 h-4 min-w-4 px-1 rounded-full bg-[var(--coral)] text-white text-[10px] grid place-items-center">
                    {unread}
                  </span>
                )}
              </button>
              {showNotes && (
                <div className="absolute right-0 mt-2 w-80 max-h-96 overflow-auto rounded-2xl border border-[var(--line)] bg-[var(--card)] shadow-2xl p-2">
                  <div className="flex items-center justify-between px-2 py-1">
                    <p className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">Notifications</p>
                    <button
                      className="text-[11px] text-[var(--coral)]"
                      onClick={async () => {
                        await api('/api/notifications', { method: 'PUT', body: JSON.stringify({ all: true }) });
                        setNotes((n) => n.map((x) => ({ ...x, is_read: true })));
                      }}
                    >
                      Mark all read
                    </button>
                  </div>
                  {notes.length === 0 && <p className="p-4 text-sm text-[var(--muted)]">All quiet on the coast.</p>}
                  {notes.map((n) => (
                    <button
                      key={n.id}
                      onClick={async () => {
                        await api('/api/notifications', { method: 'PUT', body: JSON.stringify({ id: n.id }) });
                        setNotes((xs) => xs.map((x) => (x.id === n.id ? { ...x, is_read: true } : x)));
                      }}
                      className={`w-full text-left px-3 py-2 rounded-xl mb-1 ${
                        n.is_read ? 'opacity-70' : 'bg-[var(--sand)] dark:bg-white/5'
                      }`}
                    >
                      <p className="text-sm font-semibold">{n.title}</p>
                      <p className="text-xs text-[var(--muted)]">{n.body}</p>
                    </button>
                  ))}
                </div>
              )}
            </div>
            <ThemeToggle />
            <div className="hidden sm:flex items-center gap-2 pl-1">
              <div className="h-9 w-9 rounded-full bg-[var(--ocean)] text-white grid place-items-center text-sm font-semibold">
                {(profile?.full_name || 'U')[0]}
              </div>
              <div className="leading-tight">
                <p className="text-sm font-semibold">{profile?.full_name}</p>
                <p className="text-[11px] uppercase tracking-wider text-[var(--muted)]">{profile?.role}</p>
              </div>
            </div>
            <button
              onClick={async () => {
                await signOut();
                nav('/');
              }}
              className="h-10 w-10 grid place-items-center rounded-full hover:bg-[var(--card)]"
              title="Sign out"
            >
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </header>

      {open && (
        <div className="fixed inset-0 z-50 bg-black/40 md:hidden" onClick={() => setOpen(false)}>
          <aside className="w-72 h-full bg-[var(--bg)] p-5" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-6">
              <span className="font-display text-lg">ChapChap</span>
              <button onClick={() => setOpen(false)}>
                <X />
              </button>
            </div>
            <div className="flex flex-col gap-1">
              {items.map((it) => (
                <NavLink
                  key={it.to}
                  to={it.to}
                  onClick={() => setOpen(false)}
                  className={({ isActive }) =>
                    `px-3 py-3 rounded-2xl flex items-center gap-3 ${
                      isActive ? 'bg-[var(--coral)] text-white' : 'hover:bg-[var(--card)]'
                    }`
                  }
                >
                  {it.icon}
                  {it.label}
                </NavLink>
              ))}
            </div>
          </aside>
        </div>
      )}

      <main className="max-w-6xl mx-auto px-4 py-6">{children}</main>
    </div>
  );
}

export const customerNav = [
  { to: '/app', label: 'Book', icon: <MapPinned size={15} /> },
  { to: '/app/history', label: 'History', icon: <Package size={15} /> },
  { to: '/app/wallet', label: 'Pay', icon: <Wallet size={15} /> },
  { to: '/app/account', label: 'Account', icon: <UserRound size={15} /> },
];

export const partnerNav = [
  { to: '/partner', label: 'Jobs', icon: <Bike size={15} /> },
  { to: '/partner/earnings', label: 'Earnings', icon: <Wallet size={15} /> },
  { to: '/partner/history', label: 'History', icon: <Package size={15} /> },
  { to: '/partner/account', label: 'Account', icon: <UserRound size={15} /> },
];

export const adminNav = [
  { to: '/admin', label: 'Overview', icon: <LayoutDashboard size={15} /> },
  { to: '/admin/partners', label: 'Partners', icon: <Shield size={15} /> },
  { to: '/admin/deliveries', label: 'Deliveries', icon: <Package size={15} /> },
  { to: '/admin/finance', label: 'Finance', icon: <Wallet size={15} /> },
  { to: '/admin/pricing', label: 'Pricing', icon: <Settings size={15} /> },
  { to: '/admin/reports', label: 'Reports', icon: <FileBarChart size={15} /> },
];
