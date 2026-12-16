import { Hono } from 'hono';
import { CONTENT_KEYS, DEFAULT_CONTENT, mergeContent } from '../../shared/content';
import type { ContentKey } from '../../shared/content';
import { clearExpiredModeration, countRows, logAction, nowIso } from '../db';
import { canonicalRank } from '../../shared/ranks';
import { isValidId, isValidUuid, readBody } from '../lib';
import type { AppEnv, Role, UserRow } from '../types';

export const adminRoutes = new Hono<AppEnv>();

/* ------------------------------------------------------------------ */
/* Shared helpers                                                      */
/* ------------------------------------------------------------------ */

interface LogRow {
  id: number;
  actor_id: string | null;
  actor_username: string | null;
  action: string;
  target_type: string | null;
  target_id: string | null;
  details: string | null;
  ip: string | null;
  created_at: string;
}

function serializeLog(row: LogRow) {
  return {
    id: row.id,
    actorId: row.actor_id,
    actorUsername: row.actor_username,
    action: row.action,
    targetType: row.target_type,
    targetId: row.target_id,
    details: row.details,
    ip: row.ip,
    createdAt: row.created_at,
  };
}

const LOG_CATEGORIES: Record<string, string[]> = {
  auth: ['register', 'login', 'login_failed', 'login_banned', 'logout', 'password_change', 'profile_update'],
  moderation: [
    'user_ban',
    'user_unban',
    'user_timeout',
    'user_untimeout',
    'user_kick',
    'user_promote',
    'user_demote',
    'user_rank',
    'message_delete',
  ],
  tickets: ['ticket_create', 'ticket_reply', 'ticket_status'],
  content: ['content_update'],
};

/* ------------------------------------------------------------------ */
/* Overview                                                            */
/* ------------------------------------------------------------------ */

adminRoutes.get('/stats', async (c) => {
  const db = c.env.DB;
  await clearExpiredModeration(db);
  const now = nowIso();

  const [users, admins, banned, timedOut, messages, openTickets, totalTickets, logs] = await Promise.all([
    countRows(db, `SELECT COUNT(*) AS count FROM users`),
    countRows(db, `SELECT COUNT(*) AS count FROM users WHERE role = 'owner'`),
    countRows(db, `SELECT COUNT(*) AS count FROM users WHERE status = 'banned'`),
    countRows(db, `SELECT COUNT(*) AS count FROM users WHERE timeout_until IS NOT NULL AND timeout_until > ?`, now),
    countRows(db, `SELECT COUNT(*) AS count FROM messages WHERE deleted_at IS NULL`),
    countRows(db, `SELECT COUNT(*) AS count FROM tickets WHERE status IN ('open', 'in_progress')`),
    countRows(db, `SELECT COUNT(*) AS count FROM tickets`),
    countRows(db, `SELECT COUNT(*) AS count FROM audit_logs`),
  ]);

  const recent = await db
    .prepare(
      `SELECT id, actor_id, actor_username, action, target_type, target_id, details, ip, created_at
       FROM audit_logs ORDER BY id DESC LIMIT 8`,
    )
    .all<LogRow>();

  return c.json({
    stats: { users, admins, banned, timedOut, messages, openTickets, totalTickets, logs },
    recentLogs: (recent.results ?? []).map(serializeLog),
  });
});

/* ------------------------------------------------------------------ */
/* Members                                                             */
/* ------------------------------------------------------------------ */

interface AdminUserRow {
  id: string;
  username: string;
  email: string;
  role: Role;
  status: 'active' | 'banned';
  timeout_until: string | null;
  timeout_reason: string | null;
  ban_reason: string | null;
  ban_until: string | null;
  created_at: string;
  last_seen_at: string | null;
  rank: string | null;
  display_name: string | null;
  bio: string | null;
  avatar_url: string | null;
  message_count: number;
  ticket_count: number;
}

