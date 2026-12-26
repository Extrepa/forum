# Errl Forum — Project Status

**Last updated:** 2026-12-25
**Purpose:** Single entry point for what is live on `forum.errl.wtf`, D1 migration status, cross-site contracts, and the documentation map.
**Companion repo:** [Extrepa/errl-portal](https://github.com/Extrepa/errl-portal) (`https://errl.wtf/`) — interactive landing scene, Errl Phone, Errl Designer, Gallery, Element Vault, Studio toys, and Errl lore archive.

---

## Live routes

Deployed to [https://forum.errl.wtf/](https://forum.errl.wtf/) via OpenNext on Cloudflare Workers (`wrangler.toml`).

| Group | Routes | Purpose |
|-------|--------|---------|
| **Core** | `/`, `/feed`, `/search` | Welcome Hero + room cards, unified activity feed, global search |
| **Core Community** | `/announcements`, `/timeline`, `/forum`, `/lobby`, `/events`, `/music`, `/projects`, `/devlog` | Primary rooms with detail routes (`/[id]`), embeds, updates, and RSVP |
| **Creative & Culture** | `/art`, `/nostalgia`, `/art-nostalgia`, `/lore`, `/memories`, `/lore-memories`, `/bugs`, `/rant`, `/bugs-rant`, `/shitposts` | Niche rooms and paired view routes |
| **Role-Gated** | `/nomads` | Drip Nomads / Admin space |
| **Accounts & Profiles** | `/account`, `/profile/[username]` | Tabbed account settings, Avatar Studio, Theme & UI Studio, public profiles |
| **Messaging** | `/messages` | Split-pane DMs & group chats with Member Directory picker |
| **Admin** | `/admin`, `/admin/moderation`, `/admin/backups` | Admin console, moderation queue, backups, user delete/restore |

API route groups live under `src/app/api/`: `account`, `admin`, `auth`, `claim`, `devlog`, `events`, `forum`, `likes`, `markdown`, `media`, `messages`, `music`, `notifications`, `portal`, `posts`, `projects`, `public`, `search`, `shitposts`, `status`, `telemetry`, `threads`, `timeline`, `user`.

---

## D1 migrations & bindings

- **Database:** `errl_forum_db` (binding `DB`)
- **Migrations:** 85 append-only SQL files (`0001`–`0085`). Latest: **`0085_messaging_and_notification_overhaul.sql`**. See [04-Migrations/MIGRATION_ORDER.md](./04-Migrations/MIGRATION_ORDER.md).
- **Storage:** Cloudflare R2 bucket `errl-forum-uploads` (binding `UPLOADS`).
- **Environment separation:** Preview deploys (`[env.preview]` in `wrangler.toml`) use `workers.dev` URLs with empty `routes` so they never claim `forum.errl.wtf`.

---

## Cross-site contracts with `errl.wtf`

1. **Auth, session & CORS:** `src/lib/session.js`, `src/lib/auth.js`, `src/lib/cors.js`, `/api/auth/me`, `/api/auth/ui-prefs`, `/api/public/pulse`.
2. **Portal state & presets sync:** `/api/account/portal-state` (`0080`), `/api/portal/presets` (`0084` — supports `kind: 'site_default'` / slug `__site_default__`, 32 KB payload cap, admin-only publish/clear, returned as `siteDefault` on `GET`; no new SQL migration needed).
3. **Mood themes & backdrop parity:** `src/lib/moodThemes.js`, `src/components/PortalBackdrop.js` (reads `errl_fx_v1` cookie when Forum-isolated `errl_forum_backdrop_fx_v1` is unset).
4. **Two-way Avatar ↔ Errl sync:** `src/components/AvatarCustomizer.js`, `src/components/ErrlFaceSvg.js`, `/api/account/avatar`.
5. **Border FX parity:** `src/components/ForumBorderFxHost.js`, `src/components/CompactFxControls.js`, `src/lib/fxIntensityPresets.js`.

---

## Known operational notes

| Item | Notes |
|------|-------|
| No automated test suite / CI yet | Verification currently uses `npm run lint`, `npm run docs:check-links`, `npm run build`, `npm run build:cf`, and `./deploy.sh --preview` before merging to `main`. |
| Remote migration auth | `npm run db:migrations:pending` and `db:migrate:remote` require Wrangler auth (`CLOUDFLARE_API_TOKEN` in non-interactive shells). |
| Local-only archives | Historical logs and dated Jan–Apr 2026 notes are kept on disk (gitignored) under `05-Logs/`, `docs/01-Implementation/`, `docs/06-Verification/`, `docs/07-Planning/`, `docs/08-Reference/`, and superseded dated files. |

---

## Documentation map

| Doc | Role |
|-----|------|
| **This file** | North star — routes, migrations, contracts, notes |
| [FORUM_MAP.md](./FORUM_MAP.md) | Visual-to-code route & component map |
| [Guide.md](./Guide.md) | Local setup, Cloudflare bindings, deploy & formatting |
| [Workflow-Rules.md](./Workflow-Rules.md) | Enforced branch, preview & deploy rules |
| [Development-Workflow.md](./Development-Workflow.md) | Feature branch & PR workflow |
| [Errl-Forum_GitHub-Cloudflare-Workflow.md](./Errl-Forum_GitHub-Cloudflare-Workflow.md) | GitHub + Cloudflare Worker workflow |
| [Quick-Reference.md](./Quick-Reference.md) | Command cheat sheet |
| [04-Migrations/MIGRATION_ORDER.md](./04-Migrations/MIGRATION_ORDER.md) | Canonical D1 migration order (`0001`–`0085`) |
| [03-Features/COMMUNITY_ROOMS_AND_CONTENT.md](./03-Features/COMMUNITY_ROOMS_AND_CONTENT.md) | 16 rooms, Feed, Search, uploads, drafts & Trash |
| [03-Features/AUTH_ACCOUNTS_AND_ROLES.md](./03-Features/AUTH_ACCOUNTS_AND_ROLES.md) | Auth, Google OAuth, cookies, roles & Portal bridge |
| [03-Features/MESSAGING_NOTIFICATIONS_AND_HEADER_UPDATE.md](./03-Features/MESSAGING_NOTIFICATIONS_AND_HEADER_UPDATE.md) | DMs, notifications, section bells & header menu |
| [03-Features/AVATAR_SYSTEM.md](./03-Features/AVATAR_SYSTEM.md) | Avatar Studio, Split/Fullscreen, border picker & sync |
| [03-Features/Border-FX-Experiments.md](./03-Features/Border-FX-Experiments.md) | Theme Studio, Saved Styles, Border FX, Bubble Snake & Boombox |
| [03-Features/ADMIN_AND_MODERATION.md](./03-Features/ADMIN_AND_MODERATION.md) | Admin console, moderation, backups, audit & telemetry |
| [03-Features/RECENT_ACTIVITY_DISPLAY_AND_LOGGING.md](./03-Features/RECENT_ACTIVITY_DISPLAY_AND_LOGGING.md) | User activity log (`0078`) and display |
| [VIEW-COUNT-SYSTEM.md](./VIEW-COUNT-SYSTEM.md) | View tracking system |
| [Errl-Lore.md](./Errl-Lore.md) | Canonical Errl origin lore |
| [common-database-commands.md](./common-database-commands.md) | Common Wrangler / D1 commands |
| [02-Deployment/WORKER_CPU_LIMIT_ERROR_1102.md](./02-Deployment/WORKER_CPU_LIMIT_ERROR_1102.md) | Cloudflare Worker Error 1102 notes |
| [forum-texts/README.md](./forum-texts/README.md) | UI copy & tone guide |
