import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  Award,
  Ban,
  Clock3,
  LogOut,
  RefreshCw,
  Search,
  ShieldCheck,
  UserRound,
  Users,
  X,
} from 'lucide-react';
import { RANK_PRESETS } from '../../shared/ranks';
import { api, errorMessage, type AdminUser } from '../lib/api';
import { useAuth } from '../lib/auth';
import { formatDate, formatDateTime, formatUntil, roleLabel, timeAgo } from '../lib/format';
import { useToast } from '../components/Toast';
import { Avatar, Badge, Modal, Notice, RankTag, Spinner } from '../components/ui';

type ActionType = 'ban' | 'timeout' | 'kick' | 'rank';
type EffectiveStatus = 'active' | 'timed_out' | 'banned';

function effectiveStatus(user: AdminUser): EffectiveStatus {
  if (user.status === 'banned') return 'banned';
  if (user.timeoutUntil && new Date(user.timeoutUntil).getTime() > Date.now()) return 'timed_out';
  return 'active';
}

function isOnline(user: AdminUser): boolean {
  return Boolean(user.lastSeenAt && Date.now() - new Date(user.lastSeenAt).getTime() < 2 * 60 * 1000);
}

const BAN_DURATIONS = [
  { value: '0', label: 'Permanent (until unbanned)' },
  { value: '1', label: '1 hour' },
  { value: '24', label: '24 hours' },
  { value: '168', label: '7 days' },
  { value: '720', label: '30 days' },
];

const TIMEOUT_DURATIONS = [
  { value: '5', label: '5 minutes' },
  { value: '60', label: '1 hour' },
  { value: '1440', label: '24 hours' },
  { value: '10080', label: '7 days' },
  { value: '43200', label: '30 days' },
];

