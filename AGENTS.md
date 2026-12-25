# AGENTS.md — working in errl-portal-forum-docs

Start here for any agent or contributor session on the Errl Forum (`https://forum.errl.wtf`).
For cross-site sync with the main portal (`errl.wtf`), also read `../AGENTS.md`.

## Read First

1. `README.md`, `docs/PROJECT_STATUS.md`, and `docs/FORUM_MAP.md` — live routes, feature overview, code map, and cross-site contracts
2. `docs/Guide.md` and `docs/Workflow-Rules.md` — setup, Cloudflare bindings, and enforced branch/build/deploy rules
3. `docs/04-Migrations/MIGRATION_ORDER.md` — D1 migration numbering, order, and recovery notes

## Stack & Bindings

- **Framework:** Next.js 15 (App Router, JS/JSX) + React 18
- **Hosting:** Cloudflare Workers via `@opennextjs/cloudflare` (`wrangler.toml`, custom domain `forum.errl.wtf`)
- **Database:** Cloudflare D1 (`errl_forum_db`, binding `DB`, migrations in `migrations/`)
- **Storage:** Cloudflare R2 (`errl-forum-uploads`, binding `UPLOADS`)
- **Formatting / Security:** `marked` + `sanitize-html`, cookie-based claim-once username sessions

## Commands

```bash
npm run dev                  # Local Next.js dev server
npm run build                # Next.js production build (required before deploy)
npm run build:cf             # OpenNext Cloudflare Worker bundle (.open-next/)
npm run preview              # Local wrangler dev preview
npm run lint                 # ESLint
npm run db:migrate:local     # Apply D1 migrations locally
npm run db:migrations:pending # Check unapplied remote D1 migrations
npm run db:migrate:remote    # Apply D1 migrations to production (confirm first!)
./deploy.sh --preview        # Preview deploy from feature branch
./deploy.sh --production     # Production deploy from main (confirm first!)
```

## Enforced Workflow Rules

- **No direct commits to `main`.** Always work on a feature branch named `feat/<name>`, `fix/<name>`, `refactor/<name>`, or `chore/<name>`. `deploy.sh` enforces this.
- **Preview before production.** Verify `npm run build` and preview deploy (`./deploy.sh --preview`) on a feature branch before merging to `main` and running `./deploy.sh --production`.
- **D1 migrations are append-only and lexicographically ordered.** Never edit an already-applied migration. Check the highest number in `migrations/` (currently `0085_messaging_and_notification_overhaul.sql`) before creating a new one, test with `npm run db:migrate:local`, and verify pending remote migrations before deploying.
- **Do not delete local-only historical archives.** `05-Logs/`, `docs/01-Implementation/`, `docs/06-Verification/`, `docs/07-Planning/`, `docs/08-Reference/`, and superseded dated notes are intentionally kept on disk and gitignored. Don't run `git clean -fdx` casually.
- **Run `npm run docs:check-links`** after editing tracked markdown docs.
- **Keep cross-site parity.** When changing CORS, session cookies, `/api/account/portal-state`, `moodThemes.js`, `AvatarCustomizer.js`, `PortalBackdrop.js`, or `ForumBorderFxHost.js`, check the sibling `../errl-portal/` repo.

## High-Blast-Radius Files

- `src/middleware.js`, `src/lib/session.js`, `src/lib/auth.js`, `src/lib/cors.js` — auth, cookies, and cross-origin access from `errl.wtf`.
- `src/lib/db.js` and `migrations/*.sql` — D1 schema and query layer.
- `wrangler.toml` and `open-next.config.ts` — Worker bindings (`DB`, `UPLOADS`, `ASSETS`) and custom domain routing.
- `src/app/globals.css`, `src/components/UiPrefsProvider.js`, `src/components/ForumBorderFxHost.js`, `src/components/CompactFxControls.js` — global theme, FX, and Safari-safe rendering rules.
