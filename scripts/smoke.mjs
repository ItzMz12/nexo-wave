/**
 * End-to-end API smoke test. Run against a FRESH local database:
 *   npm run dev:api      (in one terminal, after removing .wrangler/state)
 *   npm run smoke        (in another terminal)
 *
 * Override the target with BASE=https://your-site npm run smoke.
 * The script only works on a fresh database because it checks that the first
 * registered account becomes the owner.
 */
import assert from 'node:assert/strict';

const BASE = process.env.BASE || 'http://127.0.0.1:8787';
const stamp = Date.now().toString(36).slice(-5);

class Client {
  constructor(name) {
    this.name = name;
    this.cookie = '';
  }
  async req(method, path, body, headers = {}) {
    const h = { ...headers };
    if (body !== undefined) h['Content-Type'] = 'application/json';
    if (this.cookie) h.Cookie = this.cookie;
    const res = await fetch(`${BASE}${path}`, {
      method,
      headers: h,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const setCookies = typeof res.headers.getSetCookie === 'function' ? res.headers.getSetCookie() : [];
    for (const raw of setCookies) {
      const [pair] = raw.split(';');
      const idx = pair.indexOf('=');
      if (pair.slice(0, idx) === 'nexo_session') {
        const value = pair.slice(idx + 1);
        this.cookie = value ? `nexo_session=${value}` : '';
      }
    }
    const text = await res.text();
    let data = null;
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
    return { status: res.status, data, headers: res.headers };
  }
  get(path) {
    return this.req('GET', path);
  }
  post(path, body, headers) {
    return this.req('POST', path, body, headers);
  }
  put(path, body) {
    return this.req('PUT', path, body);
  }
  patch(path, body) {
    return this.req('PATCH', path, body);
  }
  delete(path) {
    return this.req('DELETE', path);
  }
}

let passed = 0;
function expect(label, res, status) {
  passed += 1;
  assert.equal(res.status, status, `${label}: expected HTTP ${status}, got ${res.status} — ${JSON.stringify(res.data)}`);
  console.log(`  ok  ${label}`);
  return res.data;
}

const owner = new Client('owner');
const alice = new Client('alice');
const bob = new Client('bob');

const ownerName = `owner_${stamp}`;
const aliceName = `alice_${stamp}`;
const bobName = `bob_${stamp}`;
const password = 'Wave-rider-2026!';

console.log(`Nexo Wave smoke test → ${BASE}`);

/* 1. Public content and health */
const health = await owner.get('/api/health');
expect('health check', health, 200);
assert.equal(health.data.ok, true);

const initialContent = (await owner.get('/api/content')).data.content;
assert.equal(initialContent.site.brand.name, 'Nexo Wave');
console.log('  ok  public content loads');

/* 2. Registration, owner bootstrap, validation */
let data = expect('register owner (first account)', await owner.post('/api/auth/register', {
  username: ownerName,
  email: `${ownerName}@example.com`,
  password,
}), 201);
assert.equal(data.user.role, 'owner', 'first account should be the owner');
const ownerId = data.user.id;

data = expect('register alice', await alice.post('/api/auth/register', {
  username: aliceName,
  email: `${aliceName}@example.com`,
  password,
}), 201);
assert.equal(data.user.role, 'user');
const aliceId = data.user.id;

data = expect('register bob', await bob.post('/api/auth/register', {
  username: bobName,
  email: `${bobName}@example.com`,
  password,
}), 201);
const bobId = data.user.id;

expect('duplicate username blocked', await bob.post('/api/auth/register', {
  username: aliceName.toUpperCase(),
  email: `other_${stamp}@example.com`,
  password,
}), 409);
expect('duplicate email blocked', await bob.post('/api/auth/register', {
  username: `other_${stamp}`,
  email: `${aliceName}@example.com`,
  password,
}), 409);
expect('weak password blocked', await bob.post('/api/auth/register', {
  username: `weak_${stamp}`,
  email: `weak_${stamp}@example.com`,
  password: 'short',
}), 400);
expect('bad username blocked', await bob.post('/api/auth/register', {
  username: 'a!',
  email: `bad_${stamp}@example.com`,
  password,
}), 400);

/* 3. Sessions and access control */
data = expect('me returns owner', await owner.get('/api/auth/me'), 200);
assert.equal(data.user.role, 'owner');
assert.equal(data.user.email, `${ownerName}@example.com`);
assert.equal(data.user.password_hash, undefined, 'password hash must never be returned');

expect('member cannot open admin users', await alice.get('/api/admin/users'), 403);
expect('guest cannot open admin users', await new Client('guest').get('/api/admin/users'), 401);
expect('guest cannot open chat rooms', await new Client('guest').get('/api/chat/rooms'), 401);
expect('wrong password rejected', await new Client('x').post('/api/auth/login', {
  identifier: aliceName,
  password: 'not-the-password',
}), 401);

const aliceLogin = new Client('alice-login');
data = expect('login with email', await aliceLogin.post('/api/auth/login', {
  identifier: `${aliceName}@example.com`,
  password,
}), 200);
assert.equal(data.user.id, aliceId);

/* 4. Website editor + public content */
data = expect('owner saves home hero (partial update)', await owner.put('/api/admin/content/home', {
  hero: { title: 'Ride the test wave.' },
}), 200);
assert.ok(data.changedSections.includes('hero'));

const afterHome = (await owner.get('/api/content')).data.content.home;
assert.equal(afterHome.hero.title, 'Ride the test wave.');
assert.equal(afterHome.hero.subtitle, initialContent.home.hero.subtitle, 'untouched fields must be kept');
assert.deepEqual(afterHome.features, initialContent.home.features, 'untouched arrays must be kept');

expect('member cannot edit website', await alice.put('/api/admin/content/home', { hero: { title: 'Nope' } }), 403);
expect('unknown content key rejected', await owner.put('/api/admin/content/unknown', {}), 404);

data = expect('owner edits chat rooms through content editor', await owner.put('/api/admin/content/chat', {
  rooms: [
    { id: 'lounge', name: 'Test Lounge', description: 'Changed in smoke test.' },
    { id: 'announcements', name: 'Announcements', description: initialContent.chat.rooms[1].description },
  ],
}), 200);
assert.ok(Array.isArray(data.changedSections));

const roomsAfterEdit = (await alice.get('/api/chat/rooms')).data.rooms;
const lounge = roomsAfterEdit.find((room) => room.id === 'lounge');
assert.equal(lounge.name, 'Test Lounge', 'room name edits must reach the chat');
assert.equal(lounge.description, 'Changed in smoke test.');

/* 5. Chat */
data = expect('alice posts in lounge', await alice.post('/api/chat/rooms/lounge/messages', {
  body: 'Hello from the smoke test!',
}), 201);
const messageId = data.message.id;

data = expect('owner posts in announcements', await owner.post('/api/chat/rooms/announcements/messages', {
  body: 'Staff announcement from smoke test.',
}), 201);
assert.equal(data.message.user.role, 'owner');

expect('member cannot post in staff-only room', await alice.post('/api/chat/rooms/announcements/messages', {
  body: 'Should be blocked.',
}), 403);
expect('empty chat message rejected', await alice.post('/api/chat/rooms/lounge/messages', { body: '   ' }), 400);
expect('overlong chat message rejected', await alice.post('/api/chat/rooms/lounge/messages', {
  body: 'x'.repeat(2001),
}), 400);

data = expect('fetch lounge messages', await bob.get('/api/chat/rooms/lounge/messages'), 200);
const sawMessage = data.messages.some((message) => message.id === messageId && message.body === 'Hello from the smoke test!');
assert.ok(sawMessage, 'new message must be visible to other members');
assert.equal(data.messages[0].user.email, undefined, 'chat must not leak emails');

expect('member cannot delete chat messages', await bob.delete(`/api/chat/messages/${messageId}`), 403);
data = expect('owner removes chat message', await owner.delete(`/api/chat/messages/${messageId}`), 200);
assert.equal(data.ok, true);

data = expect('removed message is replaced by a note', await bob.get('/api/chat/rooms/lounge/messages'), 200);
const removed = data.messages.find((message) => message.id === messageId);
assert.equal(removed.deleted, true);
assert.match(removed.body, /removed by a moderator/i);

/* 6. Tickets */
data = expect('alice opens a ticket', await alice.post('/api/tickets', {
  subject: 'Smoke test ticket',
  category: 'bug',
  priority: 'high',
  body: 'Something is not working in the smoke test.',
}), 201);
const ticketId = data.ticket.id;
assert.equal(data.ticket.status, 'open');
assert.equal(data.ticket.messageCount, 1);

data = expect('alice sees her ticket', await alice.get('/api/tickets'), 200);
assert.ok(data.tickets.some((ticket) => ticket.id === ticketId));
data = expect('bob does not see alice ticket in his list', await bob.get('/api/tickets'), 200);
assert.ok(!data.tickets.some((ticket) => ticket.id === ticketId));
expect('bob cannot read alice ticket', await bob.get(`/api/tickets/${ticketId}`), 403);
expect('bob cannot reply to alice ticket', await bob.post(`/api/tickets/${ticketId}/messages`, { body: 'Sneaky' }), 403);
expect('bob cannot change alice ticket', await bob.patch(`/api/tickets/${ticketId}`, { status: 'closed' }), 403);

data = expect('admin ticket scope lists alice ticket', await owner.get('/api/tickets?scope=all'), 200);
assert.ok(data.tickets.some((ticket) => ticket.id === ticketId));
assert.equal(data.scope, 'all');

data = expect('owner replies to ticket', await owner.post(`/api/tickets/${ticketId}/messages`, {
  body: 'Thanks for the report. We are looking into it.',
}), 201);
assert.equal(data.ticket.status, 'in_progress', 'staff reply should move an open ticket to in progress');
assert.equal(data.messages.length, 2);
assert.equal(data.messages[1].author.role, 'owner');

data = expect('alice replies to ticket', await alice.post(`/api/tickets/${ticketId}/messages`, {
  body: 'Here is one more detail.',
}), 201);
assert.equal(data.messages.length, 3);

expect('member cannot change ticket priority', await alice.patch(`/api/tickets/${ticketId}`, { priority: 'urgent' }), 403);
data = expect('alice closes her ticket', await alice.patch(`/api/tickets/${ticketId}`, { status: 'closed' }), 200);
assert.equal(data.status, 'closed');
expect('closed ticket rejects replies', await alice.post(`/api/tickets/${ticketId}/messages`, { body: 'One more thing' }), 409);
data = expect('owner reopens and reprioritizes ticket', await owner.patch(`/api/tickets/${ticketId}`, {
  status: 'resolved',
  priority: 'urgent',
}), 200);
assert.equal(data.status, 'resolved');
assert.equal(data.priority, 'urgent');

/* 7. Moderation: roles, timeout, kick, ban, unban */
expect('owner cannot ban the owner account', await owner.post(`/api/admin/users/${ownerId}/action`, {
  action: 'ban',
}), 400);
expect('alice cannot use moderation actions', await alice.post(`/api/admin/users/${bobId}/action`, { action: 'timeout', minutes: 5 }), 403);

data = expect('owner promotes bob to admin', await owner.post(`/api/admin/users/${bobId}/action`, { action: 'promote' }), 200);
assert.match(data.message, /admin/i);
data = expect('bob now opens admin users', await bob.get('/api/admin/users'), 200);
assert.equal(data.users.find((member) => member.id === bobId).role, 'admin');

expect('admin cannot promote members', await bob.post(`/api/admin/users/${aliceId}/action`, { action: 'promote' }), 403);
expect('admin cannot ban owner', await bob.post(`/api/admin/users/${ownerId}/action`, { action: 'ban' }), 400);

data = expect('admin bob times out alice', await bob.post(`/api/admin/users/${aliceId}/action`, {
  action: 'timeout',
  minutes: 15,
  reason: 'Smoke test timeout',
}), 200);
assert.match(data.message, /timed out/i);
data = expect('alice sees timeout on her account', await alice.get('/api/auth/me'), 200);
assert.ok(data.user.timeout_until, 'timeout_until should be set');
assert.equal(data.user.timeout_reason, 'Smoke test timeout');

data = expect('timed-out alice cannot post in chat', await alice.post('/api/chat/rooms/lounge/messages', { body: 'Blocked' }), 403);
assert.equal(data.code, 'TIMED_OUT');
data = expect('timed-out alice cannot open a ticket', await alice.post('/api/tickets', {
  subject: 'Blocked ticket',
  category: 'general',
  priority: 'normal',
  body: 'This should not be created.',
}), 403);
assert.equal(data.code, 'TIMED_OUT');

data = expect('owner removes alice timeout', await owner.post(`/api/admin/users/${aliceId}/action`, { action: 'untimeout' }), 200);
assert.match(data.message, /removed/i);
expect('alice can post again', await alice.post('/api/chat/rooms/lounge/messages', { body: 'Back from timeout.' }), 201);

data = expect('owner sets another timeout on alice', await owner.post(`/api/admin/users/${aliceId}/action`, {
  action: 'timeout',
  minutes: 5,
  reason: 'Kick test',
}), 200);
data = expect('owner kicks alice (ends sessions)', await owner.post(`/api/admin/users/${aliceId}/action`, {
  action: 'kick',
  reason: 'Smoke test kick',
}), 200);
assert.match(data.message, /signed out/i);

data = expect('kicked alice is no longer signed in', await alice.get('/api/auth/me'), 200);
assert.equal(data.user, null);
expect('kicked alice cannot use her old session', await alice.get('/api/chat/rooms'), 401);
const aliceAgain = new Client('alice-again');
expect('kicked alice can sign in again', await aliceAgain.post('/api/auth/login', { identifier: aliceName, password }), 200);
data = expect('alice still has her timeout after signing in', await aliceAgain.get('/api/auth/me'), 200);
assert.ok(data.user.timeout_until);
data = expect('timed-out alice still cannot post', await aliceAgain.post('/api/chat/rooms/lounge/messages', { body: 'Still blocked' }), 403);
assert.equal(data.code, 'TIMED_OUT');
expect('owner clears timeout again', await owner.post(`/api/admin/users/${aliceId}/action`, { action: 'untimeout' }), 200);
expect('alice can post after second timeout ends', await aliceAgain.post('/api/chat/rooms/lounge/messages', { body: 'Free again.' }), 201);

data = expect('owner bans bob for one hour', await owner.post(`/api/admin/users/${bobId}/action`, {
  action: 'ban',
  hours: 1,
  reason: 'Smoke test ban',
}), 200);
assert.match(data.message, /banned until/i);
data = expect('banned bob is no longer signed in', await bob.get('/api/auth/me'), 200);
assert.equal(data.user, null);
expect('banned bob cannot use his old session', await bob.get('/api/chat/rooms'), 401);
data = expect('banned bob cannot sign in', await new Client('bob-banned').post('/api/auth/login', { identifier: bobName, password }), 403);
assert.equal(data.code, 'BANNED');

data = expect('owner unbans bob', await owner.post(`/api/admin/users/${bobId}/action`, { action: 'unban' }), 200);
const bobBack = new Client('bob-back');
expect('bob can sign in after unban', await bobBack.post('/api/auth/login', { identifier: bobName, password }), 200);

data = expect('owner permanently bans bob', await owner.post(`/api/admin/users/${bobId}/action`, {
  action: 'ban',
  hours: 0,
  reason: 'Permanent smoke test',
}), 200);
assert.match(data.message, /bob.*is banned/i);
expect('unban bob after permanent ban', await owner.post(`/api/admin/users/${bobId}/action`, { action: 'unban' }), 200);
const bobBack2 = new Client('bob-back-2');
expect('bob signs in after second unban', await bobBack2.post('/api/auth/login', { identifier: bobName, password }), 200);

data = expect('owner demotes bob', await owner.post(`/api/admin/users/${bobId}/action`, { action: 'demote' }), 200);
expect('demoted bob loses admin access', await bobBack2.get('/api/admin/users'), 403);
expect('demoting a regular member is rejected', await owner.post(`/api/admin/users/${bobId}/action`, { action: 'demote' }), 400);
expect('invalid timeout value rejected', await owner.post(`/api/admin/users/${aliceId}/action`, { action: 'timeout', minutes: 0 }), 400);
expect('unknown moderation action rejected', await owner.post(`/api/admin/users/${aliceId}/action`, { action: 'explode' }), 400);

/* 8. Password change */
expect('wrong current password rejected', await aliceAgain.post('/api/auth/password', {
  currentPassword: 'nope',
  newPassword: 'New-wave-pass-2026!',
}), 400);
data = expect('alice changes password', await aliceAgain.post('/api/auth/password', {
  currentPassword: password,
  newPassword: 'New-wave-pass-2026!',
}), 200);
assert.match(data.message, /Password updated/i);
expect('alice stays signed in on this device', await aliceAgain.get('/api/auth/me'), 200);
expect('old password no longer works', await new Client('old').post('/api/auth/login', { identifier: aliceName, password }), 401);
expect('new password works', await new Client('new').post('/api/auth/login', { identifier: aliceName, password: 'New-wave-pass-2026!' }), 200);

/* 9. Logging */
const logsData = expect('owner reads activity log', await owner.get('/api/admin/logs?limit=100'), 200);
const actions = new Set(logsData.logs.map((entry) => entry.action));
for (const action of [
  'register',
  'login',
  'login_failed',
  'login_banned',
  'password_change',
  'content_update',
  'message_delete',
  'ticket_create',
  'ticket_reply',
  'ticket_status',
  'user_promote',
  'user_demote',
  'user_timeout',
  'user_untimeout',
  'user_kick',
  'user_ban',
  'user_unban',
]) {
  assert.ok(actions.has(action), `expected activity log to include "${action}"`);
}
console.log('  ok  log contains every expected action type');

assert.ok(logsData.total >= 25, 'expected many logged actions');
assert.ok(logsData.logs.every((entry) => !JSON.stringify(entry).includes(password)), 'logs must never contain passwords');

const moderationLogs = expect('filter log by moderation category', await owner.get('/api/admin/logs?category=moderation&limit=100'), 200);
assert.ok(moderationLogs.logs.length > 0);
assert.ok(moderationLogs.logs.every((entry) => entry.action.startsWith('user_') || entry.action === 'message_delete'));

const searchLogs = expect('search log by actor', await owner.get(`/api/admin/logs?q=${encodeURIComponent(bobName)}&limit=100`), 200);
assert.ok(searchLogs.logs.length > 0);
assert.ok(searchLogs.logs.some((entry) => entry.actorUsername === bobName || entry.details?.includes(bobName)));

const paged = expect('paginate log', await owner.get('/api/admin/logs?limit=5&page=2'), 200);
assert.equal(paged.logs.length, 5);
assert.ok(paged.pages >= 2);
assert.equal(paged.page, 2);

expect('member cannot read activity log', await aliceAgain.get('/api/admin/logs'), 403);

const stats = expect('owner reads overview stats', await owner.get('/api/admin/stats'), 200);
assert.equal(stats.stats.users, 3);
assert.ok(stats.stats.logs >= logsData.total);
assert.ok(stats.stats.messages >= 3);
assert.ok(stats.stats.totalTickets >= 1);
assert.equal(stats.stats.openTickets, 0, 'the only ticket was resolved during the test');
assert.ok(stats.recentLogs.length > 0);
console.log('  ok  overview stats and recent activity are populated');

/* 10. CSRF and logout */
expect('cross-site write is blocked', await owner.post('/api/auth/logout', {}, { Origin: 'https://evil.example', 'Sec-Fetch-Site': 'cross-site' }), 403);
expect('owner session survives blocked logout', await owner.get('/api/auth/me'), 200);
expect('owner logs out', await owner.post('/api/auth/logout'), 200);
data = expect('owner is signed out', await owner.get('/api/auth/me'), 200);
assert.equal(data.user, null);
expect('guest API 404 is JSON', await owner.get('/api/nope'), 404);

/* 11. Restore edited content */
expect('restore home content', await (async () => {
  const helper = new Client('helper');
  await helper.post('/api/auth/login', { identifier: ownerName, password });
  return helper.put('/api/admin/content/home', initialContent.home);
})(), 200);
const helper = new Client('helper2');
await helper.post('/api/auth/login', { identifier: ownerName, password });
expect('restore chat content and rooms', await helper.put('/api/admin/content/chat', initialContent.chat), 200);
const restoredRooms = (await aliceAgain.get('/api/chat/rooms')).data.rooms;
assert.equal(restoredRooms.find((room) => room.id === 'lounge').name, initialContent.chat.rooms[0].name);
assert.equal((await helper.get('/api/content')).data.content.home.hero.title, initialContent.home.hero.title);

console.log(`\nAll ${passed} checks passed.`);
