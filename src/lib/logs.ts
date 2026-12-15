import type { LogEntry } from './api';
import { shortId, titleCase } from './format';

export type LogTone = 'neutral' | 'ok' | 'warn' | 'danger' | 'accent' | 'info' | 'violet';

export interface ActionMeta {
  label: string;
  tone: LogTone;
  category: string;
}

export const ACTION_META: Record<string, ActionMeta> = {
  register: { label: 'Account created', tone: 'ok', category: 'Sign-ins' },
  login: { label: 'Signed in', tone: 'ok', category: 'Sign-ins' },
  login_failed: { label: 'Sign-in failed', tone: 'warn', category: 'Sign-ins' },
  login_banned: { label: 'Banned sign-in blocked', tone: 'danger', category: 'Sign-ins' },
  logout: { label: 'Signed out', tone: 'neutral', category: 'Sign-ins' },
  password_change: { label: 'Password changed', tone: 'info', category: 'Sign-ins' },

  user_ban: { label: 'Member banned', tone: 'danger', category: 'Moderation' },
  user_unban: { label: 'Member unbanned', tone: 'ok', category: 'Moderation' },
  user_timeout: { label: 'Timeout set', tone: 'warn', category: 'Moderation' },
  user_untimeout: { label: 'Timeout removed', tone: 'ok', category: 'Moderation' },
  user_kick: { label: 'Signed out by staff', tone: 'warn', category: 'Moderation' },
  user_promote: { label: 'Promoted to admin', tone: 'violet', category: 'Moderation' },
  user_demote: { label: 'Admin role removed', tone: 'neutral', category: 'Moderation' },
  message_delete: { label: 'Chat message removed', tone: 'warn', category: 'Moderation' },

  ticket_create: { label: 'Ticket opened', tone: 'info', category: 'Tickets' },
  ticket_reply: { label: 'Ticket reply', tone: 'accent', category: 'Tickets' },
  ticket_status: { label: 'Ticket updated', tone: 'info', category: 'Tickets' },

  content_update: { label: 'Website content saved', tone: 'violet', category: 'Website' },
};

export function actionMeta(action: string): ActionMeta {
  return ACTION_META[action] ?? { label: titleCase(action), tone: 'neutral', category: 'Other' };
}

function prettyKey(key: string): string {
  return titleCase(key.replace(/([a-z0-9])([A-Z])/g, '$1 $2'));
}

export function formatLogDetails(details: string | null): string {
  if (!details) return '—';
  try {
    const parsed: unknown = JSON.parse(details);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      const parts = Object.entries(parsed as Record<string, unknown>)
        .filter(([, value]) => value !== null && value !== undefined && value !== '')
        .map(([key, value]) => {
          let shown: string;
          if (typeof value === 'boolean') shown = value ? 'yes' : 'no';
          else if (typeof value === 'object') shown = JSON.stringify(value);
          else shown = String(value);
          return `${prettyKey(key)}: ${shown}`;
        });
      return parts.length > 0 ? parts.join(' · ') : '—';
    }
    return String(parsed);
  } catch {
    return details;
  }
}

export function logTarget(entry: Pick<LogEntry, 'targetType' | 'targetId'>): string {
  if (!entry.targetType) return '—';
  const type = titleCase(entry.targetType);
  if (!entry.targetId) return type;
  if (entry.targetType === 'user' || entry.targetType === 'ticket') {
    return `${type} #${shortId(entry.targetId)}`;
  }
  if (entry.targetType === 'message') return `${type} #${entry.targetId}`;
  if (entry.targetType === 'content') {
    const pageLabels: Record<string, string> = {
      site: 'Brand & navigation',
      home: 'Home page',
      info: 'Information page',
      support: 'Support page',
      chat: 'Chat page',
      design: 'Theme & style',
      layout: 'Page layout & custom blocks',
    };
    return `${type}: ${pageLabels[entry.targetId] ?? entry.targetId}`;
  }
  return `${type}: ${entry.targetId}`;
}