export function UsersPanel() {
  const { user: actor } = useAuth();
  const { notify } = useToast();

  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  const [actionState, setActionState] = useState<{ type: ActionType; target: AdminUser } | null>(null);
  const [reason, setReason] = useState('');
  const [duration, setDuration] = useState('0');
  const [rankInput, setRankInput] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [rowBusyId, setRowBusyId] = useState<string | null>(null);

  const loadUsers = useCallback(async (silent = false) => {
    if (silent) setRefreshing(true);
    else setLoading(true);
    try {
      const data = await api<{ users: AdminUser[] }>('/admin/users');
      setUsers(data.users);
      setError(null);
    } catch (err) {
      if (!silent) setError(errorMessage(err));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadUsers();
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') void loadUsers(true);
    }, 12_000);
    return () => window.clearInterval(interval);
  }, [loadUsers]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return users.filter((member) => {
      if (
        query &&
        !member.username.toLowerCase().includes(query) &&
        !member.email.toLowerCase().includes(query) &&
        !(member.displayName || '').toLowerCase().includes(query) &&
        !(member.rank || '').toLowerCase().includes(query)
      ) {
        return false;
      }
      if (roleFilter !== 'all' && member.role !== roleFilter) return false;
      if (statusFilter !== 'all' && effectiveStatus(member) !== statusFilter) return false;
      return true;
    });
  }, [users, search, roleFilter, statusFilter]);

  const filtersActive = Boolean(search.trim()) || roleFilter !== 'all' || statusFilter !== 'all';

  const clearFilters = () => {
    setSearch('');
    setRoleFilter('all');
    setStatusFilter('all');
  };

  const openAction = (type: ActionType, target: AdminUser) => {
    setActionState({ type, target });
    setReason('');
    setDuration(type === 'ban' ? '0' : type === 'timeout' ? '60' : '');
    setRankInput(type === 'rank' ? (target.rank || '') : '');
    setActionError(null);
  };

  const closeAction = () => {
    if (busy) return;
    setActionState(null);
    setActionError(null);
  };

  const runQuick = async (target: AdminUser, action: 'unban' | 'untimeout') => {
    setRowBusyId(target.id);
    try {
      const data = await api<{ message: string }>(`/admin/users/${target.id}/action`, {
        method: 'POST',
        body: { action },
      });
      notify(data.message);
      await loadUsers(true);
    } catch (err) {
      notify(errorMessage(err), 'error');
    } finally {
      setRowBusyId(null);
    }
  };

  const submitAction = async () => {
    if (!actionState) return;
    const { type, target } = actionState;
    setBusy(true);
    setActionError(null);
    const payload: Record<string, unknown> = { action: type };
    if (reason.trim()) payload.reason = reason.trim();
    if (type === 'ban') payload.hours = Number(duration);
    if (type === 'timeout') payload.minutes = Number(duration);
    if (type === 'rank') payload.rank = rankInput.trim();
    try {
      const data = await api<{ message: string }>(`/admin/users/${target.id}/action`, {
        method: 'POST',
        body: payload,
      });
      setActionState(null);
      notify(data.message);
      await loadUsers(true);
    } catch (err) {
      setActionError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  let modalTitle = '';
  let modalDescription = '';
  let confirmLabel = 'Confirm';
  let confirmClass = 'btn btn-primary';
  let confirmIcon: ReactNode = <ShieldCheck size={15} aria-hidden="true" />;

  if (actionState) {
    const name = `@${actionState.target.username}`;
    switch (actionState.type) {
      case 'ban':
        modalTitle = `Ban ${name}?`;
        modalDescription =
          'They will be signed out everywhere and cannot sign in until the ban ends or you unban them.';
        confirmLabel = 'Ban member';
        confirmClass = 'btn btn-danger';
        confirmIcon = <Ban size={15} aria-hidden="true" />;
        break;
      case 'timeout':
        modalTitle = `Time out ${name}?`;
        modalDescription =
          'They can still sign in and read, but cannot post in chat, open tickets, or reply until the timeout ends.';
        confirmLabel = 'Start timeout';
        confirmClass = 'btn btn-warn';
        confirmIcon = <Clock3 size={15} aria-hidden="true" />;
        break;
      case 'kick':
        modalTitle = `Sign out ${name}?`;
        modalDescription =
          'This ends every active session on every device right away. They can sign in again unless they are banned or timed out.';
        confirmLabel = 'Sign out everywhere';
        confirmClass = 'btn btn-primary';
        confirmIcon = <LogOut size={15} aria-hidden="true" />;
        break;
      case 'rank':
        modalTitle = `Give a rank to ${name}`;
        modalDescription =
          'Pick one of the 10 ranks. You can give any rank to any member, including yourself. The rank shows on the profile and next to chat messages.';
        confirmLabel = 'Give rank';
        confirmClass = 'btn btn-primary';
        confirmIcon = <Award size={15} aria-hidden="true" />;
        break;
    }
  }

  return (
    <div className="users-panel">
      <div className="panel-head">
        <div>
          <h2>Members</h2>
          <p>Owner only. Ban, time out, sign members out, and give any of the 10 ranks to any member. Bans and timeouts cannot touch the owner account.</p>
        </div>
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => void loadUsers(true)} disabled={refreshing}>
          <RefreshCw size={15} className={refreshing ? 'spin' : ''} aria-hidden="true" /> Refresh
        </button>
      </div>

      <div className="users-toolbar">
        <div className="search-box">
          <Search size={16} aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by username or email"
            aria-label="Search members"
          />
        </div>
        <select
          className="select-control select-inline"
          value={roleFilter}
          onChange={(event) => setRoleFilter(event.target.value)}
          aria-label="Filter by role"
        >
          <option value="all">All roles</option>
          <option value="owner">Owner</option>
          <option value="admin">Admin</option>
          <option value="user">Member</option>
        </select>
        <select
          className="select-control select-inline"
          value={statusFilter}
          onChange={(event) => setStatusFilter(event.target.value)}
          aria-label="Filter by status"
        >
          <option value="all">All statuses</option>
          <option value="active">Active</option>
          <option value="timed_out">In timeout</option>
          <option value="banned">Banned</option>
        </select>
        {filtersActive && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={clearFilters}>
            <X size={14} aria-hidden="true" /> Clear filters
          </button>
        )}
        <span className="toolbar-count">
          <Users size={14} aria-hidden="true" />
          {filtered.length} of {users.length}
        </span>
      </div>

      {error && (
        <div className="admin-error">
          <Notice tone="danger">{error}</Notice>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => void loadUsers()}>
            Try again
          </button>
        </div>
      )}

      {loading && users.length === 0 ? (
        <div className="admin-loading">
          <Spinner size={22} /> Loading members…
        </div>
      ) : (
        <div className="table-wrap">
          <table className="data-table users-table">
            <thead>
              <tr>
                <th>Member</th>
                <th>Role</th>
                <th>Status</th>
                <th>Activity</th>
                <th className="th-actions">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={5}>
                    <div className="table-empty">
                      <UserRound size={24} aria-hidden="true" />
                      <strong>No members match these filters</strong>
                      <p>Try a different search or clear the filters.</p>
                      {filtersActive && (
                        <button type="button" className="btn btn-secondary btn-sm" onClick={clearFilters}>
                          Clear filters
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                filtered.map((member) => {
                  const status = effectiveStatus(member);
                  const self = member.id === actor?.id;
                  const protectedOwner = member.role === 'owner';
                  const canAct = !self && !protectedOwner;
                  const rowBusy = rowBusyId === member.id;
                  const online = isOnline(member);

                  return (
                    <tr key={member.id} className={status === 'banned' ? 'row-banned' : undefined}>
                      <td>
                        <div className="member-cell">
                          <Avatar name={member.username} src={member.avatarUrl || ''} size="md" />
                          <div>
                            <div className="member-name">
                              <strong>{member.displayName || member.username}</strong>
                              {member.displayName && <span className="member-handle">@{member.username}</span>}
                              {self && <Badge tone="neutral">You</Badge>}
                              {online && <span className="online-pill">Online</span>}
                            </div>
                            <span className="member-email">{member.email}</span>
                            <small>
                              {member.messageCount} {member.messageCount === 1 ? 'message' : 'messages'} ·{' '}
                              {member.ticketCount} {member.ticketCount === 1 ? 'ticket' : 'tickets'}
                            </small>
                          </div>
                        </div>
                      </td>
                      <td>
                        <div className="role-cell">
                          <Badge tone={member.role === 'owner' ? 'accent' : member.role === 'admin' ? 'violet' : 'neutral'}>
                            {roleLabel(member.role)}
                          </Badge>
                          <RankTag rank={member.rank} />
                        </div>
                      </td>
                      <td>
                        <div className="status-cell">
                          {status === 'banned' && (
                            <>
                              <Badge tone="danger">Banned</Badge>
                              <small>
                                {member.banUntil ? `Until ${formatDateTime(member.banUntil)}` : 'Permanent'}
                              </small>
                              {member.banReason && (
                                <small className="reason-text" title={member.banReason}>
                                  {member.banReason}
                                </small>
                              )}
                            </>
                          )}
                          {status === 'timed_out' && (
                            <>
                              <Badge tone="warn">In timeout</Badge>
                              <small>{formatUntil(member.timeoutUntil)}</small>
                              {member.timeoutReason && (
                                <small className="reason-text" title={member.timeoutReason}>
                                  {member.timeoutReason}
                                </small>
                              )}
                            </>
                          )}
                          {status === 'active' && <Badge tone="ok">Active</Badge>}
                        </div>
                      </td>
                      <td>
                        <div className="activity-cell">
                          <strong>{online ? 'Online now' : `Seen ${timeAgo(member.lastSeenAt).toLowerCase()}`}</strong>
                          <small>Joined {formatDate(member.createdAt)}</small>
                        </div>
                      </td>
                      <td className="td-actions">
                        {rowBusy ? (
                          <span className="row-busy">
                            <Spinner size={15} /> Working…
                          </span>
                        ) : (
                          <div className="row-actions">
                            {!canAct && (
                              <span className="row-note">
                                {protectedOwner ? 'Protected from bans' : self ? 'This is you' : 'Owner only'}
                              </span>
                            )}
                            {canAct && (status === 'banned' ? (
                              <button
                                type="button"
                                className="btn btn-ok-ghost btn-xs"
                                onClick={() => void runQuick(member, 'unban')}
                                title={`Unban @${member.username}`}
                              >
                                <ShieldCheck size={14} aria-hidden="true" /> Unban
                              </button>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  className="btn btn-danger-ghost btn-xs"
                                  onClick={() => openAction('ban', member)}
                                  title={`Ban @${member.username}`}
                                >
                                  <Ban size={14} aria-hidden="true" /> Ban
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-warn-ghost btn-xs"
                                  onClick={() => openAction('timeout', member)}
                                  title={`Time out @${member.username}`}
                                >
                                  <Clock3 size={14} aria-hidden="true" /> Timeout
                                </button>
                              </>
                            ))}
                            {canAct && status === 'timed_out' && (
                              <button
                                type="button"
                                className="btn btn-ok-ghost btn-xs"
                                onClick={() => void runQuick(member, 'untimeout')}
                                title={`Remove the timeout for @${member.username}`}
                              >
                                <Clock3 size={14} aria-hidden="true" /> Remove timeout
                              </button>
                            )}
                            {canAct && (
                              <button
                                type="button"
                                className="btn btn-secondary btn-xs"
                                onClick={() => openAction('kick', member)}
                                title={`Sign out @${member.username} on every device`}
                              >
                                <LogOut size={14} aria-hidden="true" /> Kick
                              </button>
                            )}
                            <button
                              type="button"
                              className="btn btn-primary btn-xs"
                              onClick={() => openAction('rank', member)}
                              title={`Give a rank to @${member.username}`}
                            >
                              <Award size={14} aria-hidden="true" /> Give rank
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        open={Boolean(actionState)}
        onClose={closeAction}
        title={modalTitle}
        description={modalDescription}
        size="sm"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={closeAction} disabled={busy}>
              Cancel
            </button>
            <button type="button" className={confirmClass} onClick={() => void submitAction()} disabled={busy}>
              {busy ? <Spinner /> : confirmIcon}
              {confirmLabel}
            </button>
          </>
        }
      >
        {actionState && (actionState.type === 'ban' || actionState.type === 'timeout') && (
          <div className="field">
            <label htmlFor="action-duration">
              {actionState.type === 'ban' ? 'Ban duration' : 'Timeout length'}
            </label>
            <select
              id="action-duration"
              className="select-control"
              value={duration}
              onChange={(event) => setDuration(event.target.value)}
              disabled={busy}
            >
              {(actionState.type === 'ban' ? BAN_DURATIONS : TIMEOUT_DURATIONS).map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        )}

        {actionState?.type === 'rank' && (
          <div className="field">
            <label>Pick a rank</label>
            <div className="rank-preset-row">
              {RANK_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  className={`rank-preset-chip${rankInput.trim().toLowerCase() === preset.label.toLowerCase() ? ' active' : ''}`}
                  onClick={() => setRankInput(preset.label)}
                  disabled={busy}
                >
                  {preset.label}
                </button>
              ))}
            </div>
            <p className="field-hint">
              {rankInput.trim() ? `Selected: ${rankInput.trim()}` : 'No rank selected. Saving removes the rank.'}
            </p>
          </div>
        )}

        {actionState &&
          actionState.type !== 'rank' && (
          <div className="field">
            <label htmlFor="action-reason">
              Reason <span className="optional">(optional)</span>
            </label>
            <textarea
              id="action-reason"
              className="textarea-control"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="For example: repeated spam in the lounge"
              rows={3}
              maxLength={300}
              disabled={busy}
            />
            <p className="field-hint">Saved in the activity log. Timeout reasons are visible on the member&apos;s account page.</p>
          </div>
        )}

        {actionState?.type === 'kick' && (
          <Notice tone="info">The member is signed out immediately. Their messages, tickets, and account stay intact.</Notice>
        )}

        {actionError && (
          <Notice tone="danger" className="form-notice">
            {actionError}
          </Notice>
        )}
      </Modal>
    </div>
  );
}
