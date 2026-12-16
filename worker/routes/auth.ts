import { Hono } from 'hono';
import { isSafeImageUrl } from '../../shared/content';
import { logAction, newId, nowIso } from '../db';
import {
  clearSessionCookie,
  createSession,
  hashPassword,
  isEmail,
  isGithubPagesRequest,
  isUsername,
  readBody,
  requireAuth,
  toSessionUser,
  verifyPassword,
} from '../lib';
import type { AppEnv, UserRow } from '../types';

export const authRoutes = new Hono<AppEnv>();

authRoutes.get('/me', (c) => {
  return c.json({ user: c.get('user'), now: nowIso() });
});

authRoutes.patch('/profile', requireAuth, async (c) => {
  const user = c.get('user')!;
  const body = await readBody(c);
  if (!body) return c.json({ error: 'Invalid request.' }, 400);

  const displayName = typeof body.displayName === 'string' ? body.displayName.replace(/\s+/g, ' ').trim() : '';
  const bio = typeof body.bio === 'string' ? body.bio.trim() : '';
  const avatarUrl = typeof body.avatarUrl === 'string' ? body.avatarUrl.trim() : '';

  if (displayName.length > 40) {
    return c.json({ error: 'Display name must be 40 characters or fewer.' }, 400);
  }
  if (bio.length > 300) {
    return c.json({ error: 'Bio must be 300 characters or fewer.' }, 400);
  }
  if (avatarUrl && !isSafeImageUrl(avatarUrl)) {
    return c.json({ error: 'Avatar must be an http(s) image link or an uploaded image.' }, 400);
  }
  if (avatarUrl.startsWith('data:') && avatarUrl.length > 200_000) {
    return c.json({ error: 'That avatar image is too large. Use an image under 150 KB.' }, 413);
  }

  const db = c.env.DB;
  await db
    .prepare(`UPDATE users SET display_name = ?, bio = ?, avatar_url = ? WHERE id = ?`)
    .bind(displayName, bio, avatarUrl, user.id)
    .run();

  const row = await db.prepare(`SELECT * FROM users WHERE id = ?`).bind(user.id).first<UserRow>();
  if (!row) return c.json({ error: 'Account not found.' }, 404);

  await logAction(db, c, { id: user.id, username: user.username }, 'profile_update', 'user', user.id, null);
  return c.json({ ok: true, user: toSessionUser(row), message: 'Profile updated.' });
});

authRoutes.post('/register', async (c) => {
  const body = await readBody(c);
  if (!body) return c.json({ error: 'Invalid request.' }, 400);

  const username = typeof body.username === 'string' ? body.username.trim() : '';
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';

  if (!isUsername(username)) {
    return c.json(
      { error: 'Username must be 3–20 characters and use only letters, numbers, dots, dashes, or underscores.' },
      400,
    );
  }
  if (!isEmail(email) || email.length > 160) {
    return c.json({ error: 'Enter a valid email address.' }, 400);
  }
  if (password.length < 8 || password.length > 128) {
    return c.json({ error: 'Password must be between 8 and 128 characters.' }, 400);
  }

  const db = c.env.DB;
  const existing = await db
    .prepare(
      `SELECT username, email FROM users WHERE username = ? COLLATE NOCASE OR email = ? COLLATE NOCASE LIMIT 1`,
    )
    .bind(username, email)
    .first<{ username: string; email: string }>();

  if (existing) {
    if (existing.username.toLowerCase() === username.toLowerCase()) {
      return c.json({ error: 'That username is already taken. Try another one.' }, 409);
    }
    return c.json({ error: 'An account with that email already exists. Try signing in.' }, 409);
  }

  const id = newId();
  const now = nowIso();
  const passwordHash = await hashPassword(password);

  try {
    // The first account to register becomes the owner of this site.
    await db
      .prepare(
        `INSERT INTO users (id, username, email, password_hash, role, status, created_at, last_seen_at)
         VALUES (?, ?, ?, ?, (SELECT CASE WHEN COUNT(*) = 0 THEN 'owner' ELSE 'user' END FROM users), 'active', ?, ?)`,
      )
      .bind(id, username, email, passwordHash, now, now)
      .run();
  } catch {
    return c.json({ error: 'That username or email is already in use.' }, 409);
  }

  const row = await db.prepare(`SELECT * FROM users WHERE id = ?`).bind(id).first<UserRow>();
  if (!row) return c.json({ error: 'Could not create the account. Please try again.' }, 500);

  const session = await createSession(c, id);
  await logAction(db, c, { id, username }, 'register', 'user', id, { role: row.role });

  return c.json(
    { user: toSessionUser(row), now: nowIso(), ...(isGithubPagesRequest(c) ? { token: session.token } : {}) },
    201,
  );
});

