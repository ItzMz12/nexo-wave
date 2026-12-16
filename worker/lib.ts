import type { Context } from 'hono';
import { createMiddleware } from 'hono/factory';
import type { AppEnv, SessionUser, UserRow } from './types';

export const SESSION_COOKIE = 'nexo_session';
export const SESSION_DAYS = 30;
// The GitHub Pages copy of the site may call this API from the browser.
export const GITHUB_PAGES_ORIGINS = ['https://itzmz12.github.io'];
// Cloudflare Workers rejects PBKDF2 above 100,000 iterations in production.
// Local dev does not enforce this cap, so do not raise this value.
const PBKDF2_ITERATIONS = 100_000;
const encoder = new TextEncoder();

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(value: string): Uint8Array {
  const padded = value.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (value.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

async function derive(password: string, salt: Uint8Array, iterations: number): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, [
    'deriveBits',
  ]);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: salt as unknown as BufferSource, iterations, hash: 'SHA-256' },
    key,
    256,
  );
  return new Uint8Array(bits);
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hash = await derive(password, salt, PBKDF2_ITERATIONS);
  return `pbkdf2$${PBKDF2_ITERATIONS}$${toBase64Url(salt)}$${toBase64Url(hash)}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  try {
    const parts = stored.split('$');
    if (parts.length !== 4 || parts[0] !== 'pbkdf2') return false;
    const iterations = Number(parts[1]);
    if (!Number.isFinite(iterations) || iterations < 10_000 || iterations > 1_000_000) return false;
    const salt = fromBase64Url(parts[2]);
    const expected = fromBase64Url(parts[3]);
    const actual = await derive(password, salt, iterations);
    if (actual.length !== expected.length) return false;
    let diff = 0;
    for (let i = 0; i < actual.length; i += 1) diff |= actual[i] ^ expected[i];
    return diff === 0;
  } catch {
    return false;
  }
}

export async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(value));
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

export function newSessionToken(): string {
  return toBase64Url(crypto.getRandomValues(new Uint8Array(32)));
}

export function parseCookies(header: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const index = part.indexOf('=');
    if (index < 0) continue;
    const key = part.slice(0, index).trim();
    const value = part.slice(index + 1).trim();
    if (key) {
      try {
        out[key] = decodeURIComponent(value);
      } catch {
        out[key] = value;
      }
    }
  }
  return out;
}

function isHttps(c: Context<AppEnv>): boolean {
  return new URL(c.req.url).protocol === 'https:';
}

function cookieSitePart(c: Context<AppEnv>): string {
  // GitHub Pages runs on another site, so its requests need SameSite=None.
  return isHttps(c) ? 'SameSite=None; Secure' : 'SameSite=Lax';
}

export function setSessionCookie(c: Context<AppEnv>, token: string): void {
  c.header(
    'Set-Cookie',
    `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; ${cookieSitePart(c)}; Max-Age=${SESSION_DAYS * 24 * 60 * 60}`,
  );
}

export function clearSessionCookie(c: Context<AppEnv>): void {
  c.header('Set-Cookie', `${SESSION_COOKIE}=; Path=/; HttpOnly; ${cookieSitePart(c)}; Max-Age=0`);
}

/** True when the browser request comes from the GitHub Pages copy. */
export function isGithubPagesRequest(c: Context<AppEnv>): boolean {
  const origin = c.req.header('Origin');
  return Boolean(origin && GITHUB_PAGES_ORIGINS.includes(origin));
}

/** CORS for the GitHub Pages copy. Other sites get no CORS headers. */
export const apiCors = createMiddleware<AppEnv>(async (c, next) => {
  const origin = c.req.header('Origin');
  const reqOrigin = new URL(c.req.url).origin;
  const trusted = Boolean(origin && (origin === reqOrigin || GITHUB_PAGES_ORIGINS.includes(origin)));

  if (trusted && origin) {
    c.header('Access-Control-Allow-Origin', origin);
    c.header('Access-Control-Allow-Credentials', 'true');
    c.header('Vary', 'Origin');
    if (c.req.method === 'OPTIONS') {
      c.header('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
      c.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
      c.header('Access-Control-Max-Age', '86400');
      return c.body(null, 204);
    }
  } else if (c.req.method === 'OPTIONS') {
    return c.body(null, 204);
  }
  await next();
});

export async function createSession(
  c: Context<AppEnv>,
  userId: string,
): Promise<{ token: string; hash: string }> {
  const token = newSessionToken();
  const hash = await sha256Hex(token);
  const now = new Date();
  const expires = new Date(now.getTime() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  await c.env.DB.prepare(
    `INSERT INTO sessions (token_hash, user_id, created_at, expires_at, ip, user_agent) VALUES (?, ?, ?, ?, ?, ?)`,
  )
    .bind(
      hash,
      userId,
      now.toISOString(),
      expires.toISOString(),
      c.req.header('CF-Connecting-IP') ?? 'local',
      (c.req.header('User-Agent') ?? '').slice(0, 200),
    )
    .run();
  setSessionCookie(c, token);
  return { token, hash };
}

export function toSessionUser(row: UserRow): SessionUser {
  return {
    id: row.id,
    username: row.username,
    email: row.email,
    role: row.role,
    status: row.status,
    timeout_until: row.timeout_until,
    timeout_reason: row.timeout_reason,
    ban_reason: row.ban_reason,
    ban_until: row.ban_until,
    created_at: row.created_at,
    last_seen_at: row.last_seen_at,
    rank: row.rank ?? '',
    display_name: row.display_name ?? '',
    bio: row.bio ?? '',
    avatar_url: row.avatar_url ?? '',
  };
}

const SESSION_QUERY = `SELECT s.token_hash, u.id, u.username, u.email, u.password_hash, u.role, u.status,
  u.timeout_until, u.timeout_reason, u.ban_reason, u.ban_until, u.created_at, u.last_seen_at,
  u.rank, u.display_name, u.bio, u.avatar_url
  FROM sessions s JOIN users u ON u.id = s.user_id
  WHERE s.token_hash = ? AND s.expires_at > ?`;

/** Reads the session cookie and loads the signed-in user, if any. */
export const withAuth = createMiddleware<AppEnv>(async (c, next) => {
  let user: SessionUser | null = null;
  let sessionHash: string | null = null;

  try {
    let token = parseCookies(c.req.header('Cookie'))[SESSION_COOKIE];
    if (!token) {
      const authorization = c.req.header('Authorization') ?? '';
      if (authorization.startsWith('Bearer ')) token = authorization.slice(7).trim();
    }
    if (token) {
      const hash = await sha256Hex(token);
      const now = new Date().toISOString();
      const row = await c.env.DB.prepare(SESSION_QUERY)
        .bind(hash, now)
        .first<UserRow & { token_hash: string }>();

      if (row) {
        let activeRow: UserRow | null = row;
        if (row.status === 'banned') {
          if (row.ban_until && row.ban_until <= now) {
            await c.env.DB.prepare(
              `UPDATE users SET status = 'active', ban_reason = NULL, ban_until = NULL WHERE id = ?`,
            )
              .bind(row.id)
              .run();
            activeRow = { ...row, status: 'active', ban_reason: null, ban_until: null };
          } else {
            await c.env.DB.prepare(`DELETE FROM sessions WHERE token_hash = ?`).bind(hash).run();
            activeRow = null;
          }
        }

        if (activeRow) {
          user = toSessionUser(activeRow);
          sessionHash = hash;
          const staleBefore = new Date(Date.now() - 60_000).toISOString();
          await c.env.DB.prepare(
            `UPDATE users SET last_seen_at = ? WHERE id = ? AND (last_seen_at IS NULL OR last_seen_at < ?)`,
          )
            .bind(now, activeRow.id, staleBefore)
            .run();
        }
      } else {
        await c.env.DB.prepare(`DELETE FROM sessions WHERE token_hash = ?`).bind(hash).run();
      }
    }
  } catch (error) {
    console.error('Session lookup failed', error);
  }

  c.set('user', user);
  c.set('sessionHash', sessionHash);
  await next();
});

export const requireAuth = createMiddleware<AppEnv>(async (c, next) => {
  if (!c.get('user')) {
    return c.json({ error: 'Please sign in to continue.', code: 'UNAUTHORIZED' }, 401);
  }
  await next();
});

export const requireOwner = createMiddleware<AppEnv>(async (c, next) => {
  const user = c.get('user');
  if (!user) return c.json({ error: 'Please sign in to continue.', code: 'UNAUTHORIZED' }, 401);
  if (user.role !== 'owner') {
    return c.json({ error: 'Only the owner can do that.', code: 'FORBIDDEN' }, 403);
  }
  await next();
});

/** Block cross-site writes. SameSite cookies are the first layer; this is the second. */
export const sameOriginWrites = createMiddleware<AppEnv>(async (c, next) => {
  if (!['GET', 'HEAD', 'OPTIONS'].includes(c.req.method)) {
    const origin = c.req.header('Origin');
    const site = c.req.header('Sec-Fetch-Site');
    if (origin) {
      let originUrl: URL;
      try {
        originUrl = new URL(origin);
      } catch {
        return c.json({ error: 'This request came from an invalid origin and was blocked.' }, 403);
      }
      const reqOrigin = new URL(c.req.url).origin;
      const trusted = originUrl.origin === reqOrigin || GITHUB_PAGES_ORIGINS.includes(originUrl.origin);
      if (!trusted) {
        return c.json({ error: 'This request came from another site and was blocked.' }, 403);
      }
    } else if (site === 'cross-site') {
      return c.json({ error: 'This request came from another site and was blocked.' }, 403);
    }
  }
  await next();
});

/** Admin tools and moderation belong to the owner only. */
export function isStaff(user: SessionUser): boolean {
  return user.role === 'owner';
}

export function isTimedOut(user: Pick<SessionUser, 'timeout_until'>): boolean {
  return Boolean(user.timeout_until && user.timeout_until > new Date().toISOString());
}

export function timeoutMessage(user: Pick<SessionUser, 'timeout_until'>): string {
  const until = new Date(user.timeout_until as string);
  const formatted = until.toLocaleString('en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'UTC',
  });
  return `You are in a timeout until ${formatted} UTC. You can read, but you cannot post or open tickets yet.`;
}

export async function readBody(c: Context<AppEnv>): Promise<Record<string, unknown> | null> {
  try {
    const data: unknown = await c.req.json();
    if (typeof data !== 'object' || data === null || Array.isArray(data)) return null;
    return data as Record<string, unknown>;
  } catch {
    return null;
  }
}

export function isValidId(value: unknown): value is string {
  return typeof value === 'string' && /^[a-zA-Z0-9_-]{1,64}$/.test(value);
}

export function isValidUuid(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
  );
}

export function isEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);
}

export function isUsername(value: string): boolean {
  return /^[a-zA-Z0-9_.-]{3,20}$/.test(value);
}

export function publicIp(c: Context<AppEnv>): string {
  return c.req.header('CF-Connecting-IP') ?? c.req.header('X-Forwarded-For') ?? 'local';
}
