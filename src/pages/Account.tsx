import { useState, type ChangeEvent, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  CalendarDays,
  Eye,
  EyeOff,
  KeyRound,
  LifeBuoy,
  LogOut,
  Mail,
  MessagesSquare,
  ShieldCheck,
  Sparkles,
  TimerOff,
  UserPen,
  Upload,
} from 'lucide-react';
import { Avatar, Badge, Notice, RankTag, Spinner } from '../components/ui';
import { useToast } from '../components/Toast';
import { api, errorMessage } from '../lib/api';
import { isStaff, isTimedOut, useAuth } from '../lib/auth';
import { useContent } from '../lib/content';
import { formatDate, formatUntil, roleLabel } from '../lib/format';
import { imageFileToDataUrl } from '../lib/image';

export function AccountPage() {
  const { user, setUser, logout } = useAuth();
  const { content } = useContent();
  const { notify } = useToast();
  const navigate = useNavigate();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const [displayNameInput, setDisplayNameInput] = useState(user?.display_name ?? '');
  const [bioInput, setBioInput] = useState(user?.bio ?? '');
  const [avatarInput, setAvatarInput] = useState(user?.avatar_url ?? '');
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileSuccess, setProfileSuccess] = useState<string | null>(null);
  const [profileBusy, setProfileBusy] = useState(false);
  const [avatarBusy, setAvatarBusy] = useState(false);

  if (!user) return null;

  const staff = isStaff(user);
  const timedOut = isTimedOut(user);

  const handlePasswordChange = async (event: FormEvent) => {
    event.preventDefault();
    setPasswordError(null);
    setPasswordSuccess(null);
    if (!currentPassword) {
      setPasswordError('Enter your current password.');
      return;
    }
    if (newPassword.length < 8) {
      setPasswordError('New password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('The new passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      const data = await api<{ message: string }>('/auth/password', {
        method: 'POST',
        body: { currentPassword, newPassword },
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordSuccess(data.message);
      notify('Password updated.');
    } catch (err) {
      setPasswordError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleAvatarFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setProfileError(null);
    setProfileSuccess(null);
    setAvatarBusy(true);
    try {
      const dataUrl = await imageFileToDataUrl(file, { maxWidth: 320, maxHeight: 320, maxBytes: 120_000 });
      setAvatarInput(dataUrl);
    } catch (err) {
      setProfileError(errorMessage(err));
    } finally {
      setAvatarBusy(false);
    }
  };

  const handleProfileSave = async (event: FormEvent) => {
    event.preventDefault();
    setProfileError(null);
    setProfileSuccess(null);
    if (avatarInput && !/^(https?:\/\/|data:image\/)/i.test(avatarInput.trim())) {
      setProfileError('Avatar must be an http(s) image link or an uploaded image.');
      return;
    }
    setProfileBusy(true);
    try {
      const data = await api<{ user: typeof user; message: string }>('/auth/profile', {
        method: 'PATCH',
        body: { displayName: displayNameInput, bio: bioInput, avatarUrl: avatarInput.trim() },
      });
      setUser(data.user);
      setProfileSuccess(data.message);
      notify('Profile updated.');
    } catch (err) {
      setProfileError(errorMessage(err));
    } finally {
      setProfileBusy(false);
    }
  };

  const handleLogout = async () => {
    setSigningOut(true);
    await logout();
    notify('You are signed out.', 'info');
    navigate('/');
  };

  return (
    <>
      <section className="page-hero page-hero-compact">
        <div className="page-hero-glow" aria-hidden="true" />
        <div className="container">
          <span className="eyebrow">My account</span>
          <h1>Hello, {user.username}.</h1>
          <p>Manage your details, security, and the places you visit on {content.site.brand.name}.</p>
        </div>
      </section>

      <section className="section section-tight">
        <div className="container account-grid">
          <div className="account-card account-profile">
            <div className="account-identity">
              <Avatar name={user.username} src={user.avatar_url} size="xl" />
              <div>
                <h2>{user.display_name || user.username}</h2>
                {user.display_name && <p className="account-username">@{user.username}</p>}
                <p className="account-email">
                  <Mail size={15} aria-hidden="true" />
                  {user.email}
                </p>
                <div className="badge-row">
                  <Badge tone={user.role === 'owner' ? 'accent' : user.role === 'admin' ? 'violet' : 'neutral'}>
                    {roleLabel(user.role)}
                  </Badge>
                  <RankTag rank={user.rank} />
                  {timedOut ? (
                    <Badge tone="warn">
                      <TimerOff size={13} aria-hidden="true" /> Timed out
                    </Badge>
                  ) : (
                    <Badge tone="ok">Active</Badge>
                  )}
                </div>
              </div>
            </div>

            {timedOut && (
              <Notice tone="warn" className="account-timeout">
                <strong>You are in a timeout.</strong>
                <p>
                  You can read chat and tickets, but you cannot post or open new tickets until{' '}
                  {formatUntil(user.timeout_until)}.
                </p>
                {user.timeout_reason && <p>Reason: {user.timeout_reason}</p>}
              </Notice>
            )}

            <dl className="profile-facts">
              <div>
                <dt>
                  <CalendarDays size={15} aria-hidden="true" /> Member since
                </dt>
                <dd>{formatDate(user.created_at)}</dd>
              </div>
              <div>
                <dt>
                  <ShieldCheck size={15} aria-hidden="true" /> Account type
                </dt>
                <dd>{roleLabel(user.role)}</dd>
              </div>
              {user.rank && (
                <div>
                  <dt>
                    <Sparkles size={15} aria-hidden="true" /> Rank
                  </dt>
                  <dd>
                    <RankTag rank={user.rank} />
                  </dd>
                </div>
              )}
            </dl>
            {user.bio && <p className="account-bio">{user.bio}</p>}

            <div className="account-links">
              <Link to="/chat" className="account-quick-link">
                <span className="quick-icon">
                  <MessagesSquare size={19} aria-hidden="true" />
                </span>
                <span>
                  <strong>Community chat</strong>
                  <small>Jump into a room</small>
                </span>
                <ArrowRight size={17} aria-hidden="true" />
              </Link>
              <Link to="/support" className="account-quick-link">
                <span className="quick-icon">
                  <LifeBuoy size={19} aria-hidden="true" />
                </span>
                <span>
                  <strong>Support desk</strong>
                  <small>Open or follow a ticket</small>
                </span>
                <ArrowRight size={17} aria-hidden="true" />
              </Link>
              {staff && (
                <Link to="/admin" className="account-quick-link quick-link-staff">
                  <span className="quick-icon">
                    <ShieldCheck size={19} aria-hidden="true" />
                  </span>
                  <span>
                    <strong>Admin panel</strong>
                    <small>Members, tickets, editor, and logs</small>
                  </span>
                  <ArrowRight size={17} aria-hidden="true" />
                </Link>
              )}
            </div>
          </div>

          <div className="account-card">
            <div className="account-card-head">
              <span className="account-card-icon">
                <UserPen size={19} aria-hidden="true" />
              </span>
              <div>
                <h2>Edit profile</h2>
                <p>Change your display name, bio, and avatar. Everyone can see these on your messages and profile.</p>
              </div>
            </div>

            <form onSubmit={handleProfileSave} noValidate>
              <div className="field">
                <label htmlFor="profile-display">Display name</label>
                <div className="input-wrap">
                  <input
                    id="profile-display"
                    type="text"
                    value={displayNameInput}
                    onChange={(event) => setDisplayNameInput(event.target.value)}
                    placeholder={user.username}
                    maxLength={40}
                  />
                </div>
                <p className="field-hint">Leave it empty to show your username.</p>
              </div>
              <div className="field">
                <label htmlFor="profile-bio">Bio</label>
                <textarea
                  id="profile-bio"
                  className="textarea-control"
                  value={bioInput}
                  onChange={(event) => setBioInput(event.target.value)}
                  placeholder="Tell people a little about yourself or the work you do."
                  rows={3}
                  maxLength={300}
                />
              </div>
              <div className="field">
                <label htmlFor="profile-avatar">Avatar image link</label>
                <div className="input-wrap">
                  <input
                    id="profile-avatar"
                    type="text"
                    value={avatarInput.startsWith('data:') ? '' : avatarInput}
                    onChange={(event) => setAvatarInput(event.target.value)}
                    placeholder="https://example.com/avatar.png"
                  />
                </div>
                <div className="profile-avatar-row">
                  <Avatar name={user.username} src={avatarInput} size="md" />
                  <label className="btn btn-secondary btn-sm profile-upload">
                    {avatarBusy ? <Spinner size={15} /> : <Upload size={15} aria-hidden="true" />}
                    {avatarBusy ? 'Preparing…' : 'Upload picture'}
                    <input type="file" accept="image/*" onChange={(event) => void handleAvatarFile(event)} disabled={avatarBusy} />
                  </label>
                  {avatarInput && (
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => setAvatarInput('')}>
                      Remove
                    </button>
                  )}
                </div>
                <p className="field-hint">Paste a link or upload a picture from your device. Uploaded pictures are shrunk to fit.</p>
              </div>

              {profileError && (
                <Notice tone="danger" className="form-notice">
                  {profileError}
                </Notice>
              )}
              {profileSuccess && (
                <Notice tone="ok" className="form-notice">
                  {profileSuccess}
                </Notice>
              )}

              <button type="submit" className="btn btn-primary" disabled={profileBusy || avatarBusy}>
                {profileBusy ? (
                  <>
                    <Spinner /> Saving…
                  </>
                ) : (
                  <>
                    <UserPen size={16} aria-hidden="true" />
                    Save profile
                  </>
                )}
              </button>
            </form>
          </div>

          <div className="account-card">
            <div className="account-card-head">
              <span className="account-card-icon">
                <KeyRound size={19} aria-hidden="true" />
              </span>
              <div>
                <h2>Change password</h2>
                <p>Use at least 8 characters. Other devices will be signed out.</p>
              </div>
            </div>

            <form onSubmit={handlePasswordChange} noValidate>
              <div className="field">
                <label htmlFor="account-current">Current password</label>
                <div className="input-wrap">
                  <input
                    id="account-current"
                    type={showPasswords ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={currentPassword}
                    onChange={(event) => setCurrentPassword(event.target.value)}
                    placeholder="Your current password"
                  />
                </div>
              </div>
              <div className="field-row">
                <div className="field">
                  <label htmlFor="account-new">New password</label>
                  <div className="input-wrap">
                    <input
                      id="account-new"
                      type={showPasswords ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={newPassword}
                      onChange={(event) => setNewPassword(event.target.value)}
                      placeholder="At least 8 characters"
                    />
                  </div>
                </div>
                <div className="field">
                  <label htmlFor="account-confirm">Confirm new password</label>
                  <div className="input-wrap">
                    <input
                      id="account-confirm"
                      type={showPasswords ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(event) => setConfirmPassword(event.target.value)}
                      placeholder="Type it again"
                    />
                  </div>
                </div>
              </div>

              <label className="check-row">
                <input
                  type="checkbox"
                  checked={showPasswords}
                  onChange={(event) => setShowPasswords(event.target.checked)}
                />
                <span>Show passwords</span>
              </label>

              {passwordError && (
                <Notice tone="danger" className="form-notice">
                  {passwordError}
                </Notice>
              )}
              {passwordSuccess && (
                <Notice tone="ok" className="form-notice">
                  {passwordSuccess}
                </Notice>
              )}

              <button type="submit" className="btn btn-primary" disabled={busy}>
                {busy ? (
                  <>
                    <Spinner /> Updating…
                  </>
                ) : (
                  <>
                    {showPasswords ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
                    Update password
                  </>
                )}
              </button>
            </form>

            <div className="account-signout">
              <div>
                <h3>Sign out</h3>
                <p>Sign out of this browser. Your chats and tickets stay saved.</p>
              </div>
              <button type="button" className="btn btn-danger-ghost" onClick={handleLogout} disabled={signingOut}>
                {signingOut ? <Spinner /> : <LogOut size={16} aria-hidden="true" />}
                Sign out
              </button>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
