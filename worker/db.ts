import type { Context } from 'hono';
import { CONTENT_KEYS, DEFAULT_CONTENT } from '../shared/content';
import type { AppEnv, D1Database } from './types';

let initPromise: Promise<void> | null = null;

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    username TEXT NOT NULL COLLATE NOCASE UNIQUE,
    email TEXT NOT NULL COLLATE NOCASE UNIQUE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'user',
    status TEXT NOT NULL DEFAULT 'active',
    timeout_until TEXT,
    timeout_reason TEXT,
    ban_reason TEXT,
    ban_until TEXT,
    created_at TEXT NOT NULL,
    last_seen_at TEXT
  )`,
  `CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    created_at TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    ip TEXT,
    user_agent TEXT
  )`,
  `CREATE TABLE IF NOT EXISTS content (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    updated_by TEXT
  )`,
  `CREATE TABLE IF NOT EXISTS rooms (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    post_role TEXT NOT NULL DEFAULT 'all',
    position INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    room_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    body TEXT NOT NULL,
    created_at TEXT NOT NULL,
    deleted_at TEXT,
    deleted_by TEXT
  )`,
  `CREATE TABLE IF NOT EXISTS tickets (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    subject TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'general',
    priority TEXT NOT NULL DEFAULT 'normal',
    status TEXT NOT NULL DEFAULT 'open',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS ticket_messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ticket_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    author_role TEXT NOT NULL DEFAULT 'user',
    body TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS audit_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    actor_id TEXT,
    actor_username TEXT,
    action TEXT NOT NULL,
    target_type TEXT,
    target_id TEXT,
    details TEXT,
    ip TEXT,
    created_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id)`,
  `CREATE INDEX IF NOT EXISTS idx_sessions_expiry ON sessions(expires_at)`,
  `CREATE INDEX IF NOT EXISTS idx_messages_room ON messages(room_id, id)`,
  `CREATE INDEX IF NOT EXISTS idx_messages_user ON messages(user_id)`,
  `CREATE INDEX IF NOT EXISTS idx_tickets_user ON tickets(user_id, updated_at)`,
  `CREATE INDEX IF NOT EXISTS idx_ticket_messages_ticket ON ticket_messages(ticket_id, id)`,
  `CREATE INDEX IF NOT EXISTS idx_logs_created ON audit_logs(created_at)`,
  `CREATE INDEX IF NOT EXISTS idx_logs_action ON audit_logs(action)`,
];

async function init(db: D1Database): Promise<void> {
  const now = new Date().toISOString();
  await db.batch(SCHEMA.map((sql) => db.prepare(sql)));

  const seeds = CONTENT_KEYS.map((key) =>
    db
      .prepare(`INSERT OR IGNORE INTO content (key, value, updated_at, updated_by) VALUES (?, ?, ?, ?)`)
      .bind(key, JSON.stringify(DEFAULT_CONTENT[key]), now, 'system'),
  );
  DEFAULT_CONTENT.chat.rooms.forEach((room, index) => {
    seeds.push(
      db
        .prepare(
          `INSERT OR IGNORE INTO rooms (id, name, description, post_role, position, created_at) VALUES (?, ?, ?, ?, ?, ?)`,
        )
        .bind(
          room.id,
          room.name,
          room.description,
          room.id === 'announcements' ? 'staff' : 'all',
          index,
          now,
        ),
    );
  });
  await db.batch(seeds);
}

/** Create tables and seed defaults once per worker instance. Safe to call often. */
export function ensureDb(db: D1Database): Promise<void> {
  if (!initPromise) {
    initPromise = init(db).catch((error) => {
      initPromise = null;
      throw error;
    });
  }
  return initPromise;
}

export function nowIso(): string {
  return new Date().toISOString();
}

export function newId(): string {
  return crypto.randomUUID();
}

export async function countRows(
  db: D1Database,
  sql: string,
  ...binds: unknown[]
): Promise<number> {
  const row = await db
    .prepare(sql)
    .bind(...binds)
    .first<{ count: number | string }>();
  return Number(row?.count ?? 0);
}

export interface LogActor {
  id: string;
  username: string;
}

/** Write one entry to the audit log. Never throw from here: logging must not break a request. */
export async function logAction(
  db: D1Database,
  c: Context<AppEnv>,
  actor: LogActor | null,
  action: string,
  targetType: string | null,
  targetId: string | null,
  details?: Record<string, unknown> | string | null,
): Promise<void> {
  try {
    const ip = c.req.header('CF-Connecting-IP') ?? c.req.header('X-Forwarded-For') ?? 'local';
    const text =
      typeof details === 'string'
        ? details
        : details
          ? JSON.stringify(details)
          : null;
    await db
      .prepare(
        `INSERT INTO audit_logs (actor_id, actor_username, action, target_type, target_id, details, ip, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(
        actor?.id ?? null,
        actor?.username ?? null,
        action,
        targetType,
        targetId,
        text,
        ip,
        nowIso(),
      )
      .run();
  } catch (error) {
    console.error('Audit log write failed', error);
  }
}

/** Clear expired bans and timeouts so counts and user lists stay accurate. */
export async function clearExpiredModeration(db: D1Database): Promise<void> {
  const now = nowIso();
  await db.batch([
    db
      .prepare(
        `UPDATE users SET status = 'active', ban_reason = NULL, ban_until = NULL
         WHERE status = 'banned' AND ban_until IS NOT NULL AND ban_until <= ?`,
      )
      .bind(now),
    db
      .prepare(
        `UPDATE users SET timeout_until = NULL, timeout_reason = NULL
         WHERE timeout_until IS NOT NULL AND timeout_until <= ?`,
      )
      .bind(now),
  ]);
}
