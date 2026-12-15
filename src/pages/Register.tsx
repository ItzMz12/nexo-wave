import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, AtSign, Eye, EyeOff, LockKeyhole, UserRound } from 'lucide-react';
import { AuthArt } from '../components/AuthArt';
import { Notice, Spinner } from '../components/ui';
import { useToast } from '../components/Toast';
import { api, errorMessage, type User } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useContent } from '../lib/content';

function safeNext(value: string | null): string | null {
  if (!value || !value.startsWith('/') || value.startsWith('//')) return null;
  return value;
}

export function RegisterPage() {
  const { user, refresh } = useAuth();
  const { content } = useContent();
  const { notify } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const next = safeNext(searchParams.get('next'));

  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (user) navigate(next ?? (user.role === 'owner' ? '/admin' : '/account'), { replace: true });
  }, [user, next, navigate]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);

    const cleanUsername = username.trim();
    if (!/^[a-zA-Z0-9_.-]{3,20}$/.test(cleanUsername)) {
      setError('Username must be 3–20 characters and use only letters, numbers, dots, dashes, or underscores.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) {
      setError('Enter a valid email address.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirm) {
      setError('The two passwords do not match.');
      return;
    }

    setBusy(true);
    try {
      const data = await api<{ user: User }>('/auth/register', {
        method: 'POST',
        body: { username: cleanUsername, email: email.trim().toLowerCase(), password },
      });
      await refresh();
      if (data.user.role === 'owner') {
        notify('Welcome, owner! Your account is ready and the admin panel is now yours.', 'success');
        navigate(next ?? '/admin', { replace: true });
      } else {
        notify(`Welcome to ${content.site.brand.name}, ${data.user.username}!`);
        navigate(next ?? '/account', { replace: true });
      }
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
            <span className="eyebrow">Join the community</span>
            <h1>Create your {content.site.brand.name} account</h1>
            <p>It takes less than a minute. No credit card, no noise.</p>
          </div>

          <form onSubmit={handleSubmit} noValidate>
            <div className="field">
              <label htmlFor="register-username">Username</label>
              <div className="input-wrap">
                <UserRound size={17} aria-hidden="true" />
                <input
                  id="register-username"
                  name="username"
                  type="text"
                  autoComplete="username"
                  placeholder="wave_rider"
                  value={username}
                  onChange={(event) => setUsername(event.target.value)}
                  maxLength={20}
                  autoFocus
                  required
                />
              </div>
              <p className="field-hint">3–20 characters: letters, numbers, dots, dashes, or underscores.</p>
            </div>

            <div className="field">
              <label htmlFor="register-email">Email</label>
              <div className="input-wrap">
                <AtSign size={17} aria-hidden="true" />
                <input
                  id="register-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  maxLength={160}
                  required
                />
              </div>
            </div>

            <div className="field-row">
              <div className="field">
                <label htmlFor="register-password">Password</label>
                <div className="input-wrap">
                  <LockKeyhole size={17} aria-hidden="true" />
                  <input
                    id="register-password"
                    name="new-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    placeholder="At least 8 characters"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    maxLength={128}
                    required
                  />
                </div>
              </div>
              <div className="field">
                <label htmlFor="register-confirm">Confirm password</label>
                <div className="input-wrap">
                  <LockKeyhole size={17} aria-hidden="true" />
                  <input
                    id="register-confirm"
                    name="confirm-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    placeholder="Type it again"
                    value={confirm}
                    onChange={(event) => setConfirm(event.target.value)}
                    maxLength={128}
                    required
                  />
                </div>
              </div>
            </div>

            <label className="check-row">
              <input
                type="checkbox"
                checked={showPassword}
                onChange={(event) => setShowPassword(event.target.checked)}
              />
              <span>Show passwords</span>
            </label>

            {error && (
              <Notice tone="danger" className="form-notice">
                {error}
              </Notice>
            )}

            <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={busy}>
              {busy ? (
                <>
                  <Spinner /> Creating your account…
                </>
              ) : (
                <>
                  Create account <ArrowRight size={18} aria-hidden="true" />
                </>
              )}
            </button>
          </form>

          <p className="auth-switch">
            Already have an account?{' '}
            <Link to={`/login${next ? `?next=${encodeURIComponent(next)}` : ''}`}>Sign in</Link>
          </p>
          <p className="auth-owner-hint">The first account to register becomes the site owner.</p>
        </div>
      </div>
    </section>
  );
}
