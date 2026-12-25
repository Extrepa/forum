# Errl Forum

[![Live Site](https://img.shields.io/badge/live-forum.errl.wtf-00e5ff)](https://forum.errl.wtf/)

The community hub and backend service for **Errl** — deployed to [https://forum.errl.wtf/](https://forum.errl.wtf/) on Cloudflare Workers (OpenNext) with D1 and R2.

> **Note:** This is a personal creative project that is publicly viewable for hosting and reference. Original artwork, character/avatar designs, lore, and source code are **All Rights Reserved** — see [Rights & Permissions](#rights--permissions) and [LICENSE](LICENSE).

---

## Errl Ecosystem (1-to-1 Connected Repositories)

The Errl ecosystem runs as two independent, tightly connected repositories that share authentication, themes, avatar sync, and visual settings across `*.errl.wtf`:

| Repository | Live Site | Purpose |
| :--- | :--- | :--- |
| **[Errl Portal](https://github.com/Extrepa/errl-portal)** | **[errl.wtf](https://errl.wtf/)** | **Front door & creative playground** — interactive landing scene, Errl Phone visual control panel, Errl Designer, Gallery, Element Vault, Studio toys, and Errl lore archive. |
| **[Errl Forum](https://github.com/Extrepa/forum)** *(this repo)* | **[forum.errl.wtf](https://forum.errl.wtf/)** | **Community hub & backend** — accounts/SSO, 16 community rooms, DMs, notifications, Avatar Studio, Theme & Account Studio, Border FX, and D1 cloud sync powering shared identity and presets across `errl.wtf`. |

How they connect 1-to-1:
- **Session & Identity:** `.errl.wtf` cookies, `src/lib/session.js`, and `src/lib/cors.js` serve shared auth state to `errl.wtf` (`/api/auth/*`, `/api/public/pulse`).
- **Two-Way Avatar Sync:** `AvatarCustomizer.js` and `ErrlFaceSvg.js` keep Forum avatars aligned with Errl Designer & Errl Phone via `/api/account/avatar`.
- **Backdrop & Theme Parity:** `PortalBackdrop.js` reads Portal's `errl_fx_v1` cookie when Forum-isolated backdrop preferences are unset, and `moodThemes.js` mirrors Portal mood themes.
- **Cloud State & Presets:** D1 stores signed-in users' Portal state and scene presets via `/api/account/portal-state` and `/api/portal/presets`.
- **Shared Navigation:** The Browse drawer, Account Overview mini-menu, and Live Pulse link seamlessly between Forum rooms and Portal destinations.

---

## What's in it

- **16 Community Rooms + Unified Feed & Search** — Announcements, Timeline, Forum, Lobby, Events (with RSVP), Music (YouTube/SoundCloud embeds), Projects (with updates & replies), Devlog, Art, Nostalgia, Lore, Memories, Bugs, Rant, Shitposts, and Drip Nomads, plus unified Feed, Search, Markdown uploader, inline image lightbox, drafts, and 30-day Trash retention.
- **Accounts, SSO & Roles** — claim-once + password, Google OAuth, self-serve password reset, `.errl.wtf` cross-subdomain cookie sessions, customizable username colors & social profiles, and role-gated access (Drip Nomads, Admin).
- **Messaging, Notifications & Section Bells** — split-pane direct & group messaging with Member Directory picker, edit/soft-delete, and unread counters; separate header Messages & Notifications controls; compact per-section subscribe bells.
- **Theme & Account Studio, Border FX & Boombox** — draft-first live preview with sticky Save/Discard bar and unsaved-changes guard, Saved Styles presets, mood themes, Forum-isolated backdrop FX, opt-in Border FX (Diffraction, Gradient Jumper, Static Noise, Canvas Header Bubble Snake), and opt-in Errl Boombox audio wave widget.
- **Avatar Studio & Portal Sync** — layered SVG Avatar Studio with Split & portaled Fullscreen modes, 6×2 palette, Avatar Border color picker, and two-way sync to Errl Designer & Errl Phone on `errl.wtf`.
- **Portal Ecosystem Bridge** — shared Browse preview & drawer, Live Forum Pulse, cross-origin CORS/CSRF rules, and D1 cloud backup for Portal state & presets.
- **Admin Console & Moderation** — dashboard stats, moderation queue, user delete/restore, backups, audit logs, and visitor/click telemetry.

---

## Technology

- **Next.js 15** (App Router, JS/JSX) + **React 18**
- **OpenNext (`@opennextjs/cloudflare`)** on **Cloudflare Workers** (`wrangler.toml`)
- **Cloudflare D1** (SQLite, binding `DB`, **85 migrations** `0001`–`0085`)
- **Cloudflare R2** (object storage, binding `UPLOADS`, bucket `errl-forum-uploads`)
- **`marked` + `sanitize-html`** (safe Markdown rendering), **`@floating-ui/react`** (popovers), **`fflate`** (compression)
- **ESLint** for code linting

---

## Getting started

```bash
npm install

# Copy env template
cp .env.example .env.local

# Apply D1 migrations locally
npm run db:migrate:local

# Dev server
npm run dev

# Lint & check tracked markdown links
npm run lint
npm run docs:check-links

# Production Next.js build & OpenNext Worker bundle
npm run build
npm run build:cf

# Local wrangler preview
npm run preview
```

### Deployment & migrations

```bash
npm run db:migrations:pending   # Check unapplied remote D1 migrations
npm run db:migrate:remote       # Apply remote D1 migrations (confirm first!)
./deploy.sh --preview           # Preview deploy from a feature branch
./deploy.sh --production        # Production deploy from main (confirm first!)
```

### Environment variables (`.env.example`)

- `ADMIN_RESET_TOKEN` — secret required for `POST /api/admin/reset-users`
- `IMAGE_UPLOAD_ALLOWLIST` — comma-separated usernames or `*`
- `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` — optional Google Sign-In OAuth 2.0 secrets

---

## Project structure

```
src/
  app/                     # Next.js App Router pages (rooms, account, messages, admin) & API routes
  components/              # Shared UI, Avatar Studio, Theme Studio, Border FX, Boombox, Header
  lib/                     # Auth, session, CORS, D1 db helper, Markdown, R2 uploads, telemetry
migrations/                # Append-only D1 SQL migrations (0001–0085)
public/                    # Static public assets
tools/                     # Documentation link checker
docs/                      # Documentation (start at docs/PROJECT_STATUS.md)
```

---

## Documentation

- **[docs/PROJECT_STATUS.md](docs/PROJECT_STATUS.md)** — live routes, migrations, cross-site contracts, doc map
- **[docs/FORUM_MAP.md](docs/FORUM_MAP.md)** — route & component code map
- **[docs/Guide.md](docs/Guide.md)** — local setup, Cloudflare bindings, deploy & formatting guide
- **[docs/Workflow-Rules.md](docs/Workflow-Rules.md)** — enforced branch, preview, and deploy rules
- **[docs/04-Migrations/MIGRATION_ORDER.md](docs/04-Migrations/MIGRATION_ORDER.md)** — canonical D1 migration order (`0001`–`0085`)
- **[docs/03-Features/COMMUNITY_ROOMS_AND_CONTENT.md](docs/03-Features/COMMUNITY_ROOMS_AND_CONTENT.md)** — 16 rooms, Feed, Search, uploads, drafts & Trash
- **[docs/03-Features/AUTH_ACCOUNTS_AND_ROLES.md](docs/03-Features/AUTH_ACCOUNTS_AND_ROLES.md)** — auth, Google OAuth, cookies, roles & Portal bridge APIs
- **[docs/03-Features/MESSAGING_NOTIFICATIONS_AND_HEADER_UPDATE.md](docs/03-Features/MESSAGING_NOTIFICATIONS_AND_HEADER_UPDATE.md)** — DMs, notifications, section bells & header menu
- **[docs/03-Features/AVATAR_SYSTEM.md](docs/03-Features/AVATAR_SYSTEM.md)** — Avatar Studio, Split/Fullscreen, border picker & Portal sync
- **[docs/03-Features/Border-FX-Experiments.md](docs/03-Features/Border-FX-Experiments.md)** — Theme Studio, Saved Styles, Border FX, Header Bubble Snake & Boombox
- **[docs/03-Features/ADMIN_AND_MODERATION.md](docs/03-Features/ADMIN_AND_MODERATION.md)** — Admin console, moderation, backups, audit logs & telemetry

Local-only (gitignored) historical logs and dated reports remain safely on disk: `05-Logs/`, `docs/01-Implementation/`, `docs/06-Verification/`, `docs/07-Planning/`, `docs/08-Reference/`, and superseded dated notes.

---

## Rights & Permissions

**Copyright © Extrepa (Chriss). All rights reserved.**

This repository is public on GitHub for hosting and reference, not as an open-source template. Original artwork, the Errl character, avatar designs, lore, UI copy, and site code may not be copied, redistributed, sold, minted, or republished as your own — or used for AI/ML training — without prior written permission. Third-party dependencies remain under their own licenses.

To request permission to use or feature anything from this project, reach out via [GitHub (`@Extrepa`)](https://github.com/Extrepa), [errl.wtf](https://errl.wtf/), or [forum.errl.wtf](https://forum.errl.wtf/). See [LICENSE](LICENSE) for full details.
