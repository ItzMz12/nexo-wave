import type { ReactNode } from 'react';
import { BrowserRouter, Link, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Home, Waves } from 'lucide-react';
import { AuthProvider, isStaff, useAuth } from './lib/auth';
import { ContentProvider } from './lib/content';
import { ToastProvider } from './components/Toast';
import { Layout } from './components/Layout';
import { Spinner } from './components/ui';
import { HomePage } from './pages/Home';
import { InfoPage } from './pages/Info';
import { SupportPage } from './pages/Support';
import { ChatPage } from './pages/Chat';
import { LoginPage } from './pages/Login';
import { RegisterPage } from './pages/Register';
import { AccountPage } from './pages/Account';
import { AdminPage } from './pages/Admin';

function ProtectedRoute({ children, staff = false }: { children: ReactNode; staff?: boolean }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="route-loader" role="status">
        <Spinner size={26} />
        <span>Checking your account…</span>
      </div>
    );
  }
  if (!user) {
    const next = encodeURIComponent(`${location.pathname}${location.search}`);
    return <Navigate to={`/login?next=${next}`} replace />;
  }
  if (staff && !isStaff(user)) {
    return <Navigate to="/account" replace />;
  }
  return <>{children}</>;
}

function NotFoundPage() {
  return (
    <section className="not-found">
      <div className="container">
        <span className="eyebrow">404</span>
        <h1>This wave has moved on.</h1>
        <p>The page you were looking for does not exist, or it has been renamed.</p>
        <Link to="/" className="btn btn-primary">
          <Home size={17} aria-hidden="true" /> Back to the home page
        </Link>
      </div>
    </section>
  );
}

function AppRoutes() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route path="info" element={<InfoPage />} />
        <Route path="support" element={<SupportPage />} />
        <Route
          path="chat"
          element={
            <ProtectedRoute>
              <ChatPage />
            </ProtectedRoute>
          }
        />
        <Route path="login" element={<LoginPage />} />
        <Route path="register" element={<RegisterPage />} />
        <Route
          path="account"
          element={
            <ProtectedRoute>
              <AccountPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="admin"
          element={
            <ProtectedRoute staff>
              <AdminPage />
            </ProtectedRoute>
          }
        />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}

// GitHub Pages serves the app under /nexo-wave/. Local and Freebuff builds use /.
const basename = import.meta.env.BASE_URL.replace(/\/$/, '') || '/';

export default function App() {
  return (
    <BrowserRouter basename={basename}>
      <ToastProvider>
        <AuthProvider>
          <ContentProvider>
            <AppRoutes />
          </ContentProvider>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
