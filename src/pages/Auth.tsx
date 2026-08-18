import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Bike, Eye, EyeOff } from 'lucide-react';
import supabase from '../lib/supabase';
import { signInWithGoogle } from '../lib/googleAuth';
import ThemeToggle from '../components/ThemeToggle';
import type { Role } from '../lib/types';

export default function Auth({ mode }: { mode: 'login' | 'signup' }) {
  const [params] = useSearchParams();
  const nav = useNavigate();
  const [role, setRole] = useState<Role>((params.get('role') as Role) || 'customer');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [show, setShow] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const isSignUp = mode === 'signup';

  const title = useMemo(
    () => (isSignUp ? 'Create your ChapChap account' : 'Welcome back to the coast'),
    [isSignUp]
  );

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setBusy(true);
    try {
      if (isSignUp) {
        if (!fullName.trim() || !phone.trim()) throw new Error('Name and mobile number are required');
        if (password.length < 6) throw new Error('Password must be at least 6 characters');
        localStorage.setItem('chapchap_role', role);
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { full_name: fullName, phone, role } },
        });
        if (error) throw error;
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      }
      nav(role === 'partner' ? '/partner' : role === 'admin' ? '/admin' : '/app');
    } catch (ex) {
      setErr((ex as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-[var(--bg)] text-[var(--ink)]">
      <div className="hidden lg:block relative">
        <img src="/images/auth-side.jpg" alt="" className="absolute inset-0 w-full h-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0B3D4A] via-[#0B3D4A]/40 to-transparent" />
        <div className="absolute bottom-10 left-10 right-10 text-white">
          <p className="font-display text-4xl mb-2">Mombasa moves with ChapChap.</p>
          <p className="text-white/80">Boda · Tuk-tuk · Pickup · Live GPS · M-Pesa</p>
        </div>
      </div>
      <div className="flex flex-col px-6 py-8 max-w-md mx-auto w-full">
        <div className="flex items-center justify-between mb-8">
          <Link to="/" className="flex items-center gap-2 font-display text-xl">
            <span className="h-8 w-8 rounded-xl bg-[var(--coral)] text-white grid place-items-center">
              <Bike size={16} />
            </span>
            ChapChap
          </Link>
          <ThemeToggle />
        </div>
        <h1 className="font-display text-3xl mb-2">{title}</h1>
        <p className="text-sm text-[var(--muted)] mb-6">
          {isSignUp ? 'Already have an account?' : 'New here?'}{' '}
          <Link to={isSignUp ? '/login' : '/signup'} className="text-[var(--coral)] font-semibold">
            {isSignUp ? 'Log in' : 'Create one'}
          </Link>
        </p>

        {isSignUp && (
          <div className="grid grid-cols-2 gap-2 mb-5">
            {(
              [
                ['customer', 'I need a delivery'],
                ['partner', 'I want to ride'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setRole(id)}
                className={`px-3 py-3 rounded-2xl border text-sm font-medium ${
                  role === id ? 'border-[var(--coral)] bg-[var(--coral)]/10' : 'border-[var(--line)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        )}

        <form onSubmit={submit} className="space-y-3">
          {isSignUp && (
            <>
              <input className="field" placeholder="Full name" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
              <input className="field" placeholder="Mobile · 07xx xxx xxx" value={phone} onChange={(e) => setPhone(e.target.value)} required />
            </>
          )}
          <input className="field" type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          <div className="relative">
            <input
              className="field pr-10"
              type={show ? 'text' : 'password'}
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <button type="button" className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" onClick={() => setShow((s) => !s)}>
              {show ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
          {err && <p className="text-sm text-rose-600 bg-rose-50 dark:bg-rose-500/10 px-3 py-2 rounded-xl">{err}</p>}
          <button className="btn-primary w-full justify-center py-3" disabled={busy}>
            {busy ? 'Please wait…' : isSignUp ? 'Create account' : 'Sign in'}
          </button>
        </form>

        <div className="my-5 flex items-center gap-3 text-xs text-[var(--muted)]">
          <span className="flex-1 h-px bg-[var(--line)]" /> or <span className="flex-1 h-px bg-[var(--line)]" />
        </div>
        <button
          onClick={() => {
            localStorage.setItem('chapchap_role', role);
            signInWithGoogle('ChapChap');
          }}
          className="btn-ghost w-full justify-center py-3"
        >
          <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" alt="" className="h-4 w-4" />
          Continue with Google
        </button>
      </div>
    </div>
  );
}
