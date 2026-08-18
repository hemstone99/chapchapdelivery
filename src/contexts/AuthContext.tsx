import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { User, Session } from '@supabase/supabase-js';
import supabase from '../lib/supabase';
import { api } from '../lib/api';
import type { Profile, Role } from '../lib/types';

interface AuthState {
  user: User | null;
  session: Session | null;
  profile: Profile | null;
  loading: boolean;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthState>({
  user: null,
  session: null,
  profile: null,
  loading: true,
  refreshProfile: async () => {},
  signOut: async () => {},
});

async function ensureProfile(user: User, preferredRole?: Role) {
  try {
    const existing = await api<Profile>('/api/profile');
    return existing;
  } catch {
    const meta = user.user_metadata || {};
    const created = await api<Profile>('/api/profile', {
      method: 'POST',
      body: JSON.stringify({
        full_name: meta.full_name || meta.name || user.email?.split('@')[0] || 'ChapChap User',
        phone: meta.phone || '',
        role: preferredRole || meta.role || 'customer',
        email: user.email,
      }),
    });
    return created;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  const load = async (sess: Session | null) => {
    setSession(sess);
    setUser(sess?.user ?? null);
    if (!sess?.user) {
      setProfile(null);
      setLoading(false);
      return;
    }
    try {
      const role = (localStorage.getItem('chapchap_role') as Role | null) || undefined;
      const p = await ensureProfile(sess.user, role);
      setProfile(p);
      localStorage.removeItem('chapchap_role');
    } catch (err) {
      console.error('profile load', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => load(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, sess) => {
      load(sess);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  const refreshProfile = async () => {
    if (!user) return;
    try {
      const p = await api<Profile>('/api/profile');
      setProfile(p);
    } catch {
      /* ignore */
    }
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setUser(null);
    setSession(null);
    setProfile(null);
  };

  return (
    <AuthContext.Provider value={{ user, session, profile, loading, refreshProfile, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
