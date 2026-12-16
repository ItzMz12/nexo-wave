import { Hono, type Context } from 'hono';
import { ensureDb, nowIso } from './db';
import { apiCors, requireAuth, requireOwner, sameOriginWrites, withAuth } from './lib';
import { adminRoutes } from './routes/admin';
import { authRoutes } from './routes/auth';
import { communityRoutes } from './routes/community';
import type { AppEnv } from './types';

const app = new Hono<AppEnv>();

/* Security and cache headers for every response. */
app.use('*', async (c, next) => {
  await next();
  c.header('X-Content-Type-Options', 'nosniff');
  c.header('Referrer-Policy', 'strict-origin-when-cross-origin');
  c.header('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
});

/* API pipeline: database ready -> same-origin writes -> session lookup. */
app.use('/api/*', async (c, next) => {
  await ensureDb(c.env.DB);
  await next();
  c.header('Cache-Control', 'no-store');
});
app.use('/api/*', apiCors);
app.use('/api/*', sameOriginWrites);
app.use('/api/*', withAuth);

app.get('/api/health', (c) => c.json({ ok: true, name: 'Nexo Wave', now: nowIso() }));
app.route('/api/auth', authRoutes);
app.route('/api', communityRoutes);
app.use('/api/admin/*', requireAuth, requireOwner);
app.route('/api/admin', adminRoutes);
app.all('/api/*', (c) => c.json({ error: 'API route not found.' }, 404));

/* Everything else is the single-page app. */
async function serveAsset(c: Context<AppEnv>) {
  const request = c.req.raw;
  try {
    const response = await c.env.ASSETS.fetch(request);
    if (response.status === 404 && c.req.method === 'GET') {
      const accept = c.req.header('Accept') ?? '';
      if (accept.includes('text/html')) {
        const url = new URL(c.req.url);
        url.pathname = '/';
        url.search = '';
        return c.env.ASSETS.fetch(new Request(url.toString(), { method: 'GET', headers: request.headers }));
      }
    }
    return response;
  } catch (error) {
    console.error('Static asset fetch failed', error);
    return c.text('Nexo Wave is starting up. Please refresh in a moment.', 503);
  }
}

app.get('*', serveAsset);
app.notFound((c) => {
  if (c.req.path.startsWith('/api/')) return c.json({ error: 'Not found.' }, 404);
  return c.text('Not found', 404);
});

app.onError((error, c) => {
  console.error('Unhandled request error', error);
  if (c.req.path.startsWith('/api/')) {
    return c.json({ error: 'Something went wrong on our side. Please try again.' }, 500);
  }
  return c.text('Something went wrong. Please try again.', 500);
});

export default app;
