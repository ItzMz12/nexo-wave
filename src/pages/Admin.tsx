import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ArrowUpRight,
  Ban,
  Clock3,
  LayoutDashboard,
  LifeBuoy,
  MessageSquare,
  PenLine,
  RefreshCw,
  ScrollText,
  ShieldCheck,
  Ticket,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { api, errorMessage, type LogEntry, type Stats } from '../lib/api';
import { useAuth } from '../lib/auth';
import { formatDateTime, roleLabel, timeAgo } from '../lib/format';
import { actionMeta, logTarget } from '../lib/logs';
import { Avatar, Badge, Notice, Spinner } from '../components/ui';
import { TicketBoard } from '../components/TicketBoard';
import { UsersPanel } from '../admin/UsersPanel';
import { LogsPanel } from '../admin/LogsPanel';
import { EditorPanel } from '../admin/EditorPanel';

type TabId = 'overview' | 'users' | 'tickets' | 'editor' | 'logs';

const TABS: { id: TabId; label: string; icon: LucideIcon }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'users', label: 'Members', icon: Users },
  { id: 'tickets', label: 'Tickets', icon: LifeBuoy },
  { id: 'editor', label: 'Website editor', icon: PenLine },
  { id: 'logs', label: 'Activity log', icon: ScrollText },
];

function isTab(value: string | null): value is TabId {
  return value === 'overview' || value === 'users' || value === 'tickets' || value === 'editor' || value === 'logs';
}

