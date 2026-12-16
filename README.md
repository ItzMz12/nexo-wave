# Nexo Wave

An editable community hub with accounts, chat, support tickets, a full admin panel, an Odoo-style visual website builder, and an activity log.

- **Live website:** https://nexo-wave-2qucb8.freebuff.site
- **Live preview:** https://nexo-wave-2qucb8-preview.freebuff.site
- **GitHub repository (public):** https://github.com/ItzMz12/nexo-wave
- **GitHub Pages link (redirects to the live site):** https://itzmz12.github.io/nexo-wave/
- **Clone:** `git clone https://github.com/ItzMz12/nexo-wave.git`

> **Claim the owner account first.** The first account that registers becomes the owner. On a new deployment, register right away so nobody else can claim it. Later accounts are regular members. Only the owner can open the admin panel, do admin actions, and give ranks.

> **Why a redirect on GitHub Pages?** GitHub Pages can only serve static files. Nexo Wave needs a server for accounts, chat, tickets, and the database, so the app runs on Freebuff Sites and `docs/index.html` forwards the GitHub Pages link to it.

## What is included

| Area | What it does |
| --- | --- |
| Accounts | Register with username, email, and password. Sign in with username or email. Sign out. Change password (other sessions are signed out). |
| Roles | The first account is the `owner`. Only the owner can open the admin panel, moderate members, answer tickets, edit the website, and give ranks. The owner account is protected. |
| Ranks | 10 ranks the owner can give to members: Owner, Co-Owner, Admin, Staff, Developer, Thumbnail Designer, Animator, OG, VIP, Members. Ranks show on profiles and chat messages. |
| Chat | Lounge and Announcements rooms, polling every 2.5 seconds, day separators, staff-only announcements, message removal by staff. Room names and descriptions are editable. |
| Support tickets | Members open private tickets, reply, follow status, and close their own ticket. Staff see every ticket, reply, and set status and priority. |
| Admin panel | Overview with live stats, member moderation, ticket desk, website editor, and the activity log. |
| Moderation | Owner only: ban (permanent or timed), unban, timeout (5 minutes to 30 days), remove timeout, kick (sign out on every device), give or remove a rank. |
| Website builder | Odoo-style visual editor with a live preview, click-a-block editing, hide/reorder sections, a block library (Text, Call to action, Quote, Stats, Notice), five theme presets, colour/font/shape/background controls, desktop/tablet/mobile preview, undo/redo, and save-all. |
| Activity log | Records registrations, sign-ins, failed and blocked sign-ins, sign-outs, password changes, every moderation action, message removals, ticket events, and website saves. Filter by category, search, paginate, and auto-refresh. |

## Tech stack

- **Frontend:** React 19, React Router, Vite, TypeScript, Lucide icons, bundled Fontsource fonts.
- **Backend:** Hono running on Cloudflare Workers, compiled with esbuild.
- **Database:** Cloudflare D1 (SQLite). Tables and default content are created automatically on the first API request.
- **Hosting:** Freebuff Sites (`sites.manifest.json`, Worker module + static assets + D1 binding `DB`).

No third-party accounts, API keys, or secrets are needed. Sessions use an `HttpOnly`, `SameSite=Lax` cookie; passwords are stored as PBKDF2-SHA256 hashes (120,000 iterations, per-user salt). The session token is stored only as a SHA-256 hash.

## Project layout

```
shared/content.ts          Default copy for every editable part of the site
worker/
  index.ts                 API pipeline, security headers, static SPA serving
  db.ts                    Schema creation, seed data, audit logging helper
  lib.ts                   Password hashing, sessions, auth middleware, validation
  routes/auth.ts           Register, login, logout, me, password change
  routes/community.ts      Public content, chat, tickets
  routes/admin.ts          Stats, members, moderation, logs, website editor
src/
  pages/                   Home, Info, Support, Chat, Login, Register, Account, Admin
  admin/                   UsersPanel, LogsPanel, EditorPanel (builder shell),
                           BuilderPreview, BuilderInspector
  components/              Layout, TicketBoard, CustomBlocks, AuthArt, Toast, UI helpers
  lib/                     API client, auth + content providers, theme variables, formatters
  styles.css               Complete responsive design
  builder.css              Theme variables, custom blocks, builder and preview styles
scripts/
  build-worker.mjs         Bundles the Worker to dist/worker.js
  smoke.mjs                93-check API test
docs/index.html            GitHub Pages redirect to the live site
wrangler.local.jsonc       Local D1 binding for `wrangler dev`
sites.manifest.json        Deploy manifest for Freebuff Sites
```

