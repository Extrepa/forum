# Errl Forum — Setup & Operations Guide

**Last updated:** 2026-12-25
Personal reference for running, migrating, building, and deploying **Errl Forum** (`https://forum.errl.wtf/`).

---

## Project overview

Errl Forum is the community hub and backend service for **Errl**, paired 1-to-1 with **[Errl Portal](https://github.com/Extrepa/errl-portal)** (`https://errl.wtf/`).

- **Stack:** Next.js 15 (App Router, JS/JSX), React 18, OpenNext (`@opennextjs/cloudflare`), Cloudflare Workers
- **Database:** Cloudflare D1 (`errl_forum_db`, binding `DB`, migrations `0001`–`0085`)
- **Storage:** Cloudflare R2 (`errl-forum-uploads`, binding `UPLOADS`)
- **Auth:** Guest read access, claim-once username + password, optional Google OAuth 2.0, self-serve password reset, `.errl.wtf` cookie sessions
- **Content:** Safe Markdown (`marked` + `sanitize-html`), R2 image uploads + lightbox, drafts, 30-day Trash retention

For a full route and feature breakdown, see [PROJECT_STATUS.md](./PROJECT_STATUS.md) and [FORUM_MAP.md](./FORUM_MAP.md).

---

## Rights note

This repository is publicly viewable for hosting and reference. Original artwork, character/avatar designs, lore, UI copy, and custom source code are **All Rights Reserved** — see [LICENSE](../LICENSE).

---

## Local development

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy environment template:
   ```bash
   cp .env.example .env.local
   ```
3. Apply D1 migrations locally:
   ```bash
   npm run db:migrate:local
   ```
   See [04-Migrations/MIGRATION_ORDER.md](./04-Migrations/MIGRATION_ORDER.md) for canonical order.
4. Start the local dev server:
   ```bash
   npm run dev
   ```

---

## Cloudflare setup & bindings (`wrangler.toml`)

1. Authenticate Wrangler:
   ```bash
   npx wrangler login
   ```
2. **D1 Database (`DB`):** `errl_forum_db` (ID configured in `wrangler.toml`).
   - Check unapplied remote migrations: `npm run db:migrations:pending`
   - Apply remote migrations (confirm first!): `npm run db:migrate:remote`
3. **R2 Bucket (`UPLOADS`):** `errl-forum-uploads` (image/media uploads).
4. **Secrets & vars:**
   - `ADMIN_RESET_TOKEN` — `npx wrangler secret put ADMIN_RESET_TOKEN` (required for `POST /api/admin/reset-users`)
   - `IMAGE_UPLOAD_ALLOWLIST` — `*` for all signed-in users, or a comma-separated username list
   - `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` — optional Google Sign-In OAuth 2.0 secrets
5. **Custom domain & preview isolation:**
   - Production routes to `forum.errl.wtf` (`routes` in `wrangler.toml`).
   - `[env.preview]` clears `routes` and enables `workers.dev` preview URLs so preview deploys never claim production.

---

## Build, check & deploy

```bash
npm run lint                 # ESLint
npm run docs:check-links     # Verify tracked markdown links
npm run build                # Next.js production build
npm run build:cf             # OpenNext Cloudflare Worker bundle (.open-next/)
npm run preview              # Local wrangler dev preview

./deploy.sh --preview        # Preview deploy from a feature branch (feat/, fix/, refactor/, chore/)
./deploy.sh --production     # Production deploy from main (confirm first!)
```

See [Workflow-Rules.md](./Workflow-Rules.md) for enforced branch and preview-first rules.

---

## Admin reset

To wipe usernames and content (emergency only):
- `POST /api/admin/reset-users`
- Header: `x-admin-token: <ADMIN_RESET_TOKEN>`

---

## Formatting cheatsheet

- Bold: `**text**`
- Italic: `*text*`
- Underline: `<u>text</u>`
- Heading: `## Heading` or `### Heading`
- Link: `[label](https://example.com)`
- Mentions: `@username`

---

## Common issues

- `next: command not found`: run `npm install`.
- D1 errors: verify `database_id` in `wrangler.toml` and run `npm run db:migrate:local` (or `db:migrations:pending` for remote).
- Build fails: run `npm run build` then `npm run build:cf`.
- Worker CPU limit (Error 1102): see [02-Deployment/WORKER_CPU_LIMIT_ERROR_1102.md](./02-Deployment/WORKER_CPU_LIMIT_ERROR_1102.md).
