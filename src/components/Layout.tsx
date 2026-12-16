import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowUpRight,
  LogOut,
  Mail,
  Menu,
  ShieldCheck,
  UserRound,
  X,
} from 'lucide-react';
import { useAuth } from '../lib/auth';
import { useContent } from '../lib/content';
import { useToast } from './Toast';
import { Avatar } from './ui';
import { applyTheme, readStoredTheme, THEMES, type ThemeId } from '../lib/theme';

function ThemeSwitcher({
  theme,
  onChange,
  className = '',
}: {
  theme: ThemeId;
  onChange: (theme: ThemeId) => void;
  className?: string;
}) {
  return (
    <div className={`theme-switcher ${className}`.trim()} role="group" aria-label="Theme and background">
      {THEMES.map((item) => (
        <button
          key={item.id}
          type="button"
          className={`theme-btn theme-btn-${item.id}${theme === item.id ? ' active' : ''}`}
          onClick={() => onChange(item.id)}
          aria-label={`${item.label} theme: ${item.hint}`}
          aria-pressed={theme === item.id}
          title={`${item.label} — ${item.hint}`}
        >
          <span className="theme-dot" aria-hidden="true" />
        </button>
      ))}
    </div>
  );
}

export function Layout() {
  const { content } = useContent();
  const { user, logout } = useAuth();
  const { notify } = useToast();
  const location = useLocation();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [theme, setTheme] = useState<ThemeId>(() => readStoredTheme());

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  const brand = content.site.brand;
  const nav = content.site.nav;

  useEffect(() => {
    setMenuOpen(false);
    if (!location.hash) window.scrollTo({ top: 0, behavior: 'auto' });
  }, [location.pathname, location.hash]);

  useEffect(() => {
    document.body.style.overflow = menuOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [menuOpen]);

  const staff = user?.role === 'owner';
  const mark = (brand.mark || brand.name.charAt(0) || 'N').slice(0, 2);

  const links = [
    { to: '/', label: nav.home, end: true },
    { to: '/info', label: nav.info, end: false },
    { to: '/support', label: nav.support, end: false },
    { to: '/chat', label: nav.chat, end: false },
  ];

  const handleLogout = async () => {
    await logout();
    setMenuOpen(false);
    notify('You are signed out.', 'info');
    navigate('/');
  };

  const navClass = ({ isActive }: { isActive: boolean }) => `nav-link${isActive ? ' active' : ''}`;

  return (
    <div className="app-shell">
      {brand.announcementEnabled && brand.announcement.trim() && (
        <div className="announcement">
          <div className="container announcement-inner">
            <span className="announcement-dot" aria-hidden="true" />
            <span>{brand.announcement}</span>
          </div>
        </div>
      )}

      <header className="site-header">
        <div className="container header-inner">
          <Link to="/" className="brand" aria-label={`${brand.name} home`}>
            <span className="brand-mark">{mark}</span>
            <span className="brand-text">
              <span className="brand-name">{brand.name}</span>
              <span className="brand-tiny">{brand.kicker}</span>
            </span>
          </Link>

          <nav className="desktop-nav" aria-label="Main navigation">
            {links.map((link) => (
              <NavLink key={link.to} to={link.to} end={link.end} className={navClass}>
                {link.label}
              </NavLink>
            ))}
          </nav>

          <div className="header-actions">
            <ThemeSwitcher theme={theme} onChange={setTheme} />
            {user ? (
              <>
                {staff && (
                  <Link to="/admin" className="btn btn-ghost btn-sm header-admin-link">
                    <ShieldCheck size={16} aria-hidden="true" />
                    {nav.admin}
                  </Link>
                )}
                <Link to="/account" className="user-chip" title={nav.account}>
                  <Avatar name={user.username} src={user.avatar_url} size="sm" />
                  <span className="user-chip-name">{user.display_name || user.username}</span>
                </Link>
                <button type="button" className="icon-btn" onClick={handleLogout} aria-label={nav.logout} title={nav.logout}>
                  <LogOut size={17} aria-hidden="true" />
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className="btn btn-ghost btn-sm">
                  {nav.login}
                </Link>
                <Link to="/register" className="btn btn-primary btn-sm">
                  {nav.register}
                  <ArrowUpRight size={15} aria-hidden="true" />
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            className="icon-btn menu-btn"
            onClick={() => setMenuOpen((open) => !open)}
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={menuOpen}
          >
            {menuOpen ? <X size={21} aria-hidden="true" /> : <Menu size={21} aria-hidden="true" />}
          </button>
        </div>
      </header>

      {menuOpen && (
        <div className="mobile-menu" role="dialog" aria-modal="true" aria-label="Site menu">
          <nav className="mobile-links" aria-label="Mobile navigation">
            {links.map((link) => (
              <NavLink key={link.to} to={link.to} end={link.end} className={navClass}>
                {link.label}
              </NavLink>
            ))}
          </nav>
          <div className="mobile-theme">
            <span>Theme</span>
            <ThemeSwitcher theme={theme} onChange={setTheme} />
          </div>
          <div className="mobile-account">
            {user ? (
              <>
                <Link to="/account" className="mobile-account-link">
                  <Avatar name={user.username} size="sm" />
                  <span>
                    <strong>{user.username}</strong>
                    <small>{nav.account}</small>
                  </span>
                </Link>
                {staff && (
                  <Link to="/admin" className="mobile-account-link">
                    <span className="mobile-icon">
                      <ShieldCheck size={18} aria-hidden="true" />
                    </span>
                    <span>
                      <strong>{nav.admin}</strong>
                      <small>Owner tools</small>
                    </span>
                  </Link>
                )}
                <button type="button" className="btn btn-secondary btn-block" onClick={handleLogout}>
                  <LogOut size={16} aria-hidden="true" />
                  {nav.logout}
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className="btn btn-secondary btn-block">
                  <UserRound size={16} aria-hidden="true" />
                  {nav.login}
                </Link>
                <Link to="/register" className="btn btn-primary btn-block">
                  {nav.register}
                  <ArrowUpRight size={16} aria-hidden="true" />
                </Link>
              </>
            )}
          </div>
        </div>
      )}

      <main className="site-main">
        <Outlet />
      </main>

      <footer className="site-footer">
        <div className="container footer-grid">
          <div className="footer-brand">
            <Link to="/" className="brand">
              <span className="brand-mark">{mark}</span>
              <span className="brand-name">{brand.name}</span>
            </Link>
            <p>{brand.tagline}</p>
            {brand.discordUrl && (
              <a className="footer-mail" href={brand.discordUrl} target="_blank" rel="noreferrer">
                <UserRound size={15} aria-hidden="true" />
                {brand.discordLabel || 'Join our Discord'}
              </a>
            )}
            {brand.supportEmail && (
              <a className="footer-mail" href={`mailto:${brand.supportEmail}`}>
                <Mail size={15} aria-hidden="true" />
                {brand.supportEmail}
              </a>
            )}
          </div>
          <div className="footer-col">
            <h3>{content.site.footer.exploreTitle}</h3>
            <Link to="/">{nav.home}</Link>
            <Link to="/info">{nav.info}</Link>
            <Link to="/support">{nav.support}</Link>
            <Link to="/chat">{nav.chat}</Link>
            {staff && <Link to="/admin">{nav.admin}</Link>}
          </div>
          <div className="footer-col">
            <h3>{content.site.footer.spaceTitle}</h3>
            {user ? (
              <>
                <Link to="/account">{nav.account}</Link>
                <button type="button" className="footer-link-btn" onClick={handleLogout}>
                  {nav.logout}
                </button>
              </>
            ) : (
              <>
                <Link to="/login">{nav.login}</Link>
                <Link to="/register">{nav.register}</Link>
              </>
            )}
          </div>
        </div>
        <div className="container footer-bottom">
          <span>{brand.footerText}</span>
          <span className="footer-badge">{content.site.footer.badge}</span>
        </div>
      </footer>
    </div>
  );
}
