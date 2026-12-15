import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from 'react';
import {
  ArrowRight,
  Clock3,
  LifeBuoy,
  Lock,
  MessageSquare,
  Plus,
  Send,
  TimerOff,
  UserRound,
  XCircle,
} from 'lucide-react';
import {
  ApiError,
  api,
  errorMessage,
  type Ticket,
  type TicketDetail,
} from '../lib/api';
import { isTimedOut, useAuth } from '../lib/auth';
import { useContent } from '../lib/content';
import { formatDateTime, formatUntil, shortId, timeAgo, titleCase } from '../lib/format';
import { useToast } from './Toast';
import { Avatar, Badge, Modal, Notice, Spinner } from './ui';

const STATUSES = ['open', 'in_progress', 'resolved', 'closed'] as const;
const PRIORITIES = ['low', 'normal', 'high', 'urgent'] as const;
const CATEGORIES = ['general', 'account', 'bug', 'billing', 'feedback'] as const;

const STATUS_LABELS: Record<string, string> = {
  open: 'Open',
  in_progress: 'In progress',
  resolved: 'Resolved',
  closed: 'Closed',
};

const CATEGORY_LABELS: Record<string, string> = {
  general: 'General question',
  account: 'Account help',
  bug: 'Bug report',
  billing: 'Billing',
  feedback: 'Feedback',
};

function statusTone(status: string): 'accent' | 'warn' | 'ok' | 'neutral' {
  if (status === 'open') return 'accent';
  if (status === 'in_progress') return 'warn';
  if (status === 'resolved') return 'ok';
  return 'neutral';
}

function priorityTone(priority: string): 'danger' | 'warn' | 'info' | 'neutral' {
  if (priority === 'urgent') return 'danger';
  if (priority === 'high') return 'warn';
  if (priority === 'normal') return 'info';
  return 'neutral';
}

function statusLabel(status: string): string {
  return STATUS_LABELS[status] ?? titleCase(status);
}

/**
 * Ticket list + conversation thread.
 * `all` shows every ticket and staff controls; it is used in the admin panel.
 */
