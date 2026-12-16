import { Hono } from 'hono';
import { CONTENT_KEYS, DEFAULT_CONTENT } from '../../shared/content';
import type { ContentKey } from '../../shared/content';
import { logAction, newId, nowIso } from '../db';
import {
  isStaff,
  isTimedOut,
  isValidUuid,
  readBody,
  requireAuth,
  timeoutMessage,
} from '../lib';
import type { AppEnv, Role } from '../types';

export const communityRoutes = new Hono<AppEnv>();

/* ------------------------------------------------------------------ */
/* Website content                                                     */
/* ------------------------------------------------------------------ */

communityRoutes.get('/content', async (c) => {
  const rows = await c.env.DB.prepare(`SELECT key, value, updated_at FROM content`).all<{
    key: string;
    value: string;
    updated_at: string;
  }>();

  const content: Record<string, unknown> = {};
  let updatedAt = '';
  for (const key of CONTENT_KEYS) {
    content[key] = DEFAULT_CONTENT[key];
  }
  for (const row of rows.results ?? []) {
    if (!CONTENT_KEYS.includes(row.key as ContentKey)) continue;
    try {
      content[row.key] = JSON.parse(row.value) as unknown;
    } catch {
      // A damaged row falls back to the safe default.
    }
    if (row.updated_at > updatedAt) updatedAt = row.updated_at;
  }
  return c.json({ content, updatedAt: updatedAt || nowIso() });
});

/* ------------------------------------------------------------------ */
/* Chat                                                                */
/* ------------------------------------------------------------------ */

interface RoomRow {
  id: string;
  name: string;
  description: string;
  post_role: string;
  position: number;
}

interface MessageRow {
  id: number;
  room_id: string;
  body: string;
  created_at: string;
  deleted_at: string | null;
  user_id: string;
  username: string;
  role: Role;
  rank?: string | null;
  display_name?: string | null;
  avatar_url?: string | null;
}

const REMOVED_MESSAGE = 'This message was removed by a moderator.';
const MAX_MESSAGE_LENGTH = 2000;

function serializeMessage(row: Omit<MessageRow, 'body' | 'deleted_at'> & { body: string; deleted: boolean }) {
  return {
    id: row.id,
    roomId: row.room_id,
    body: row.body,
    createdAt: row.created_at,
    deleted: row.deleted,
    user: {
      id: row.user_id,
      username: row.username,
      role: row.role,
      rank: row.rank ?? '',
      displayName: row.display_name ?? '',
      avatarUrl: row.avatar_url ?? '',
    },
  };
}

async function fetchRoomMessages(db: AppEnv['Bindings']['DB'], roomId: string) {
  const result = await db
    .prepare(
      `SELECT m.id, m.room_id, m.body, m.created_at, m.deleted_at, m.user_id, u.username, u.role,
              u.rank, u.display_name, u.avatar_url
       FROM messages m JOIN users u ON u.id = m.user_id
       WHERE m.room_id = ? ORDER BY m.id DESC LIMIT 150`,
    )
    .bind(roomId)
    .all<MessageRow>();
  return (result.results ?? []).reverse().map((row) => {
    const deleted = Boolean(row.deleted_at);
    return serializeMessage({
      id: row.id,
      room_id: row.room_id,
      body: deleted ? REMOVED_MESSAGE : row.body,
      created_at: row.created_at,
      user_id: row.user_id,
      username: row.username,
      role: row.role,
      rank: row.rank,
      display_name: row.display_name,
      avatar_url: row.avatar_url,
      deleted,
    });
  });
}

communityRoutes.get('/chat/rooms', requireAuth, async (c) => {
  const result = await c.env.DB.prepare(
    `SELECT id, name, description, post_role, position FROM rooms ORDER BY position ASC, name ASC`,
  ).all<RoomRow>();
  return c.json({ rooms: result.results ?? [] });
});

communityRoutes.get('/chat/rooms/:roomId/messages', requireAuth, async (c) => {
  const roomId = c.req.param('roomId');
  const room = await c.env.DB.prepare(`SELECT id FROM rooms WHERE id = ?`).bind(roomId).first();
  if (!room) return c.json({ error: 'That room does not exist.' }, 404);
  const messages = await fetchRoomMessages(c.env.DB, roomId);
  return c.json({ messages, now: nowIso() });
});

