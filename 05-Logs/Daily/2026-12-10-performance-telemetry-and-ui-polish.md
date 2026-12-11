# 2026-12-10 — Performance Audit, Unified Visitor Telemetry & UI Polish

## Summary
Audited and resolved major D1/Worker latency bottlenecks across `forum.errl.wtf`, implemented lightweight unified visitor & interaction tracking across both the Errl Portal (`errl.wtf`) and Forum (`forum.errl.wtf`), and fixed hover outline consistency, the Library dropdown layout, mobile Feed sort sizing, and the `/feed` freeze issue.

---

## 1. Performance & Database Optimizations

### Root Causes Identified
* **No Cloudflare Smart Placement** in `wrangler.toml`, causing every sequential D1 query to pay full WAN round-trip latency.
* **No `db.batch()` usage anywhere** in `src/`.
* **HomePage (`src/app/page.js`)** ran 50+ queries across two sequential `Promise.all` waves, with 20 queries duplicating the exact same tables (`LIMIT 1` followed by `LIMIT 3`).
* **User Stats (`src/lib/stats.js`)** ran ~30 sequential `await db.prepare(...)` queries on every profile/account load.
* **Lobby (`src/app/lobby/page.js`)** ran `PRAGMA table_info('forum_threads')` on every request, queried announcements/stickies/threads sequentially, duplicated `getSessionUser()`, and had a bind-parameter bug in `latestReplies`.
* **Auth & Layout (`src/lib/auth.js`, `src/lib/admin.js`, `src/app/layout.js`)** queried `users` 2–3 times per navigation (not memoized with React `cache()`), queried `extrepa` color preference on every page load, and wrote `last_seen` on every navigation.
* **Client Polling & Write Contention:** `HeaderSetupBanner` polled `/api/auth/me` every 30s despite `RootLayout` already fetching the user; `ClickTracker` fired a D1 write on every click; `ActiveTimeTracker` and `SiteHeader` polled even in hidden tabs.
* **Admin (`src/app/admin/page.js`)** loaded all rows from `click_events` with no `LIMIT`.
* **Missing Indexes:** Comment/reply tables lacked `created_at DESC` indexes, and content/comment tables lacked `(author_user_id, created_at DESC)` indexes.

### Changes Made
* **`wrangler.toml`**: Enabled `[placement] mode = "smart"` for both production and preview.
* **`migrations/0081_performance_indexes_and_visitor_telemetry.sql`** (applied locally and remotely to `errl_forum_db`):
  * Added `created_at DESC` indexes on `forum_replies`, `event_comments`, `music_comments`, `project_replies`, `timeline_comments`, `dev_log_comments`, `post_comments`.
  * Added `(author_user_id, created_at DESC)` indexes on all 13 content/comment tables.
  * Extended `click_events` with `visitor_id`, `source`, `event_type` + indexes.
  * Added `visitor_sessions` summary table for cross-site visitor tracking.
* **`src/lib/auth.js` & `src/lib/admin.js`**: Wrapped `getSessionUser()` in React `cache()`, included `last_seen`, and delegated `getSessionUserWithRole()` to `getSessionUser()`.
* **`src/app/layout.js`**: Cached `extrepa` color preference (5m per isolate), throttled `updateUserLastSeen()` to once every 2 minutes, and passed `needsAccountSetup` directly to `SiteHeader`.
* **`src/components/HeaderSetupBanner.js`, `src/components/SiteHeader.js`, `src/components/ActiveTimeTracker.js`**: Removed `/api/auth/me` polling, paused background polling when `document.hidden`, and delayed the initial active-time ping by 15s.
* **`src/lib/stats.js`**: Collapsed ~30 sequential queries into a single `db.batch()` round-trip (with parallel fallback).
* **`src/app/page.js`**: Removed 451 lines of duplicate queries and batched both signed-in and guest queries into a single `db.batch()` round-trip.
* **`src/app/lobby/page.js`**: Removed `PRAGMA table_info`, fixed the `.bind(...threadIds)` bug, batched read states, and parallelized announcements/stickies/threads.
* **`src/app/api/notifications/route.js`**: Batched unread count + latest 10 items into `db.batch()` and changed `JOIN users` to `LEFT JOIN users` so anonymous `new_visitor` alerts render.
* **`src/app/admin/page.js` & `src/components/AdminConsole.js`**: Capped `loadRecentClickEvents(db, 300)`, added `loadRecentVisitors(db, 100)`, and added a **Recent Visitors (Portal & Forum)** panel plus `[portal]`/`[forum]` tags in `system.log`.

---

## 2. Unified Portal + Forum Visitor Tracking
* **`src/components/ClickTracker.js`**: Shares a persistent `errl_vid` cookie on `.errl.wtf`, tracks pageviews via debounced flush (2.5s or on `visibilitychange`/`pagehide`), with no capture-phase click listeners and no background `setInterval`.
* **`src/app/api/telemetry/click/route.js`**: Added CORS (`https://errl.wtf`), batch `db.batch()` inserts, `visitor_sessions` upserts, and one-time `new_visitor` admin notifications when a non-admin visitor reaches 2+ interactions.
* **`src/app/api/telemetry/portal-tracker.js/route.js`**: Static drop-in script endpoint for external portal pages.
* **`src/components/NotificationsMenu.js`**: Added `new_visitor` notification rendering linking directly to `/admin?tab=system%20log`.

---

## 3. UI Polish & Feed Stability
* **Same-Color Hover Outlines (`src/app/globals.css`)**: Normalized 17 mismatched pink-on-cyan hover rules to use thicker same-color outlines; kept `.header-library-portal-link` pink on hover.
* **Two-Column Library Menu (`src/components/SiteHeader.js`, `src/app/globals.css`)**: Split the Library dropdown into a responsive 2-column grid (`Forum` | `Errl Portal`) with contained scroll across desktop and mobile.
* **Compact Mobile Feed Sort (`src/app/globals.css`)**: Overrode inherited `nav a` sizing on `.feed-sort-tab` (`Recent` / `Hot` / `Top`) so pills stay compact on mobile.
* **Feed Freeze Fix (`src/app/feed/page.js`)**: Added `prefetch={false}` to the 20 dynamic feed `<Link>`s and 3 sort tabs to prevent bursts of concurrent RSC prefetches against D1.

---

## 4. Verification & Deployments
* **Commits on `main`:** `597dafd` (perf + telemetry) and `e68e032` (hover outlines, 2-col Library, mobile feed sort, feed freeze fix).
* **Remote D1 Migration:** `0081_performance_indexes_and_visitor_telemetry.sql` applied (`29 commands in 15.40ms`).
* **Cloudflare Worker (`forum.errl.wtf`):** Deployed `a4fa5c5e-566b-4fe3-a506-f7a36fdf64c0`.
* **Live Checks:**
  * `GET https://forum.errl.wtf/` → `200` (`0.60s`)
  * `GET https://forum.errl.wtf/api/status` → `200` (`0.12s`)
  * `GET https://forum.errl.wtf/api/telemetry/portal-tracker.js` → `200` (`0.09s`)
  * `OPTIONS https://forum.errl.wtf/api/telemetry/click` (`Origin: https://errl.wtf`) → `204`, `cf-placement: local-PDX`, `access-control-allow-origin: https://errl.wtf`, `access-control-allow-credentials: true`.
