import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ThemeProvider } from './contexts/ThemeContext';
import ProtectedRoute from './components/ProtectedRoute';
import Landing from './pages/Landing';
import Auth from './pages/Auth';
import Book from './pages/customer/Book';
import Track from './pages/customer/Track';
import History from './pages/customer/History';
import Account from './pages/customer/Account';
import WalletPage from './pages/customer/WalletPage';
import Receipt from './pages/customer/Receipt';
import Jobs from './pages/partner/Jobs';
import JobNav from './pages/partner/JobNav';
import Earnings from './pages/partner/Earnings';
import PartnerHistory from './pages/partner/History';
import Onboard from './pages/partner/Onboard';
import Overview from './pages/admin/Overview';
import PartnersAdmin from './pages/admin/Partners';
import DeliveriesAdmin from './pages/admin/Deliveries';
import Finance from './pages/admin/Finance';
import PricingAdmin from './pages/admin/Pricing';
import Reports from './pages/admin/Reports';

function HomeRedirect() {
  const { user, profile, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Landing />;
  if (profile?.role === 'admin') return <Navigate to="/admin" replace />;
  if (profile?.role === 'partner') return <Navigate to="/partner" replace />;
  return <Navigate to="/app" replace />;
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<HomeRedirect />} />
            <Route path="/login" element={<Auth mode="login" />} />
            <Route path="/signup" element={<Auth mode="signup" />} />

            <Route
              path="/app"
              element={
                <ProtectedRoute roles={['customer', 'admin']}>
                  <Book />
                </ProtectedRoute>
              }
            />
            <Route
              path="/app/track/:id"
              element={
                <ProtectedRoute roles={['customer', 'admin']}>
                  <Track />
                </ProtectedRoute>
              }
            />
            <Route
              path="/app/history"
              element={
                <ProtectedRoute roles={['customer', 'admin']}>
                  <History />
                </ProtectedRoute>
              }
            />
            <Route
              path="/app/wallet"
              element={
                <ProtectedRoute roles={['customer', 'admin']}>
                  <WalletPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/app/account"
              element={
                <ProtectedRoute roles={['customer', 'admin']}>
                  <Account />
                </ProtectedRoute>
              }
            />
            <Route
              path="/app/receipt/:id"
              element={
                <ProtectedRoute roles={['customer', 'admin']}>
                  <Receipt />
                </ProtectedRoute>
              }
            />
            <Route
              path="/app/support"
              element={
                <ProtectedRoute roles={['customer', 'admin']}>
                  <Account />
                </ProtectedRoute>
              }
            />

            <Route
              path="/partner"
              element={
                <ProtectedRoute roles={['partner', 'admin']}>
                  <Jobs />
                </ProtectedRoute>
              }
            />
            <Route
              path="/partner/job/:id"
              element={
                <ProtectedRoute roles={['partner', 'admin']}>
                  <JobNav />
                </ProtectedRoute>
              }
            />
            <Route
              path="/partner/earnings"
              element={
                <ProtectedRoute roles={['partner', 'admin']}>
                  <Earnings />
                </ProtectedRoute>
              }
            />
            <Route
              path="/partner/history"
              element={
                <ProtectedRoute roles={['partner', 'admin']}>
                  <PartnerHistory />
                </ProtectedRoute>
              }
            />
            <Route
              path="/partner/account"
              element={
                <ProtectedRoute roles={['partner', 'admin']}>
                  <Onboard />
                </ProtectedRoute>
              }
            />

            <Route
              path="/admin"
              element={
                <ProtectedRoute roles={['admin']}>
                  <Overview />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/partners"
              element={
                <ProtectedRoute roles={['admin']}>
                  <PartnersAdmin />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/deliveries"
              element={
                <ProtectedRoute roles={['admin']}>
                  <DeliveriesAdmin />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/finance"
              element={
                <ProtectedRoute roles={['admin']}>
                  <Finance />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/pricing"
              element={
                <ProtectedRoute roles={['admin']}>
                  <PricingAdmin />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/reports"
              element={
                <ProtectedRoute roles={['admin']}>
                  <Reports />
                </ProtectedRoute>
              }
            />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}