communityRoutes.post('/chat/rooms/:roomId/messages', requireAuth, async (c) => {
  const user = c.get('user')!;
  const roomId = c.req.param('roomId');
  const db = c.env.DB;

  const room = await db
    .prepare(`SELECT id, post_role FROM rooms WHERE id = ?`)
    .bind(roomId)
    .first<{ id: string; post_role: string }>();
  if (!room) return c.json({ error: 'That room does not exist.' }, 404);

  if (room.post_role === 'staff' && !isStaff(user)) {
    return c.json({ error: 'Only staff can post in this room.' }, 403);
  }
  if (isTimedOut(user)) {
    return c.json({ error: timeoutMessage(user), code: 'TIMED_OUT', timeoutUntil: user.timeout_until }, 403);
  }

  const body = await readBody(c);
  if (!body) return c.json({ error: 'Invalid request.' }, 400);
  const text = typeof body.body === 'string' ? body.body.trim() : '';
  if (!text) return c.json({ error: 'Write a message before sending it.' }, 400);
  if (text.length > MAX_MESSAGE_LENGTH) {
    return c.json({ error: `Messages can be at most ${MAX_MESSAGE_LENGTH} characters.` }, 400);
  }

  const createdAt = nowIso();
  const result = await db
    .prepare(`INSERT INTO messages (room_id, user_id, body, created_at) VALUES (?, ?, ?, ?)`)
    .bind(roomId, user.id, text, createdAt)
    .run();

  return c.json(
    {
      message: serializeMessage({
        id: Number(result.meta.last_row_id ?? 0),
        room_id: roomId,
        body: text,
        created_at: createdAt,
        user_id: user.id,
        username: user.username,
        role: user.role,
        rank: user.rank,
        display_name: user.display_name,
        avatar_url: user.avatar_url,
        deleted: false,
      }),
    },
    201,
  );
});

communityRoutes.delete('/chat/messages/:id', requireAuth, async (c) => {
  const user = c.get('user')!;
  if (!isStaff(user)) {
    return c.json({ error: 'Only staff can remove messages.' }, 403);
  }
  const id = Number(c.req.param('id'));
  if (!Number.isInteger(id) || id <= 0) return c.json({ error: 'Message not found.' }, 404);

  const db = c.env.DB;
  const message = await db
    .prepare(
      `SELECT m.id, m.room_id, m.deleted_at, m.user_id, u.username
       FROM messages m JOIN users u ON u.id = m.user_id WHERE m.id = ?`,
    )
    .bind(id)
    .first<{ id: number; room_id: string; deleted_at: string | null; user_id: string; username: string }>();

  if (!message) return c.json({ error: 'Message not found.' }, 404);
  if (message.deleted_at) return c.json({ error: 'This message is already removed.' }, 409);

  await db
    .prepare(`UPDATE messages SET deleted_at = ?, deleted_by = ? WHERE id = ? AND deleted_at IS NULL`)
    .bind(nowIso(), user.id, id)
    .run();

  await logAction(db, c, { id: user.id, username: user.username }, 'message_delete', 'message', String(id), {
    roomId: message.room_id,
    author: message.username,
    authorId: message.user_id,
  });

  return c.json({ ok: true, message: 'Message removed.' });
});

/* ------------------------------------------------------------------ */
/* Support tickets                                                     */
/* ------------------------------------------------------------------ */

interface TicketRow {
  id: string;
  user_id: string;
  subject: string;
  category: string;
  priority: string;
  status: string;
  created_at: string;
  updated_at: string;
  username: string;
  message_count?: number;
}

interface TicketMessageRow {
  id: number;
  ticket_id: string;
  user_id: string;
  author_role: Role;
  body: string;
  created_at: string;
  username: string;
}

const CATEGORIES = ['general', 'account', 'bug', 'billing', 'feedback'];
const PRIORITIES = ['low', 'normal', 'high', 'urgent'];
const STATUSES = ['open', 'in_progress', 'resolved', 'closed'];
const MAX_TICKET_BODY = 5000;

function serializeTicket(row: TicketRow) {
  return {
    id: row.id,
    subject: row.subject,
    category: row.category,
    priority: row.priority,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    messageCount: Number(row.message_count ?? 0),
    user: { id: row.user_id, username: row.username },
  };
}

function serializeTicketMessage(row: TicketMessageRow) {
  return {
    id: row.id,
    ticketId: row.ticket_id,
    body: row.body,
    createdAt: row.created_at,
    author: { id: row.user_id, username: row.username, role: row.author_role },
  };
}