authRoutes.post('/login', async (c) => {
  const body = await readBody(c);
  if (!body) return c.json({ error: 'Invalid request.' }, 400);

  const identifier = typeof body.identifier === 'string' ? body.identifier.trim() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  if (!identifier || !password) {
    return c.json({ error: 'Enter your username or email and your password.' }, 400);
  }

  const db = c.env.DB;
  let user = await db
    .prepare(`SELECT * FROM users WHERE username = ? COLLATE NOCASE OR email = ? COLLATE NOCASE LIMIT 1`)
    .bind(identifier, identifier)
    .first<UserRow>();

  if (!user) {
    await logAction(db, c, null, 'login_failed', 'account', identifier.slice(0, 80), {
      reason: 'unknown account',
    });
    return c.json({ error: 'That username or password is not correct.' }, 401);
  }

  const valid = await verifyPassword(password, user.password_hash);
  if (!valid) {
    await logAction(db, c, { id: user.id, username: user.username }, 'login_failed', 'user', user.id, {
      reason: 'wrong password',
    });
    return c.json({ error: 'That username or password is not correct.' }, 401);
  }

  const now = nowIso();
  if (user.status === 'banned') {
    if (user.ban_until && user.ban_until <= now) {
      await db
        .prepare(`UPDATE users SET status = 'active', ban_reason = NULL, ban_until = NULL WHERE id = ?`)
        .bind(user.id)
        .run();
      user = { ...user, status: 'active', ban_reason: null, ban_until: null };
    } else {
      await logAction(
        db,
        c,
        { id: user.id, username: user.username },
        'login_banned',
        'user',
        user.id,
        { reason: 'account is banned' },
      );
      return c.json(
        {
          error: 'This account is banned. Contact support if you believe this is a mistake.',
          code: 'BANNED',
        },
        403,
      );
    }
  }

  const session = await createSession(c, user.id);
  await db.prepare(`UPDATE users SET last_seen_at = ? WHERE id = ?`).bind(now, user.id).run();
  await logAction(db, c, { id: user.id, username: user.username }, 'login', 'user', user.id, null);

  return c.json({
    user: toSessionUser({ ...user, last_seen_at: now }),
    now,
    ...(isGithubPagesRequest(c) ? { token: session.token } : {}),
  });
});

authRoutes.post('/logout', async (c) => {
  const user = c.get('user');
  const hash = c.get('sessionHash');
  if (hash) {
    await c.env.DB.prepare(`DELETE FROM sessions WHERE token_hash = ?`).bind(hash).run();
  }
  if (user) {
    await logAction(c.env.DB, c, { id: user.id, username: user.username }, 'logout', 'user', user.id, null);
  }
  clearSessionCookie(c);
  return c.json({ ok: true });
});

authRoutes.post('/password', requireAuth, async (c) => {
  const user = c.get('user')!;
  const body = await readBody(c);
  if (!body) return c.json({ error: 'Invalid request.' }, 400);

  const currentPassword = typeof body.currentPassword === 'string' ? body.currentPassword : '';
  const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';

  if (!currentPassword) return c.json({ error: 'Enter your current password.' }, 400);
  if (newPassword.length < 8 || newPassword.length > 128) {
    return c.json({ error: 'New password must be between 8 and 128 characters.' }, 400);
  }
  if (currentPassword === newPassword) {
    return c.json({ error: 'Choose a new password that is different from your current one.' }, 400);
  }

  const db = c.env.DB;
  const row = await db
    .prepare(`SELECT password_hash FROM users WHERE id = ?`)
    .bind(user.id)
    .first<{ password_hash: string }>();
  if (!row) return c.json({ error: 'Account not found.' }, 404);

  const valid = await verifyPassword(currentPassword, row.password_hash);
  if (!valid) return c.json({ error: 'Your current password is not correct.' }, 400);

  const newHash = await hashPassword(newPassword);
  await db.prepare(`UPDATE users SET password_hash = ? WHERE id = ?`).bind(newHash, user.id).run();
  // Keep this device signed in and sign out every other session.
  await db
    .prepare(`DELETE FROM sessions WHERE user_id = ? AND token_hash <> ?`)
    .bind(user.id, c.get('sessionHash') ?? '')
    .run();
  await logAction(db, c, { id: user.id, username: user.username }, 'password_change', 'user', user.id, null);

  return c.json({ ok: true, message: 'Password updated. Other devices were signed out.' });
});