adminRoutes.get('/users', async (c) => {
  const db = c.env.DB;
  await clearExpiredModeration(db);
  const result = await db
    .prepare(
      `SELECT u.id, u.username, u.email, u.role, u.status, u.timeout_until, u.timeout_reason, u.ban_reason,
              u.ban_until, u.created_at, u.last_seen_at, u.rank, u.display_name, u.bio, u.avatar_url,
              (SELECT COUNT(*) FROM messages m WHERE m.user_id = u.id AND m.deleted_at IS NULL) AS message_count,
              (SELECT COUNT(*) FROM tickets t WHERE t.user_id = u.id) AS ticket_count
       FROM users u
       ORDER BY CASE u.role WHEN 'owner' THEN 0 WHEN 'admin' THEN 1 ELSE 2 END, u.created_at ASC
       LIMIT 500`,
    )
    .all<AdminUserRow>();

  return c.json({
    users: (result.results ?? []).map((row) => ({
      id: row.id,
      username: row.username,
      email: row.email,
      role: row.role,
      status: row.status,
      timeoutUntil: row.timeout_until,
      timeoutReason: row.timeout_reason,
      banReason: row.ban_reason,
      banUntil: row.ban_until,
      createdAt: row.created_at,
      lastSeenAt: row.last_seen_at,
      rank: row.rank ?? '',
      displayName: row.display_name ?? '',
      bio: row.bio ?? '',
      avatarUrl: row.avatar_url ?? '',
      messageCount: Number(row.message_count ?? 0),
      ticketCount: Number(row.ticket_count ?? 0),
    })),
  });
});

/**
 * Moderation actions: ban, unban, timeout, untimeout, kick, rank.
 * Only the owner can open the admin panel and use these actions. The owner account is protected.
 */