async function loadTicketDetail(db: AppEnv['Bindings']['DB'], id: string) {
  const ticket = await db
    .prepare(
      `SELECT t.id, t.user_id, t.subject, t.category, t.priority, t.status, t.created_at, t.updated_at, u.username,
        (SELECT COUNT(*) FROM ticket_messages tm WHERE tm.ticket_id = t.id) AS message_count
       FROM tickets t JOIN users u ON u.id = t.user_id WHERE t.id = ?`,
    )
    .bind(id)
    .first<TicketRow>();
  if (!ticket) return null;

  const messages = await db
    .prepare(
      `SELECT tm.id, tm.ticket_id, tm.user_id, tm.author_role, tm.body, tm.created_at, u.username
       FROM ticket_messages tm JOIN users u ON u.id = tm.user_id
       WHERE tm.ticket_id = ? ORDER BY tm.id ASC`,
    )
    .bind(id)
    .all<TicketMessageRow>();

  return {
    ticket: serializeTicket(ticket),
    messages: (messages.results ?? []).map(serializeTicketMessage),
  };
}

communityRoutes.get('/tickets', requireAuth, async (c) => {
  const user = c.get('user')!;
  const scope = c.req.query('scope');
  const showAll = scope === 'all' && isStaff(user);
  const db = c.env.DB;

  const base = `SELECT t.id, t.user_id, t.subject, t.category, t.priority, t.status, t.created_at, t.updated_at, u.username,
      (SELECT COUNT(*) FROM ticket_messages tm WHERE tm.ticket_id = t.id) AS message_count
    FROM tickets t JOIN users u ON u.id = t.user_id`;
  const result = showAll
    ? await db.prepare(`${base} ORDER BY t.updated_at DESC LIMIT 250`).all<TicketRow>()
    : await db
        .prepare(`${base} WHERE t.user_id = ? ORDER BY t.updated_at DESC LIMIT 250`)
        .bind(user.id)
        .all<TicketRow>();

  return c.json({ tickets: (result.results ?? []).map(serializeTicket), scope: showAll ? 'all' : 'own' });
});

communityRoutes.post('/tickets', requireAuth, async (c) => {
  const user = c.get('user')!;
  if (isTimedOut(user)) {
    return c.json({ error: timeoutMessage(user), code: 'TIMED_OUT', timeoutUntil: user.timeout_until }, 403);
  }

  const body = await readBody(c);
  if (!body) return c.json({ error: 'Invalid request.' }, 400);

  const subject = typeof body.subject === 'string' ? body.subject.trim() : '';
  const text = typeof body.body === 'string' ? body.body.trim() : '';
  const category = typeof body.category === 'string' && CATEGORIES.includes(body.category) ? body.category : 'general';
  const priority = typeof body.priority === 'string' && PRIORITIES.includes(body.priority) ? body.priority : 'normal';

  if (subject.length < 3 || subject.length > 120) {
    return c.json({ error: 'Subject must be between 3 and 120 characters.' }, 400);
  }
  if (text.length < 5 || text.length > MAX_TICKET_BODY) {
    return c.json({ error: `Message must be between 5 and ${MAX_TICKET_BODY} characters.` }, 400);
  }

  const id = newId();
  const now = nowIso();
  const db = c.env.DB;
  await db.batch([
    db
      .prepare(
        `INSERT INTO tickets (id, user_id, subject, category, priority, status, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, 'open', ?, ?)`,
      )
      .bind(id, user.id, subject, category, priority, now, now),
    db
      .prepare(
        `INSERT INTO ticket_messages (ticket_id, user_id, author_role, body, created_at) VALUES (?, ?, ?, ?, ?)`,
      )
      .bind(id, user.id, user.role, text, now),
  ]);

  await logAction(db, c, { id: user.id, username: user.username }, 'ticket_create', 'ticket', id, {
    subject,
    category,
    priority,
  });

  return c.json(
    {
      ticket: serializeTicket({
        id,
        user_id: user.id,
        subject,
        category,
        priority,
        status: 'open',
        created_at: now,
        updated_at: now,
        username: user.username,
        message_count: 1,
      }),
    },
    201,
  );
});

communityRoutes.get('/tickets/:id', requireAuth, async (c) => {
  const user = c.get('user')!;
  const id = c.req.param('id');
  if (!isValidUuid(id)) return c.json({ error: 'Ticket not found.' }, 404);

  const detail = await loadTicketDetail(c.env.DB, id);
  if (!detail) return c.json({ error: 'Ticket not found.' }, 404);
  if (detail.ticket.user.id !== user.id && !isStaff(user)) {
    return c.json({ error: 'You cannot view this ticket.' }, 403);
  }
  return c.json(detail);
});

