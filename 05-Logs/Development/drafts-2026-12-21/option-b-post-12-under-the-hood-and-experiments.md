# Errl Portal & Forum — Development Update #12: Under the Hood, Performance Overhaul & Experiments We Rolled Back

Hey everyone! Update #11 covered the user-facing highlights across `errl.wtf` and `forum.errl.wtf`. This post is the **advanced / behind-the-scenes companion** covering what changed under the hood since Update #10—performance engineering, database & auth architecture, admin recovery tooling, and an honest look at **experiments we built, tested, and decided to roll back or archive**.

---

## 1. Experiments We Tried & Pivoted Away From

Building Errl in the open means trying weird, ambitious ideas—and being willing to pull them back when they hurt speed or usability:

### Metaball / 3D Goo Nav & Metaball Lab (Shipped June → Reverted & Archived December)
- **What we tried:** A Three.js / WebGL iridescent metaball navigation system on the homepage where orbiting bubbles visually merged like liquid goo, paired with a standalone `/fx/metaball-lab/` sandbox.
- **Why we rolled it back:** It pulled in ~1.1 MB of heavy 3D runtime on first load, made mobile label legibility and hit-testing fragile, and taxed older phones/GPUs just to render the home nav.
- **Where it landed:** We reverted `/` back to the crisp, instant **classic DOM orbiting bubble nav** (upgraded with elastic pairwise separation and 4-axis Phone-panel avoidance), archived all Metaball code, and added clean 301 redirects from `/fx/metaball-lab/*` to `/studio/`.

> **[Optional Attach: `screenshots/09-portal-phone-mobile.png`]** — *Classic DOM orbiting nav + compact Errl Phone on mobile after reverting Metaball nav (pairs great with a May 2026 throwback shot from `archive/cleanup-20261205/drive-screenshots-20260506/` if you want a before/after!).*

### Cinematic Arrival (`ENTER`) Gate → Optional Preview
- **What we tried:** A full-screen cinematic Arrival overlay gating the homepage before revealing Errl.
- **Why we changed it:** Repeat visitors just want to land straight on Errl without clicking through a gate.
- **Where it landed:** Immediate landing by default; the Arrival intro is preserved as an optional preview (`/?intro=1` or via Phone → `Scene`).

### Psychedelic Math Lab & Shape Madness → Archived from Public Nav
- **What we tried:** Exposing 100+ math toys and CSS experiment pages directly inside `/studio/`.
- **Why we changed it:** Mixing unfinished sandboxes with polished tools diluted Studio and created maintenance drag.
- **Where it landed:** Reusable UI primitives and loaders were moved into the role-gated **Element Vault (`/assets/`)**, both labs were archived with 301 redirects to `/studio/`, and Studio Hub now focuses on finished tools and playable toys.

### PixiJS WebGL Layers → Strictly Opt-In
- **What we changed:** Self-hosted PixiJS (`/vendor/pixi.min.js`), fixed v7 Retina filter/viewport alignment bugs, and made every WebGL sub-layer strictly opt-in (dormant on initial load) under the calmer **Atmospheric** default.

### Errl Boombox → Kept as Early Opt-In Experiment
- Still tucked under **Account Settings → Additional Features** on the Forum. Early prototype for a draggable YouTube/SoundCloud/Spotify player—kept opt-in until we decide whether to invest in making it rock-solid.

---

## 2. Forum Performance & Database Architecture Overhaul

We audited every major Forum route for Cloudflare Worker + D1 latency and cleared out the biggest bottlenecks:

- **Cloudflare Smart Placement enabled:** Moves Worker execution closer to the D1 database to cut round-trip latency on every request.
- **Batched D1 queries (`db.batch()`):**
  - **Home page:** Removed ~450 lines of duplicate queries and collapsed Home stats from ~29 queries down to **1 batch**.
  - **Profiles & Account stats:** Collapsed ~30 sequential `SELECT` queries into **1 batch**.
  - **Lobby & Notifications:** Removed per-request `PRAGMA table_info`, parallelized announcements/stickies/threads, and batched unread counts + latest items.
