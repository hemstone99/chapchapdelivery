import { Navigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import type { Role } from '../lib/types';

export default function ProtectedRoute({
  children,
  roles,
}: {
  children: React.ReactNode;
  roles?: Role[];
}) {
  const { user, profile, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen grid place-items-center bg-[var(--bg)]">
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 rounded-full border-2 border-[var(--coral)] border-t-transparent animate-spin" />
          <p className="text-sm text-[var(--muted)]">Loading ChapChap…</p>
        </div>
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  if (roles && profile && !roles.includes(profile.role)) {
    const dest = profile.role === 'admin' ? '/admin' : profile.role === 'partner' ? '/partner' : '/app';
    return <Navigate to={dest} replace />;
  }
  return <>{children}</>;
}
