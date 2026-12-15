import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ChevronLeft, ChevronRight, RefreshCw, ScrollText, Search } from 'lucide-react';
import { api, errorMessage, type LogsResponse } from '../lib/api';
import { formatDateTime, timeAgo } from '../lib/format';
import { actionMeta, formatLogDetails, logTarget } from '../lib/logs';
import { Badge, Notice, Spinner } from '../components/ui';

const CATEGORIES = [
  { id: 'all', label: 'All activity' },
  { id: 'auth', label: 'Sign-ins' },
  { id: 'moderation', label: 'Moderation' },
  { id: 'tickets', label: 'Tickets' },
  { id: 'content', label: 'Website edits' },
];

export function LogsPanel() {
  const [data, setData] = useState<LogsResponse | null>(null);
  const [page, setPage] = useState(1);
  const [category, setCategory] = useState('all');
  const [qInput, setQInput] = useState('');
  const [query, setQuery] = useState('');
  const [auto, setAuto] = useState(true);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /* Debounce typing so the log does not refetch on every keystroke. */
  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setQuery(qInput.trim());
      setPage(1);
    }, 350);
    return () => window.clearTimeout(timeout);
  }, [qInput]);

  const load = useCallback(
    async (silent = false) => {
      if (silent) setRefreshing(true);
      else setLoading(true);
      try {
        const params = new URLSearchParams({ page: String(page), limit: '25', category });
        if (query) params.set('q', query);
        const result = await api<LogsResponse>(`/admin/logs?${params.toString()}`);
        if (page > result.pages) {
          setPage(result.pages);
          return;
        }
        setData(result);
        setError(null);
      } catch (err) {
        if (!silent) setError(errorMessage(err));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [page, category, query],
  );

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!auto) return;
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') void load(true);
    }, 8000);
    return () => window.clearInterval(interval);
  }, [auto, load]);

  const submitSearch = (event: FormEvent) => {
    event.preventDefault();
    setQuery(qInput.trim());
    setPage(1);
  };

  const changeCategory = (next: string) => {
    setCategory(next);
    setPage(1);
  };

  const logs = data?.logs ?? [];
  const from = data && data.total > 0 ? (data.page - 1) * data.limit + 1 : 0;
  const to = data ? Math.min(data.total, data.page * data.limit) : 0;

  return (
    <div className="logs-panel">
      <div className="panel-head">
        <div>
          <h2>Activity log</h2>
          <p>Every sensitive action is recorded here: sign-ins, moderation, tickets, and website edits.</p>
        </div>
        <div className="logs-head-actions">
          <label className="switch-row" title="Reload the log every 8 seconds">
            <input type="checkbox" checked={auto} onChange={(event) => setAuto(event.target.checked)} />
            <span className="switch-track" aria-hidden="true">
              <span />
            </span>
            <span>Auto refresh</span>
          </label>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => void load(true)}
            disabled={refreshing || loading}
          >
            <RefreshCw size={15} className={refreshing || loading ? 'spin' : ''} aria-hidden="true" /> Refresh
          </button>
        </div>
      </div>

      <div className="logs-toolbar">
        <div className="filter-pills logs-categories" role="group" aria-label="Filter log by category">
          {CATEGORIES.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`filter-pill${category === item.id ? ' active' : ''}`}
              onClick={() => changeCategory(item.id)}
              aria-pressed={category === item.id}
            >
              {item.label}
            </button>
          ))}
        </div>
        <form className="search-box logs-search" onSubmit={submitSearch} role="search">
          <Search size={16} aria-hidden="true" />
          <input
            type="search"
            value={qInput}
            onChange={(event) => setQInput(event.target.value)}
            placeholder="Search action, actor, target, or details"
            aria-label="Search activity log"
          />
        </form>
      </div>

      {error && (
        <div className="admin-error">
          <Notice tone="danger">{error}</Notice>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => void load()}>
            Try again
          </button>
        </div>
      )}

      {loading && !data ? (
        <div className="admin-loading">
          <Spinner size={22} /> Loading activity…
        </div>
      ) : (
        <>
          <div className={`table-wrap logs-table-wrap${loading ? ' is-loading' : ''}`}>
            <table className="data-table logs-table">
              <thead>
                <tr>
                  <th>When</th>
                  <th>Actor</th>
                  <th>Action</th>
                  <th>Target</th>
                  <th>Details</th>
                  <th>IP</th>
                </tr>
              </thead>
              <tbody>
                {logs.length === 0 ? (
                  <tr>
                    <td colSpan={6}>
                      <div className="table-empty">
                        <ScrollText size={24} aria-hidden="true" />
                        <strong>No log entries match these filters</strong>
                        <p>Actions appear here as soon as they happen. Try clearing the search or category.</p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  logs.map((entry) => {
                    const meta = actionMeta(entry.action);
                    return (
                      <tr key={entry.id}>
                        <td className="log-when">
                          <strong>{formatDateTime(entry.createdAt)}</strong>
                          <small>{timeAgo(entry.createdAt)}</small>
                        </td>
                        <td>
                          {entry.actorUsername ? (
                            <span className="log-actor">@{entry.actorUsername}</span>
                          ) : (
                            <span className="log-guest">Guest</span>
                          )}
                        </td>
                        <td>
                          <div className="log-action-cell">
                            <Badge tone={meta.tone}>{meta.label}</Badge>
                            <code>{entry.action}</code>
                          </div>
                        </td>
                        <td>
                          <span className="log-target" title={entry.targetId ?? undefined}>
                            {logTarget(entry)}
                          </span>
                        </td>
                        <td>
                          <span className="log-details" title={entry.details ?? undefined}>
                            {formatLogDetails(entry.details)}
                          </span>
                        </td>
                        <td>
                          <code className="log-ip">{entry.ip ?? '—'}</code>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {data && (
            <div className="logs-footer">
              <span>
                Showing {from}–{to} of {data.total.toLocaleString()} entries
                {data.now && <span className="logs-updated"> · updated {timeAgo(data.now)}</span>}
              </span>
              <div className="pagination">
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setPage((current) => Math.max(1, current - 1))}
                  disabled={data.page <= 1 || loading}
                >
                  <ChevronLeft size={15} aria-hidden="true" /> Previous
                </button>
                <span className="pagination-count">
                  Page {data.page} of {data.pages}
                </span>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setPage((current) => Math.min(data.pages, current + 1))}
                  disabled={data.page >= data.pages || loading}
                >
                  Next <ChevronRight size={15} aria-hidden="true" />
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