export function TicketBoard({ all = false }: { all?: boolean }) {
  const { user, refresh } = useAuth();
  const { content } = useContent();
  const { notify } = useToast();
  const support = content.support;

  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [listLoading, setListLoading] = useState(true);
  const [listError, setListError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>('all');

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<TicketDetail | null>(null);
  const [threadLoading, setThreadLoading] = useState(false);
  const [threadError, setThreadError] = useState<string | null>(null);
  const threadRef = useRef<HTMLElement>(null);

  const [reply, setReply] = useState('');
  const [replyError, setReplyError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);

  const [showNew, setShowNew] = useState(false);
  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState('general');
  const [priority, setPriority] = useState('normal');
  const [newBody, setNewBody] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const canManage = Boolean(all && user && (user.role === 'owner' || user.role === 'admin'));
  const timedOut = isTimedOut(user);

  const loadTickets = useCallback(
    async (silent = false) => {
      if (!silent) setListLoading(true);
      try {
        const data = await api<{ tickets: Ticket[] }>(`/tickets${all ? '?scope=all' : ''}`);
        setTickets(data.tickets);
        setListError(null);
        setSelectedId((current) => {
          if (current && data.tickets.some((ticket) => ticket.id === current)) return current;
          return data.tickets[0]?.id ?? null;
        });
      } catch (err) {
        if (!silent) setListError(errorMessage(err));
      } finally {
        if (!silent) setListLoading(false);
      }
    },
    [all],
  );

  useEffect(() => {
    void loadTickets();
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') void loadTickets(true);
    }, 6000);
    return () => window.clearInterval(interval);
  }, [loadTickets]);

  const loadDetail = useCallback(
    async (silent = false) => {
      if (!selectedId) {
        setDetail(null);
        setThreadLoading(false);
        return;
      }
      if (!silent) setThreadLoading(true);
      try {
        const data = await api<TicketDetail>(`/tickets/${selectedId}`);
        setDetail(data);
        setThreadError(null);
      } catch (err) {
        if (!silent) setThreadError(errorMessage(err));
      } finally {
        setThreadLoading(false);
      }
    },
    [selectedId],
  );

  useEffect(() => {
    setDetail(null);
    setReply('');
    setReplyError(null);
    setThreadError(null);
    if (!selectedId) return;
    void loadDetail();
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') void loadDetail(true);
    }, 4000);
    return () => window.clearInterval(interval);
  }, [selectedId, loadDetail]);

  const selectTicket = (id: string) => {
    setSelectedId(id);
    if (window.innerWidth < 940) {
      window.setTimeout(() => threadRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
    }
  };

  const filteredTickets = useMemo(
    () => (statusFilter === 'all' ? tickets : tickets.filter((ticket) => ticket.status === statusFilter)),
    [tickets, statusFilter],
  );

  const counts = useMemo(() => {
    const result: Record<string, number> = { all: tickets.length };
    for (const ticket of tickets) result[ticket.status] = (result[ticket.status] ?? 0) + 1;
    return result;
  }, [tickets]);

  const refreshUserIfTimedOut = (err: unknown) => {
    if (err instanceof ApiError && err.code === 'TIMED_OUT') void refresh();
  };

  const openTicketForm = () => {
    if (timedOut) {
      notify('You cannot open a ticket during a timeout.', 'error');
      return;
    }
    setFormError(null);
    setShowNew(true);
  };

  const createTicket = async (event: FormEvent) => {
    event.preventDefault();
    setFormError(null);
    if (subject.trim().length < 3) {
      setFormError('Give your ticket a subject of at least 3 characters.');
      return;
    }
    if (newBody.trim().length < 5) {
      setFormError('Tell us a little more so we can help (at least 5 characters).');
      return;
    }
    setCreating(true);
    try {
      const data = await api<{ ticket: Ticket }>('/tickets', {
        method: 'POST',
        body: { subject: subject.trim(), category, priority, body: newBody.trim() },
      });
      setShowNew(false);
      setSubject('');
      setCategory('general');
      setPriority('normal');
      setNewBody('');
      setStatusFilter('all');
      notify('Ticket opened. Our team will reply in this thread.');
      setSelectedId(data.ticket.id);
      await loadTickets(true);
    } catch (err) {
      setFormError(errorMessage(err));
      refreshUserIfTimedOut(err);
    } finally {
      setCreating(false);
    }
  };

  const sendReply = async (event: FormEvent) => {
    event.preventDefault();
    if (!selectedId || !reply.trim() || sending) return;
    setSending(true);
    setReplyError(null);
    try {
      const data = await api<TicketDetail & { ok: boolean }>(`/tickets/${selectedId}/messages`, {
        method: 'POST',
        body: { body: reply.trim() },
      });
      setDetail({ ticket: data.ticket, messages: data.messages });
      setReply('');
      notify('Reply sent.');
      await loadTickets(true);
    } catch (err) {
      setReplyError(errorMessage(err));
      refreshUserIfTimedOut(err);
    } finally {
      setSending(false);
    }
  };

  const patchTicket = async (patch: { status?: string; priority?: string }) => {
    if (!selectedId) return;
    setUpdating(true);
    setThreadError(null);
    try {
      await api(`/tickets/${selectedId}`, { method: 'PATCH', body: patch });
      notify('Ticket updated.');
      await loadDetail(true);
      await loadTickets(true);
    } catch (err) {
      const message = errorMessage(err);
      setThreadError(message);
      notify(message, 'error');
    } finally {
      setUpdating(false);
      setConfirmClose(false);
    }
  };

  return (
    <div className="ticket-board">
      <aside className="ticket-list-panel">
        <div className="ticket-list-head">
          <div>
            <h3>{all ? 'All tickets' : support.ticketTitle}</h3>
            <p>{all ? 'Every conversation from every member.' : support.ticketText}</p>
          </div>
          {!all && (
            <button type="button" className="btn btn-primary btn-sm" onClick={openTicketForm}>
              <Plus size={16} aria-hidden="true" />
              New ticket
            </button>
          )}
        </div>

        {!all && timedOut && (
          <Notice tone="warn" className="ticket-timeout-note">
            You are in a timeout until {formatUntil(user?.timeout_until)}. You cannot open or reply to tickets right now.
          </Notice>
        )}

        {all && (
          <div className="filter-pills" role="group" aria-label="Filter tickets by status">
            {['all', ...STATUSES].map((status) => (
              <button
                key={status}
                type="button"
                className={`filter-pill${statusFilter === status ? ' active' : ''}`}
                onClick={() => setStatusFilter(status)}
              >
                {status === 'all' ? 'All' : statusLabel(status)}
                <span>{counts[status] ?? 0}</span>
              </button>
            ))}
          </div>
        )}

        {listError && (
          <Notice tone="danger" className="ticket-list-notice">
            {listError}
          </Notice>
        )}

        {listLoading ? (
          <div className="ticket-list-loading">
            <Spinner size={20} /> Loading tickets…
          </div>
        ) : filteredTickets.length === 0 ? (
          <div className="ticket-empty">
            <MessageSquare size={26} aria-hidden="true" />
            <h4>{all ? 'No tickets here' : support.emptyTitle}</h4>
            <p>{all ? 'Try another status filter.' : support.emptyText}</p>
            {!all && (
              <button type="button" className="btn btn-secondary btn-sm" onClick={openTicketForm}>
                <Plus size={15} aria-hidden="true" /> Open a ticket
              </button>
            )}
          </div>
        ) : (
          <div className="ticket-list">
            {filteredTickets.map((ticket) => (
              <button
                key={ticket.id}
                type="button"
                className={`ticket-item${selectedId === ticket.id ? ' active' : ''}`}
                onClick={() => selectTicket(ticket.id)}
              >
                <div className="ticket-item-top">
                  <Badge tone={statusTone(ticket.status)}>{statusLabel(ticket.status)}</Badge>
                  <span className="ticket-short">#{shortId(ticket.id)}</span>
                </div>
                <strong>{ticket.subject}</strong>
                <div className="ticket-item-meta">
                  {all && (
                    <span>
                      <UserRound size={12} aria-hidden="true" /> {ticket.user.username}
                    </span>
                  )}
                  <span>
                    <Clock3 size={12} aria-hidden="true" /> {timeAgo(ticket.updatedAt)}
                  </span>
                  <span>
                    {ticket.messageCount} {ticket.messageCount === 1 ? 'message' : 'messages'}
                  </span>
                </div>
              </button>
            ))}
          </div>
        )}
      </aside>

      <section className="ticket-thread-panel" ref={threadRef} aria-live="polite">
        {threadError && !detail && (
          <div className="thread-state">
            <Notice tone="danger">{threadError}</Notice>
          </div>
        )}

        {!selectedId && !listLoading && !threadError && (
          <div className="thread-placeholder">
            <span className="thread-placeholder-icon">
              <LifeBuoy size={28} aria-hidden="true" />
            </span>
            <h3>{all ? 'Choose a ticket to read it' : 'Your support conversations live here'}</h3>
            <p>
              {all
                ? 'Pick a ticket on the left to read the thread, reply, or change its status.'
                : 'Open a ticket and every reply from our team will appear in this space.'}
            </p>
            {!all && (
              <button type="button" className="btn btn-primary" onClick={openTicketForm}>
                <Plus size={16} aria-hidden="true" /> Open a ticket
              </button>
            )}
          </div>
        )}

        {selectedId && threadLoading && !detail && (
          <div className="thread-state">
            <Spinner size={22} /> Loading conversation…
          </div>
        )}

        {selectedId && detail && (
          <>
            <header className="thread-head">
              <div className="thread-head-top">
                <div>
                  <span className="thread-id">#{shortId(detail.ticket.id)}</span>
                  <h3>{detail.ticket.subject}</h3>
                </div>
                {!canManage && detail.ticket.status !== 'closed' && (
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => setConfirmClose(true)}>
                    <XCircle size={15} aria-hidden="true" /> Close ticket
                  </button>
                )}
              </div>
              <div className="thread-meta">
                <Badge tone={statusTone(detail.ticket.status)}>{statusLabel(detail.ticket.status)}</Badge>
                <Badge tone={priorityTone(detail.ticket.priority)}>
                  {titleCase(detail.ticket.priority)} priority
                </Badge>
                <span>
                  <UserRound size={13} aria-hidden="true" /> {detail.ticket.user.username}
                </span>
                <span>
                  <Clock3 size={13} aria-hidden="true" /> Updated {timeAgo(detail.ticket.updatedAt)}
                </span>
                <span className="thread-category">{CATEGORY_LABELS[detail.ticket.category] ?? titleCase(detail.ticket.category)}</span>
              </div>

              {canManage && (
                <div className="thread-staff-controls">
                  <label>
                    <span>Status</span>
                    <select
                      className="select-control select-sm"
                      value={detail.ticket.status}
                      disabled={updating}
                      onChange={(event) => void patchTicket({ status: event.target.value })}
                    >
                      {STATUSES.map((status) => (
                        <option key={status} value={status}>
                          {statusLabel(status)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    <span>Priority</span>
                    <select
                      className="select-control select-sm"
                      value={detail.ticket.priority}
                      disabled={updating}
                      onChange={(event) => void patchTicket({ priority: event.target.value })}
                    >
                      {PRIORITIES.map((value) => (
                        <option key={value} value={value}>
                          {titleCase(value)}
                        </option>
                      ))}
                    </select>
                  </label>
                  {updating && (
                    <span className="inline-saving">
                      <Spinner size={14} /> Saving…
                    </span>
                  )}
                </div>
              )}
            </header>

            {threadError && (
              <div className="thread-inline-notice">
                <Notice tone="danger">{threadError}</Notice>
              </div>
            )}

            <div className="thread-scroll">
              {detail.messages.length === 0 ? (
                <p className="thread-no-messages">No messages yet.</p>
              ) : (
                detail.messages.map((message) => {
                  const mine = message.author.id === user?.id;
                  const staffMessage = message.author.role !== 'user';
                  return (
                    <div
                      key={message.id}
                      className={`thread-msg${mine ? ' own' : ''}${staffMessage ? ' staff' : ''}`}
                    >
                      <Avatar name={message.author.username} size="sm" />
                      <div className="thread-msg-body">
                        <div className="thread-msg-meta">
                          <strong>{message.author.username}</strong>
                          {staffMessage && <Badge tone="violet">Staff</Badge>}
                          {mine && <span className="you-tag">You</span>}
                          <time dateTime={message.createdAt}>{formatDateTime(message.createdAt)}</time>
                        </div>
                        <p>{message.body}</p>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {detail.ticket.status === 'closed' ? (
              <div className="thread-closed">
                <Lock size={16} aria-hidden="true" />
                This ticket is closed. Open a new ticket if you need more help.
              </div>
            ) : timedOut ? (
              <div className="thread-closed thread-timeout">
                <TimerOff size={16} aria-hidden="true" />
                You are in a timeout until {formatUntil(user?.timeout_until)}. You cannot reply right now.
              </div>
            ) : (
              <form className="thread-composer" onSubmit={sendReply}>
                <textarea
                  value={reply}
                  onChange={(event) => setReply(event.target.value)}
                  placeholder={canManage ? 'Write a reply to the member…' : 'Add a reply…'}
                  rows={3}
                  maxLength={5000}
                  aria-label="Ticket reply"
                />
                {replyError && (
                  <Notice tone="danger" className="composer-notice">
                    {replyError}
                  </Notice>
                )}
                <div className="composer-foot">
                  <span>{reply.length}/5000</span>
                  <button type="submit" className="btn btn-primary" disabled={sending || !reply.trim()}>
                    {sending ? <Spinner /> : <Send size={16} aria-hidden="true" />}
                    Send reply
                  </button>
                </div>
              </form>
            )}
          </>
        )}
      </section>

      <Modal
        open={showNew}
        onClose={() => {
          if (!creating) setShowNew(false);
        }}
        title="Open a support ticket"
        description="Tell us what happened. You can follow every reply in this thread."
      >
        <form className="ticket-form" onSubmit={createTicket} noValidate>
          {timedOut && (
            <Notice tone="warn">
              You are in a timeout until {formatUntil(user?.timeout_until)}. You cannot open a ticket right now.
            </Notice>
          )}
          <div className="field">
            <label htmlFor="ticket-subject">Subject</label>
            <input
              id="ticket-subject"
              type="text"
              className="text-control"
              value={subject}
              onChange={(event) => setSubject(event.target.value)}
              placeholder="A short summary of your question"
              maxLength={120}
              autoFocus
            />
          </div>
          <div className="field-row">
            <div className="field">
              <label htmlFor="ticket-category">Category</label>
              <select
                id="ticket-category"
                className="select-control"
                value={category}
                onChange={(event) => setCategory(event.target.value)}
              >
                {CATEGORIES.map((value) => (
                  <option key={value} value={value}>
                    {CATEGORY_LABELS[value]}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="ticket-priority">Priority</label>
              <select
                id="ticket-priority"
                className="select-control"
                value={priority}
                onChange={(event) => setPriority(event.target.value)}
              >
                {PRIORITIES.map((value) => (
                  <option key={value} value={value}>
                    {titleCase(value)}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="field">
            <label htmlFor="ticket-body">How can we help?</label>
            <textarea
              id="ticket-body"
              className="textarea-control"
              value={newBody}
              onChange={(event) => setNewBody(event.target.value)}
              placeholder="Share the details. What did you expect, and what happened instead?"
              rows={6}
              maxLength={5000}
            />
          </div>
          {formError && <Notice tone="danger">{formError}</Notice>}
          <div className="modal-actions">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setShowNew(false)}
              disabled={creating}
            >
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={creating || timedOut}>
              {creating ? (
                <>
                  <Spinner /> Opening…
                </>
              ) : (
                <>
                  <Plus size={16} aria-hidden="true" /> Open ticket
                </>
              )}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={confirmClose}
        onClose={() => {
          if (!updating) setConfirmClose(false);
        }}
        title="Close this ticket?"
        description="You can still read the conversation, but you will not be able to reply unless staff reopen it."
        size="sm"
        footer={
          <>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setConfirmClose(false)}
              disabled={updating}
            >
              Keep it open
            </button>
            <button
              type="button"
              className="btn btn-danger"
              onClick={() => void patchTicket({ status: 'closed' })}
              disabled={updating}
            >
              {updating ? <Spinner /> : <Lock size={15} aria-hidden="true" />} Close ticket
            </button>
          </>
        }
      />
    </div>
  );
}