export function AdminPage() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get('tab');
  const tab: TabId = isTab(tabParam) ? tabParam : 'overview';

  if (!user) return null;

  const changeTab = (next: TabId) => {
    setSearchParams(next === 'overview' ? {} : { tab: next }, { replace: true });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <>
      <section className="page-hero page-hero-compact admin-hero">
        <div className="page-hero-glow" aria-hidden="true" />
        <div className="container">
          <div className="admin-hero-row">
            <div>
              <span className="eyebrow">
                <ShieldCheck size={14} aria-hidden="true" /> Owner area
              </span>
              <h1>Admin panel</h1>
              <p>Owner only. Manage members, give ranks, answer tickets, edit every page, and review the activity log.</p>
            </div>
            <div className="admin-hero-user">
              <Avatar name={user.username} size="md" />
              <div>
                <strong>{user.username}</strong>
                <small>{roleLabel(user.role)}</small>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="section section-tight admin-section">
        <div className="container">
          <div className="admin-tabs" role="tablist" aria-label="Admin sections">
            {TABS.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  id={`admin-tab-${item.id}`}
                  aria-selected={tab === item.id}
                  aria-controls={`admin-panel-${item.id}`}
                  className={`admin-tab${tab === item.id ? ' active' : ''}`}
                  onClick={() => changeTab(item.id)}
                >
                  <Icon size={17} aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          <div
            className="admin-panel"
            id={`admin-panel-${tab}`}
            role="tabpanel"
            aria-labelledby={`admin-tab-${tab}`}
          >
            {tab === 'overview' && <OverviewPanel onNavigate={changeTab} />}
            {tab === 'users' && <UsersPanel />}
            {tab === 'tickets' && <TicketBoard all />}
            {tab === 'editor' && <EditorPanel />}
            {tab === 'logs' && <LogsPanel />}
          </div>
        </div>
      </section>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Overview                                                            */
/* ------------------------------------------------------------------ */

function OverviewPanel({ onNavigate }: { onNavigate: (tab: TabId) => void }) {
  const { user } = useAuth();
  const [stats, setStats] = useState<Stats | null>(null);
  const [recent, setRecent] = useState<LogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (silent = false) => {
    if (silent) setRefreshing(true);
    else setLoading(true);
    try {
      const data = await api<{ stats: Stats; recentLogs: LogEntry[] }>('/admin/stats');
      setStats(data.stats);
      setRecent(data.recentLogs);
      setError(null);
    } catch (err) {
      if (!silent) setError(errorMessage(err));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void load();
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') void load(true);
    }, 12_000);
    return () => window.clearInterval(interval);
  }, [load]);

  if (loading && !stats) {
    return (
      <div className="admin-loading">
        <Spinner size={22} /> Loading overview…
      </div>
    );
  }

  if (error && !stats) {
    return (
      <div className="admin-error">
        <Notice tone="danger">{error}</Notice>
        <button type="button" className="btn btn-secondary" onClick={() => void load()}>
          <RefreshCw size={15} aria-hidden="true" /> Try again
        </button>
      </div>
    );
  }

  if (!stats) return null;

  const cards: { label: string; value: number; icon: LucideIcon; tone: string; tab: TabId }[] = [
    { label: 'Total members', value: stats.users, icon: Users, tone: 'teal', tab: 'users' },
    { label: 'Open tickets', value: stats.openTickets, icon: LifeBuoy, tone: 'amber', tab: 'tickets' },
    { label: 'Chat messages', value: stats.messages, icon: MessageSquare, tone: 'blue', tab: 'logs' },
    { label: 'Actions logged', value: stats.logs, icon: ScrollText, tone: 'violet', tab: 'logs' },
  ];

  const miniStats: { label: string; value: number; icon: LucideIcon }[] = [
    { label: 'Owner accounts', value: stats.admins, icon: ShieldCheck },
    { label: 'In timeout', value: stats.timedOut, icon: Clock3 },
    { label: 'Banned', value: stats.banned, icon: Ban },
    { label: 'Tickets all time', value: stats.totalTickets, icon: Ticket },
  ];

  const quickActions: { tab: TabId; label: string; text: string; icon: LucideIcon }[] = [
    { tab: 'users', label: 'Manage members', text: 'Ban, time out, kick, or give ranks', icon: Users },
    { tab: 'tickets', label: 'Answer tickets', text: 'Read and reply to every thread', icon: LifeBuoy },
    { tab: 'editor', label: 'Edit the website', text: 'Change every page from one place', icon: PenLine },
    { tab: 'logs', label: 'Review the activity log', text: 'See who did what and when', icon: ScrollText },
  ];

  return (
    <div className="overview">
      <div className="overview-greeting">
        <div>
          <h2>Welcome back, {user?.username}.</h2>
          <p>Here is what is happening across the community right now.</p>
        </div>
        <div className="live-indicator">
          <span className="live-dot" aria-hidden="true" />
          Live overview
          <button
            type="button"
            className="icon-btn icon-btn-sm"
            onClick={() => void load(true)}
            aria-label="Refresh overview"
            title="Refresh overview"
            disabled={refreshing}
          >
            <RefreshCw size={14} className={refreshing ? 'spin' : ''} aria-hidden="true" />
          </button>
        </div>
      </div>

      {error && (
        <Notice tone="danger" className="overview-notice">
          {error}
        </Notice>
      )}

      <div className="stat-cards">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.label}
              type="button"
              className={`stat-card stat-${card.tone}`}
              onClick={() => onNavigate(card.tab)}
              title={`Open ${card.label.toLowerCase()}`}
            >
              <span className="stat-icon">
                <Icon size={21} aria-hidden="true" />
              </span>
              <span className="stat-value">{card.value.toLocaleString()}</span>
              <span className="stat-label">{card.label}</span>
              <ArrowUpRight size={15} className="stat-arrow" aria-hidden="true" />
            </button>
          );
        })}
      </div>

      <div className="mini-stats">
        {miniStats.map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.label} className="mini-stat">
              <Icon size={16} aria-hidden="true" />
              <strong>{item.value.toLocaleString()}</strong>
              <span>{item.label}</span>
            </div>
          );
        })}
      </div>

      <div className="overview-grid">
        <section className="overview-card">
          <div className="overview-card-head">
            <div>
              <h3>Recent activity</h3>
              <p>The latest entries from the activity log.</p>
            </div>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => onNavigate('logs')}>
              View full log <ArrowUpRight size={14} aria-hidden="true" />
            </button>
          </div>
          {recent.length === 0 ? (
            <div className="overview-empty">
              <ScrollText size={24} aria-hidden="true" />
              <p>No activity yet. Sign-ins, edits, and moderation actions will appear here.</p>
            </div>
          ) : (
            <ul className="recent-list">
              {recent.map((entry) => {
                const meta = actionMeta(entry.action);
                return (
                  <li key={entry.id}>
                    <span className="recent-dot" aria-hidden="true" />
                    <div className="recent-main">
                      <div>
                        <strong>{meta.label}</strong>
                        <Badge tone={meta.tone}>{meta.category}</Badge>
                      </div>
                      <p>
                        {entry.actorUsername ? `@${entry.actorUsername}` : 'Guest'} · {logTarget(entry)}
                      </p>
                    </div>
                    <time dateTime={entry.createdAt} title={formatDateTime(entry.createdAt)}>
                      {timeAgo(entry.createdAt)}
                    </time>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="overview-card">
          <div className="overview-card-head">
            <div>
              <h3>Quick actions</h3>
              <p>Jump straight to the tool you need.</p>
            </div>
          </div>
          <div className="quick-actions">
            {quickActions.map((action) => {
              const Icon = action.icon;
              return (
                <button key={action.tab} type="button" className="quick-action" onClick={() => onNavigate(action.tab)}>
                  <span className="quick-action-icon">
                    <Icon size={19} aria-hidden="true" />
                  </span>
                  <span>
                    <strong>{action.label}</strong>
                    <small>{action.text}</small>
                  </span>
                  <ArrowUpRight size={16} aria-hidden="true" />
                </button>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
