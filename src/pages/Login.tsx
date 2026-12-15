import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, LockKeyhole, UserRound } from 'lucide-react';
import { AuthArt } from '../components/AuthArt';
import { Notice, Spinner } from '../components/ui';
import { useToast } from '../components/Toast';
import { api, errorMessage, type User } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useContent } from '../lib/content';

function safeNext(value: string | null): string {
  if (!value || !value.startsWith('/') || value.startsWith('//')) return '/account';
  return value;
}

export function LoginPage() {
  const { user, refresh } = useAuth();
  const { content } = useContent();
  const { notify } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const next = safeNext(searchParams.get('next'));

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (user) navigate(next, { replace: true });
  }, [user, next, navigate]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    if (!identifier.trim() || !password) {
      setError('Enter your username or email and your password.');
      return;
    }
    setBusy(true);
    try {
      const data = await api<{ user: User }>('/auth/login', {
        method: 'POST',
        body: { identifier: identifier.trim(), password },
      });
      await refresh();
      notify(`Welcome back, ${data.user.username}!`);
      navigate(next, { replace: true });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="auth-section">
      <div className="container auth-grid">
        <AuthArt />
        <div className="auth-card">
          <div className="auth-card-head">
            <span className="eyebrow">Welcome back</span>
            <h1>Sign in to {content.site.brand.name}</h1>
            <p>Your conversations, tickets, and account are waiting.</p>
          </div>

          <form onSubmit={handleSubmit} noValidate>
            <div className="field">
              <label htmlFor="login-identifier">Username or email</label>
              <div className="input-wrap">
                <UserRound size={17} aria-hidden="true" />
                <input
                  id="login-identifier"
                  name="username"
                  type="text"
                  autoComplete="username"
                  placeholder="you@example.com"
                  value={identifier}
                  onChange={(event) => setIdentifier(event.target.value)}
                  autoFocus
                  required
                />
              </div>
            </div>

            <div className="field">
              <label htmlFor="login-password">Password</label>
              <div className="input-wrap">
                <LockKeyhole size={17} aria-hidden="true" />
                <input
                  id="login-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Your password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                />
                <button
                  type="button"
                  className="input-action"
                  onClick={() => setShowPassword((show) => !show)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
                </button>
              </div>
            </div>

            {error && (
              <Notice tone="danger" className="form-notice">
                {error}
              </Notice>
            )}

            <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={busy}>
              {busy ? (
                <>
                  <Spinner /> Signing in…
                </>
              ) : (
                <>
                  Sign in <ArrowRight size={18} aria-hidden="true" />
                </>
              )}
            </button>
          </form>

          <p className="auth-switch">
            New to {content.site.brand.name}?{' '}
            <Link to={`/register${next !== '/account' ? `?next=${encodeURIComponent(next)}` : ''}`}>
              Create an account
            </Link>
          </p>
          <p className="auth-owner-hint">The first account to register becomes the site owner.</p>
        </div>
      </div>
    </section>
  );
}