adminRoutes.post('/users/:id/action', async (c) => {
  const actor = c.get('user')!;
  const targetId = c.req.param('id');
  if (!isValidUuid(targetId)) return c.json({ error: 'Member not found.' }, 404);

  const db = c.env.DB;
  await clearExpiredModeration(db);
  const target = await db.prepare(`SELECT * FROM users WHERE id = ?`).bind(targetId).first<UserRow>();
  if (!target) return c.json({ error: 'Member not found.' }, 404);

  const body = await readBody(c);
  if (!body) return c.json({ error: 'Invalid request.' }, 400);
  const action = typeof body.action === 'string' ? body.action : '';
  const reason = typeof body.reason === 'string' ? body.reason.trim().slice(0, 300) : '';

  if (action !== 'rank') {
    if (target.role === 'owner') {
      return c.json({ error: 'The owner account is protected and cannot be moderated.' }, 400);
    }
    if (target.id === actor.id) {
      return c.json({ error: 'You cannot moderate your own account.' }, 400);
    }
  }

  const actorRef = { id: actor.id, username: actor.username };
  const now = nowIso();
  let message = '';

  switch (action) {
    case 'ban': {
      const rawHours = body.hours;
      const hours = rawHours === undefined || rawHours === null ? 0 : Number(rawHours);
      if (!Number.isFinite(hours) || hours < 0 || hours > 24 * 365) {
        return c.json({ error: 'Ban duration must be between 0 hours (permanent) and one year.' }, 400);
      }
      const banUntil = hours > 0 ? new Date(Date.now() + hours * 60 * 60 * 1000).toISOString() : null;
      await db.batch([
        db
          .prepare(
            `UPDATE users SET status = 'banned', ban_reason = ?, ban_until = ?, timeout_until = NULL, timeout_reason = NULL
             WHERE id = ?`,
          )
          .bind(reason || null, banUntil, target.id),
        db.prepare(`DELETE FROM sessions WHERE user_id = ?`).bind(target.id),
      ]);
      await logAction(db, c, actorRef, 'user_ban', 'user', target.id, {
        username: target.username,
        reason: reason || null,
        durationHours: hours > 0 ? hours : null,
        permanent: hours === 0,
        until: banUntil,
      });
      message = hours > 0 ? `@${target.username} is banned until ${banUntil}.` : `@${target.username} is banned.`;
      break;
    }

    case 'unban': {
      if (target.status !== 'banned') return c.json({ error: 'This account is not banned.' }, 400);
      await db
        .prepare(`UPDATE users SET status = 'active', ban_reason = NULL, ban_until = NULL WHERE id = ?`)
        .bind(target.id)
        .run();
      await logAction(db, c, actorRef, 'user_unban', 'user', target.id, {
        username: target.username,
        reason: reason || null,
      });
      message = `@${target.username} is unbanned.`;
      break;
    }

    case 'timeout': {
      if (target.status === 'banned') {
        return c.json({ error: 'Unban this member before setting a timeout.' }, 400);
      }
      const minutes = Number(body.minutes);
      if (!Number.isFinite(minutes) || minutes < 1 || minutes > 43_200) {
        return c.json({ error: 'Timeout must be between 1 minute and 30 days.' }, 400);
      }
      const until = new Date(Date.now() + Math.round(minutes) * 60 * 1000).toISOString();
      await db
        .prepare(`UPDATE users SET timeout_until = ?, timeout_reason = ? WHERE id = ?`)
        .bind(until, reason || null, target.id)
        .run();
      await logAction(db, c, actorRef, 'user_timeout', 'user', target.id, {
        username: target.username,
        reason: reason || null,
        minutes: Math.round(minutes),
        until,
      });
      message = `@${target.username} is timed out until ${until}.`;
      break;
    }

    case 'untimeout': {
      if (!target.timeout_until || target.timeout_until <= now) {
        return c.json({ error: 'This member is not in a timeout.' }, 400);
      }
      await db
        .prepare(`UPDATE users SET timeout_until = NULL, timeout_reason = NULL WHERE id = ?`)
        .bind(target.id)
        .run();
      await logAction(db, c, actorRef, 'user_untimeout', 'user', target.id, {
        username: target.username,
        reason: reason || null,
      });
      message = `The timeout for @${target.username} was removed.`;
      break;
    }

    case 'kick': {
      const result = await db.prepare(`DELETE FROM sessions WHERE user_id = ?`).bind(target.id).run();
      await logAction(db, c, actorRef, 'user_kick', 'user', target.id, {
        username: target.username,
        reason: reason || null,
        sessionsEnded: result.meta.changes,
      });
      message = `@${target.username} was signed out on every device.`;
      break;
    }

    case 'rank': {
      if (actor.role !== 'owner') {
        return c.json({ error: 'Only the owner can give ranks.' }, 403);
      }
      // The owner can give any rank to any account, including their own.
      if (typeof body.rank !== 'string') return c.json({ error: 'Choose one of the 10 ranks or leave it empty.' }, 400);
      const rank = canonicalRank(body.rank);
      if (body.rank.trim() && !rank) {
        return c.json({ error: 'Choose one of the 10 ranks. Leave the rank empty to remove it.' }, 400);
      }
      await db.prepare(`UPDATE users SET rank = ? WHERE id = ?`).bind(rank, target.id).run();
      await logAction(db, c, actorRef, 'user_rank', 'user', target.id, {
        username: target.username,
        rank: rank || null,
      });
      message = rank
        ? `@${target.username} is now a ${rank}.`
        : `The rank for @${target.username} was removed.`;
      break;
    }

    default:
      return c.json({ error: 'Unknown moderation action.' }, 400);
  }

  return c.json({ ok: true, message, action, targetId: target.id });
});

/* ------------------------------------------------------------------ */
/* Activity log                                                        */
/* ------------------------------------------------------------------ */