## Run locally

Requirements: Node.js 20+ (tested on Node 24) and npm.

```bash
npm install
npm run dev:api     # Worker + local D1 on http://127.0.0.1:8787
npm run dev         # Vite on http://localhost:5173 (proxies /api to 8787)
```

Open http://localhost:5173 and register the first account to become the owner.

The local database is stored under `.wrangler/state`. To start again with an empty database, stop the API process and remove that folder.

## Test

The smoke test covers registration, login, roles, chat, tickets, moderation, password changes, editor updates, logs, and cross-site request blocking. It needs a fresh local database because it checks that the first account becomes the owner.

```bash
rm -rf .wrangler/state
npm run dev:api     # terminal 1
npm run smoke       # terminal 2
```

To test a deployed instance instead, pass `BASE=https://your-site` (only on an empty database). The local Worker listens on port 8787; stop any other local API on that port first.

## Build

```bash
npm run build
```

This runs the TypeScript check, builds the SPA into `dist/client`, and bundles the Worker into `dist/worker.js`.

## Deploy

The project is prepared for **Freebuff Sites**:

1. Keep a D1 database bound as `DB` in the target environment.
2. Deploy with `sites.manifest.json` as the manifest. The entrypoint name is `worker.js`, which maps to `dist/worker.js`; static assets come from `dist/client`; `spa` is enabled.
3. After the first deploy, register immediately to claim the owner account.

The preview environment and production environment each have their own database. Publishing to production is a separate step.

## Using the admin panel

1. Sign in as the owner and open **Admin panel**. Only the owner can see or use it.
2. **Overview** shows member, ticket, message, and log counts plus recent activity. It refreshes every 12 seconds.
3. **Members** — search or filter, then:
   - **Ban**: permanent or 1 hour to 30 days, with an optional reason. Sessions end immediately and sign-in is blocked.
   - **Timeout**: 5 minutes to 30 days. The member can read but cannot post in chat, open tickets, or reply. The reason shows on their account page.
   - **Kick**: ends every session at once; the member can sign in again unless banned or timed out.
   - **Rank**: pick one of the 10 ranks, or leave it empty to remove the rank.
4. **Tickets** lists every ticket with status filters, the full thread, reply box, and status/priority controls.
5. **Website builder** is a three-panel visual editor:
   - **Left:** switch pages, see the section outline for the current page, drag sections to reorder, click the eye to hide or show a section, add new blocks from the block library, and open Theme & style, Header & menu, or Footer.
   - **Middle:** live preview of the page with nothing saved yet. Click any block in the preview to select it. Use the Desktop / Tablet / Mobile buttons, Undo / Redo, Discard, and Save changes. The preview is inert, so clicks only select blocks.
   - **Right:** edit the selected block. Every field updates the preview instantly. Use the section controls to hide/show, change the section background, or move it up/down.
   - **Theme & style:** pick Midnight, Ocean, Sunset, Forest, or Royal, then fine-tune the accent and surface colours, heading/body fonts, corner roundness, content width, section spacing, button shape, hero layout, page background, and card style.
   - **Custom blocks:** add Text, Call to action, Quote, Stats, or Notice. Drag blocks onto the preview or click to add. Each block can be edited, duplicated, reordered, styled, or deleted.
   - **Saving:** press **Save changes** (or Ctrl/Cmd+S) to save every changed part in one go. Unsaved parts show a count in the top bar. Each save is recorded in the activity log.
6. **Activity log** shows time, actor, action, target, details, and IP. Use the category pills or search, and leave **Auto refresh** on for updates every 8 seconds.

## Notes and limits

- Chat and ticket updates use polling (2.5–6 seconds), not WebSockets.
- Each editor part (`site`, `home`, `info`, `support`, `chat`, `design`, `layout`) is limited to 80 KB. Each page can have up to 8 custom blocks; each custom Stats block has up to 4 items.
- The chat editor keeps the two room IDs (`lounge`, `announcements`) so existing messages stay in place.
- Banned or kicked members lose access immediately on their next request. Their content is not deleted.
- Never commit real secrets to the repository. The project does not need any.
- The support emails in the default content (`support@nexowave.example`, `hello@nexowave.example`) are placeholders. Change them in **Website editor → Brand & navigation** and the Information page.