- **Database indexing:** Added missing `created_at DESC` and `(author_user_id, created_at DESC)` composite indexes across content and comment/reply tables.
- **Reduced Worker & client churn:**
  - Memoized per-request `getSessionUser()`, cached theme lookups per isolate, and throttled `last_seen` DB writes to once every 2 minutes.
  - Paused background polling when tabs are hidden, removed redundant `/api/auth/me` polling, and capped `AvatarCustomizer` canvas/SVG filter overhead.
- **Feed freeze & visual tearing fixes:** Disabled aggressive RSC prefetching (`prefetch={false}`) on dynamic Feed links, halved per-type Feed fetches (`20 → 10`), removed heavy `backdrop-filter: blur(12px)` from `.card` (which caused mobile/Safari tile tearing), and replaced 20 simultaneous animated borders with calm staggered neon borders (`contain: layout style`).

---

## 3. Cross-Subdomain Auth, Sync Bridge & Security

- **Shared `.errl.wtf` session & resilience:** Resolved stale duplicate session cookie collisions, added `localStorage` soft-hydration + automatic transient retry on `/api/auth/me`, and wired `storage` / `pageshow` / `visibilitychange` listeners so subpages and tabs stay in sync without flashing "Sign in".
- **Centralized CORS + CSRF origin guards:** Enforced across `https://errl.wtf`, `https://www.errl.wtf`, and `https://forum.errl.wtf` for auth, profile, avatar, media, notifications, `/api/public/pulse`, `/api/account/portal-state`, and `/api/telemetry/click`.
- **OAuth & Password Reset:** Added Google OAuth 2.0 + PKCE with username-claim flow and Account Connect/Disconnect, plus single-use 30-minute email password reset tokens.
- **Cloudflare Pages Security Headers:** Added `public/_headers` (CSP, HSTS, Permissions-Policy) and `/.well-known/security.txt` on `errl.wtf`, and modernized GitHub Actions deploys to `cloudflare/wrangler-action@v3`.

---

## 4. Stats Integrity, Scroll Ownership & Compatibility Hardening

- **Active Time accuracy:** Rebuilt session tracking with load/tab-return anchoring, a 5-minute idle cutoff on real user interaction, stale-gap rejection (>6 min), and per-ping caps—plus a database reset of previously inflated records.
- **Self-View fail-closed guards:** Fixed own-profile view checks and hardened all 7 content view endpoints (`/api/{devlog,events,forum,music,posts,projects,timeline}/[id]/view`) so authors never inflate their own views.
- **Scroll ownership & viewport containment:** Consolidated main layout overflow to `overflow: visible` (reserving nested scroll for modals, popovers, and the new compact category previews), clamped Notifications/Library popovers across zoom levels, and contained wide markdown/code/tables in Development posts on narrow viewports.
- **Older Safari / iOS fallbacks:** Added `mediaQueryListener.js` and `dvh`-to-pixel modal fallbacks on Forum, plus ES5/Safari 12 compatibility passes and reduced-motion centering fixes on Portal.
- **Admin recovery & telemetry:** Added `POST /api/admin/users/[id]/restore`, soft-deleted post/user recovery lists, `user_restored` admin notifications, safer 409 JSON error handling on delete routes, and lightweight batched cross-site visitor telemetry (`[portal]` / `[forum]` tags in the Admin System Log).

---

## 5. D1 Migrations Shipped Since Update #10

- `0067`–`0069`: Per-section new thread notifications, Nomad activity alerts, and admin event notification preferences.
- `0070`, `0073`, `0074`: `reply_to_id` threading for Events, Timeline/Announcements, and Music comments.
- `0071`: `notifications.target_sub_id` for precise notification cleanup on delete/unlike/un-RSVP.
- `0075`–`0077`: Direct messaging tables (`dm_conversations`, `dm_participants`, `dm_messages`) and DM/conversation notification preferences.
- `0078`–`0079`: `user_activity_log` and user-name migration order fixes.
- `0080`: `user_portal_state` for Errl Phone & Rising Bubbles cloud backup/restore.
- `0081`: Performance indexes across content/reply tables + batched cross-site visitor telemetry (`visitor_sessions` and extended `click_events`).

---

That brings the entire technical history up to date as of December 2026! Next up: our **Road to Public Release** post covering what's left to clean up and what we're planning next.
