# 2026-12-20 — Category Post Mini-Previews, Stats & Active Time Fixes, and Welcome Hero Polish

## Goals
1. **Constrain category post mini-previews across the whole forum** so long posts (e.g., `Development` updates, `Art & Nostalgia` images) render in a compact, self-scrollable preview window instead of forcing endless scrolling on category pages, while still letting users click into any post to read it in full.
2. **Prevent users from inflating their own stats** (profile views and post/thread/event/music/project/devlog/timeline views) when viewing their own pages.
3. **Fix wildly inflated active time calculations** (e.g., `7714h 37m active`) so offline/sleeping/backgrounded gaps are never added to `time_spent_minutes`.
4. **Refresh the signed-in Home Welcome card**: remove the duplicate `Feed` button (already in the top nav), clarify stats display, and add an inviting prompt to start a post.

---

## Changes Made

### 1. Compact, Scrollable Category Mini-Previews
- **`src/app/globals.css`**:
  - Removed `.post-body-scrollable` from the global `overflow: visible !important; max-height: none !important` override and moved it into the explicit scrollable-areas list.
  - Set `.list .list-item .post-body-scrollable` (covering `Development`, `Art & Nostalgia`, `Announcements`, `Events`, `Lore & Memories`, `Music`, `Projects`, `Bugs & Rants`, `Nomads`, etc.) to `max-height: clamp(180px, 34vh, 280px)` on desktop and `clamp(150px, 30vh, 220px)` on mobile (`<= 640px`), with `overflow-y: auto`, `overscroll-behavior: contain`, subtle recessed window framing, styled thin scrollbars (`scrollbar-width: thin` + `scrollbar-color` + `@supports not (scrollbar-color: auto)` WebKit fallback), and scroll-driven vertical edge fade hints (`@property --preview-fade-start` / `--preview-fade-end`).
  - Capped `.list .list-item .post-image` to `max-height: clamp(190px, 32vh, 270px)` on desktop (`clamp(160px, 28vh, 220px)` on mobile) so image-heavy previews stay proportional.
- **`src/app/devlog/DevLogClient.js`, `src/app/lore/LoreClient.js`, `src/app/memories/MemoriesClient.js`**:
  - Switched list-page view tracking from a `window` scroll listener (which would fire prematurely on compact previews) to an inner `.post-body-scrollable` scroll listener that only counts a preview read if the container overflows and the user scrolls to the bottom inside it.

### 2. Active Time & Self-View Stat Fixes
- **`src/app/api/account/active-time/route.js`**:
  - Added `{ initial: true }` session-anchor support, a 6-minute stale-gap cutoff (`STALE_GAP_MS`), and a 3-minute per-ping cap (`MAX_MINUTES_PER_PING = 3`) so returning after hours/days offline resets `time_tracking_last_seen` without adding offline time.
- **`src/components/ActiveTimeTracker.js`**:
  - Sends an `{ initial: true }` anchor on mount and when a hidden tab becomes visible again.
  - Tracks user interaction (`pointerdown`, `keydown`, `scroll`, `touchstart`) with a 5-minute idle cutoff (`IDLE_CUTOFF_MS`), and flushes cleanly once on tab hide / `pagehide` without double-counting backgrounded tabs.
- **`src/app/profile/[username]/page.js`**:
  - Normalized own-profile check with `String(currentUser.id) === String(profileUser.id)` and wrapped `profile_views` increment in `if (!isOwnProfile)` so viewing your own profile no longer increments your own view count.
- **All 7 content view endpoints** (`src/app/api/{devlog,events,forum,music,posts,projects,timeline}/[id]/view/route.js`):
  - Hardened signed-in author check to fail closed (`skipped: true`) on DB errors instead of falling through to increment, and updated SQL to `COALESCE(views, 0) + 1`.

### 3. Home Welcome Hero Refresh
- **`src/components/HomeWelcomeHero.js` & `src/app/globals.css`**:
  - Removed the duplicate `Feed` button from the welcome hero quick links (replaced with `Mood` alongside `Profile` and `Avatar`).
  - Added an inviting **"Jump in"** prompt strip with a **`+ Start a Post`** CTA backed by `GlobalNewPostButton` (portaled modal via `CreatePostModal`).
  - Upgraded the cramped inline stat pills to a 4-tile stats grid (`Posts`, `Replies`, `Profile views`, `Active time`) with tabular numbers and responsive 2×2 mobile layout.

---

## Verification & Deploy Prep
- `npm run build` (Next.js 15.5.9 production build + ESLint + TypeScript/type validity + 55 routes): **PASSED**.
- Verified `CreatePostModal` uses `createPortal(..., document.body)` at `z-index: 12000` (no stacking issues inside `.home-welcome-hero`).
- Verified `ActiveTimeTracker` is mounted once in `src/app/layout.js` (persists across client-side navigations).
- **Optional D1 cleanup**: Existing inflated `time_spent_minutes` values already saved in remote D1 will remain until reset (e.g., via `wrangler d1 execute errl_forum_db --remote --command "UPDATE users SET time_spent_minutes = 0 WHERE time_spent_minutes > 10000;"`).
- **Deploy workflow (`deploy.sh`)**:
  - Current branch: `main` (clean except our 15 modified files + this log + pre-existing untracked `05-Logs/Development/2026-12-10-development-post-14.md`).
  - Production deploy command: `./deploy.sh --production "feat(forum): scrollable category previews, accurate active time & self-view fixes, refreshed welcome hero"` (or stage selectively, commit, push, `npm run build:cf`, and `npm run deploy`).