communityRoutes.post('/tickets/:id/messages', requireAuth, async (c) => {
  const user = c.get('user')!;
  const id = c.req.param('id');
  if (!isValidUuid(id)) return c.json({ error: 'Ticket not found.' }, 404);

  const db = c.env.DB;
  const ticket = await db
    .prepare(`SELECT id, user_id, status FROM tickets WHERE id = ?`)
    .bind(id)
    .first<{ id: string; user_id: string; status: string }>();
  if (!ticket) return c.json({ error: 'Ticket not found.' }, 404);

  const staff = isStaff(user);
  if (!staff && ticket.user_id !== user.id) {
    return c.json({ error: 'You cannot reply to this ticket.' }, 403);
  }
  if (ticket.status === 'closed') {
    return c.json({ error: 'This ticket is closed. Open a new ticket if you need more help.' }, 409);
  }
  if (isTimedOut(user)) {
    return c.json({ error: timeoutMessage(user), code: 'TIMED_OUT', timeoutUntil: user.timeout_until }, 403);
  }

  const body = await readBody(c);
  if (!body) return c.json({ error: 'Invalid request.' }, 400);
  const text = typeof body.body === 'string' ? body.body.trim() : '';
  if (!text) return c.json({ error: 'Write a reply before sending it.' }, 400);
  if (text.length > MAX_TICKET_BODY) {
    return c.json({ error: `Replies can be at most ${MAX_TICKET_BODY} characters.` }, 400);
  }

  const now = nowIso();
  const nextStatus = staff && ticket.status === 'open' ? 'in_progress' : ticket.status;
  await db.batch([
    db
      .prepare(
        `INSERT INTO ticket_messages (ticket_id, user_id, author_role, body, created_at) VALUES (?, ?, ?, ?, ?)`,
      )
      .bind(id, user.id, user.role, text, now),
    db
      .prepare(`UPDATE tickets SET status = ?, updated_at = ? WHERE id = ?`)
      .bind(nextStatus, now, id),
  ]);

  await logAction(db, c, { id: user.id, username: user.username }, 'ticket_reply', 'ticket', id, {
    staff,
    status: nextStatus,
  });

  const detail = await loadTicketDetail(db, id);
  return c.json({ ...detail, ok: true }, 201);
});

communityRoutes.patch('/tickets/:id', requireAuth, async (c) => {
  const user = c.get('user')!;
  const id = c.req.param('id');
  if (!isValidUuid(id)) return c.json({ error: 'Ticket not found.' }, 404);

  const db = c.env.DB;
  const ticket = await db
    .prepare(`SELECT id, user_id, status, priority FROM tickets WHERE id = ?`)
    .bind(id)
    .first<{ id: string; user_id: string; status: string; priority: string }>();
  if (!ticket) return c.json({ error: 'Ticket not found.' }, 404);

  const staff = isStaff(user);
  if (!staff && ticket.user_id !== user.id) {
    return c.json({ error: 'You cannot change this ticket.' }, 403);
  }

  const body = await readBody(c);
  if (!body) return c.json({ error: 'Invalid request.' }, 400);

  const wantsStatus = typeof body.status === 'string';
  const wantsPriority = typeof body.priority === 'string';
  if (!wantsStatus && !wantsPriority) return c.json({ error: 'Nothing to update.' }, 400);

  let nextStatus = ticket.status;
  let nextPriority = ticket.priority;

  if (wantsStatus) {
    if (!STATUSES.includes(body.status as string)) return c.json({ error: 'Invalid ticket status.' }, 400);
    nextStatus = body.status as string;
  }
  if (wantsPriority) {
    if (!staff) return c.json({ error: 'Only staff can change ticket priority.' }, 403);
    if (!PRIORITIES.includes(body.priority as string)) return c.json({ error: 'Invalid ticket priority.' }, 400);
    nextPriority = body.priority as string;
  }
  if (!staff && nextStatus !== 'closed') {
    return c.json({ error: 'You can only close your own ticket.' }, 403);
  }

  await db
    .prepare(`UPDATE tickets SET status = ?, priority = ?, updated_at = ? WHERE id = ?`)
    .bind(nextStatus, nextPriority, nowIso(), id)
    .run();

  await logAction(db, c, { id: user.id, username: user.username }, 'ticket_status', 'ticket', id, {
    from: { status: ticket.status, priority: ticket.priority },
    to: { status: nextStatus, priority: nextPriority },
    byRole: user.role,
  });

  return c.json({ ok: true, status: nextStatus, priority: nextPriority, message: 'Ticket updated.' });
});