adminRoutes.get('/logs', async (c) => {
  const db = c.env.DB;
  const page = Math.max(1, Math.floor(Number(c.req.query('page')) || 1));
  const limit = Math.min(100, Math.max(1, Math.floor(Number(c.req.query('limit')) || 25)));
  const category = c.req.query('category') ?? 'all';
  const q = (c.req.query('q') ?? '').trim().slice(0, 100);

  const where: string[] = [];
  const binds: unknown[] = [];

  if (category !== 'all' && LOG_CATEGORIES[category]) {
    const actions = LOG_CATEGORIES[category];
    where.push(`action IN (${actions.map(() => '?').join(', ')})`);
    binds.push(...actions);
  }
  if (q) {
    where.push(
      `(action LIKE ? OR COALESCE(actor_username, '') LIKE ? OR COALESCE(target_id, '') LIKE ?
        OR COALESCE(target_type, '') LIKE ? OR COALESCE(details, '') LIKE ?)`,
    );
    const like = `%${q}%`;
    binds.push(like, like, like, like, like);
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

  const total = await countRows(db, `SELECT COUNT(*) AS count FROM audit_logs ${whereSql}`, ...binds);
  const rows = await db
    .prepare(
      `SELECT id, actor_id, actor_username, action, target_type, target_id, details, ip, created_at
       FROM audit_logs ${whereSql} ORDER BY id DESC LIMIT ? OFFSET ?`,
    )
    .bind(...binds, limit, (page - 1) * limit)
    .all<LogRow>();

  return c.json({
    logs: (rows.results ?? []).map(serializeLog),
    total,
    page,
    limit,
    pages: Math.max(1, Math.ceil(total / limit)),
    categories: Object.keys(LOG_CATEGORIES),
    now: nowIso(),
  });
});

/* ------------------------------------------------------------------ */
/* Website editor                                                      */
/* ------------------------------------------------------------------ */

adminRoutes.put('/content/:key', async (c) => {
  const key = c.req.param('key');
  if (!CONTENT_KEYS.includes(key as ContentKey)) {
    return c.json({ error: 'That page section does not exist.' }, 404);
  }
  const contentKey = key as ContentKey;
  const body = await readBody(c);
  if (!body) return c.json({ error: 'Invalid content.' }, 400);

  const serializedSize = JSON.stringify(body).length;
  if (serializedSize > 80_000) {
    return c.json({ error: 'This content is too large. Keep each section under 80 KB.' }, 413);
  }

  const db = c.env.DB;
  const existing = await db
    .prepare(`SELECT value FROM content WHERE key = ?`)
    .bind(contentKey)
    .first<{ value: string }>();

  let saved: unknown = DEFAULT_CONTENT[contentKey];
  if (existing) {
    try {
      saved = mergeContent(DEFAULT_CONTENT[contentKey], JSON.parse(existing.value) as unknown);
    } catch {
      saved = DEFAULT_CONTENT[contentKey];
    }
  }

  // Merge over the saved value so a partial update cannot wipe untouched fields.
  const next = mergeContent(saved, body);

  if (contentKey === 'chat') {
    const rooms = (next as typeof DEFAULT_CONTENT.chat).rooms;
    if (!Array.isArray(rooms)) return c.json({ error: 'Rooms must be a list.' }, 400);
    if (rooms.length > 12) return c.json({ error: 'Keep the number of rooms at 12 or fewer.' }, 400);
    for (const room of rooms) {
      if (!room || typeof room !== 'object') return c.json({ error: 'Each room needs a name and ID.' }, 400);
      if (!isValidId(room.id)) return c.json({ error: 'A room has an invalid ID.' }, 400);
      if (typeof room.name !== 'string' || room.name.trim().length < 1 || room.name.trim().length > 40) {
        return c.json({ error: 'Room names must be between 1 and 40 characters.' }, 400);
      }
      if (typeof room.description !== 'string' || room.description.length > 140) {
        return c.json({ error: 'Room descriptions must be 140 characters or fewer.' }, 400);
      }
    }
  }

  const now = nowIso();
  const statements = [
    db
      .prepare(
        `INSERT INTO content (key, value, updated_at, updated_by) VALUES (?, ?, ?, ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at, updated_by = excluded.updated_by`,
      )
      .bind(contentKey, JSON.stringify(next), now, c.get('user')!.id),
  ];

  if (contentKey === 'chat') {
    const rooms = (next as typeof DEFAULT_CONTENT.chat).rooms;
    for (const room of rooms) {
      statements.push(
        db
          .prepare(`UPDATE rooms SET name = ?, description = ? WHERE id = ?`)
          .bind(room.name.trim(), room.description.trim(), room.id),
      );
    }
  }

  await db.batch(statements);

  const oldObj = saved as Record<string, unknown>;
  const newObj = next as Record<string, unknown>;
  const changedSections = Object.keys(newObj).filter(
    (section) => JSON.stringify(oldObj[section]) !== JSON.stringify(newObj[section]),
  );

  const user = c.get('user')!;
  await logAction(db, c, { id: user.id, username: user.username }, 'content_update', 'content', contentKey, {
    page: contentKey,
    changedSections,
    editorRole: user.role,
  });

  return c.json({
    ok: true,
    key: contentKey,
    updatedAt: now,
    changedSections,
    message:
      changedSections.length > 0
        ? `Saved. ${changedSections.length} section${changedSections.length === 1 ? '' : 's'} updated.`
        : 'Saved. Nothing was changed.',
  });
});