---

## Follow-Up Pass (Phase 1 — Forum Viewport Containment & Errl Portal Studio / Phone Polish)

### 1. Errl Forum (`errl-portal-forum-docs`)
- **`src/app/globals.css`**:
  - Added `.stack > *, .list > * { min-width: 0; max-width: 100%; box-sizing: border-box; }` so grid wrappers (including `<div ref={latestPostRef}>` in `Development`, `Lore`, and `Memories`) never expand past the viewport width.
  - Hardened `.post-body` (`pre`, `table`, `img`, `video`, `iframe`, and mobile list indentation) so long code lines and markdown blocks stay cleanly inside the viewport on mobile and desktop (signed-in and signed-out).

### 2. Errl Portal (`errl-portal`)
- **Removed decorative pills on Studio Hub & tools**:
  - Removed the `ERRL STUDIO` top pill and Bubble Blitz card tag chips in `src/apps/static/content/studio-projects-content.mjs`.
  - Removed `ERRL STUDIO TOY` and `FORMER FORUM EASTER EGG` pills from `src/apps/static/pages/studio/bubble-blitz/index.html`.
- **Updated Bubble Blitz preview artwork**:
  - Replaced `src/shared/assets/studio/bubble-blitz-preview.svg` with a clean, arrowless Errl orb surrounded by iridescent neon bubbles (removed top HUD/Easter-egg pills and slingshot trajectory arrows).
- **Subtle "Back to Studio" navigation on all Studio tools**:
  - Added a subtle floating top-right `◀ Studio` link to **LimeWire Simulator** (`src/apps/static/pages/studio/limewire-simulator/index.html`).
  - Added `◀ Back to Studio` to **Errl Designer** (`src/apps/static/pages/errl-designer/index.html`) next to `⛶ Fullscreen`.
  - Aligned `◀ Back to Studio` cleanly in **Element Vault** (`src/apps/static/pages/assets/index.html`) and hid the top role pill row.
- **Portal Phone top Errl SVG & Google OAuth sign-in rework**:
  - Added `getForumGoogleAuthUrl()` and `mode=forgot` support to `src/shared/scripts/errl-session.mjs`.
  - Replaced the small guest dot in `src/apps/landing/scripts/phone-account-bridge.mjs` with a crisp Errl face SVG, widened `.phone-profile__bar` horizontal padding in `src/apps/landing/styles/styles.css` to clear `#phone-expand-button`, and added **Continue with Google**, **Create account ↗**, and **Forgot?** to the Phone sign-in tray.

### Phase 2 — Completed (Studio Cleanup, Live Bubble Blitz Screenshot & Portal Phone Home Tab)
- **Removed duplicate headings & pills**:
  - Removed the redundant `Interactive Tools & Toys` section title under `Studio` / `Interactive tools and retro toys.` in `src/apps/static/content/studio-projects-content.mjs` and `src/shared/scripts/static-content-renderers.mjs`, and tightened `.studio-container` vertical spacing in `src/apps/static/pages/studio/index.html`.
  - Removed the `Live Community` pill on `src/apps/static/pages/forum/index.html`.
- **Live Bubble Blitz preview screenshot**:
  - Captured a real live screenshot of `#bb-stage` running via Playwright (`src/shared/assets/studio/bubble-blitz-preview.jpg`) and wired it into `studio-projects-content.mjs`.
- **Portal Phone Phase 2 UX Rework (`src/index.html`, `src/apps/landing/scripts/portal-app.js`, `src/apps/landing/styles/styles.css`, `tests/site-health.spec.ts`)**:
  - Added a welcoming, text-first **`Home`** tab as the default active tab inside `#errlPanel` with quick action buttons (`Zen Mode`, `Bubble Burst`, `Reset Vibe`), guided plain-English jump cards (`Errl & Goo`, `Rising Bubbles`, `Scene & Presets`, `Background & Colors`, `Comfort & Theme`), and direct links to Errl Designer & Studio Hub.
  - Replaced the 10-tab wall with progressive disclosure: a clean 5-item primary row (`Home`, `Errl`, `Bubbles`, `Scene`, `More ▾`) and an expandable `More` drawer for deeper tabs (`HUD`, `BG`, `Hue`, `Nav`, `GL`, `Pin`, `Dev`) that auto-opens whenever a user jumps into a deeper tab.
  - Verified with `tsc --noEmit`, `vite build`, and 20/20 targeted Playwright Phone/Studio/mobile-overflow tests passing.


