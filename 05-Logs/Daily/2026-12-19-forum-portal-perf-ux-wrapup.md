# 2026-12-19 — Errl Forum & Portal Performance, Home Redesign, Rising Bubbles & Element Vault Wrap-Up

## Summary
Completed a full performance, visual cohesion, UX, and Element Vault overhaul across **Errl Forum** (`forum.errl.wtf` / `errl-portal-forum-docs`) and **Errl Portal** (`errl.wtf` / `errl-portal`), verified with lint/typecheck/production builds, committed to `main`, and deployed live to Cloudflare Workers & Cloudflare Pages.

---

## Completed Checklist (All Conversation Goals)

### 1. Forum Performance, Hover Lag & Cloudflare Worker Limits
- **Eliminated non-composited infinite repaints (`src/app/globals.css`)**:
  - Removed infinite `neonChase` (`background-position` + `mask-composite`) on headers, cards, pills, footers, modals, and hidden tooltips.
  - Stripped heavy `backdrop-filter: blur(...)` from sticky `.site-header` and fixed `ScrollToTopButton`.
  - Removed `filter: blur()` keyframes from `.forum-title`, removed 18 animated `filter: drop-shadow(...)` layers from `ScrollToTopButton`, and removed continuous per-letter `text-shadow` animations in the footer.
  - Replaced `transition: all` with explicit, snappy compositor-friendly transitions and added `content-visibility: auto` + `contain-intrinsic-size` on below-the-fold list rows.
  - Added `prefetch={false}` to dynamic links in `SiteHeader` and `HomeSectionCard`.
- **Fixed Cloudflare Worker Limits (`src/app/page.js`, `ActiveTimeTracker.js`, `HeaderAccountButton.js`, `SiteHeader.js`, `PortalBackdrop.js`)**:
  - Replaced the 29-query `getStatsForUser()` call on Home with a **single SQL query** for the hero stats (cutting Home D1 queries from ~61 down to ~33).
  - Removed the 30s `setInterval` in `HeaderAccountButton.js`, slowed `ActiveTimeTracker` (`60s → 3 min`, removed 15s startup ping) and `SiteHeader` notifications (`45s → 3 min`), and cached `/api/account/portal-state` in `sessionStorage`.
- **Fixed Avatar Customizer GPU Freezes (`src/components/AvatarCustomizer.js`)**:
  - Capped the customizer canvas to `maxWidth: 420px` / `maxHeight: 404px` (centered) instead of full desktop width (~80% fewer GPU pixels to filter).
  - Removed infinite SMIL `<animate>` on `feTurbulence` (`glitter-fx`, `static-fx`), mounted `glitter-fx` only when used, clamped `feGaussianBlur stdDeviation <= 16`, tightened filter bounds, and guarded `onMouseMove` hint updates.

### 2. Redesigned Forum Home, Deduplicated New Post & Collapsible Feed Sort
- **New Home Welcome Hero (`src/components/HomeWelcomeHero.js`, `src/app/page.js`)**:
  - Shows **"Welcome back, @username"** (in username color), role badge, mood/headline, user avatar, mini profile stats (`posts`, `replies`, `views`, `active time`), quick links (`Profile`, `Avatar`, `Feed`), and a **collapsible Latest Post preview** (defaults to expanded, persisted in `localStorage`).
- **Global & Deduplicated `+ New Post` (`src/components/GlobalNewPostButton.js`, `SiteHeader.js`)**:
  - Added a section-picker Quick Post modal triggered from the top header on Home, Feed, Search, Profile, Account, Messages, and detail pages — automatically hidden on section index pages that already have their own contextual `New Post` button so **only one `New Post` button is ever visible on screen**.
- **Collapsible Feed Sort Menu (`src/components/FeedSortMenu.js`, `src/app/feed/page.js`)**:
  - Replaced the 3 always-visible Feed sort tabs with a compact `28px` `Sort: Recent ▾` button whose dropdown is **portaled to `document.body` (`z-index: 6000`)** so it always floats cleanly above all cards below it.
- **Uniform Buttons, Zero Idle Glows & Tighter Spacing (`src/app/globals.css`)**:
  - Normalized global `button, .button` from `min-height: 44px; padding: 10px 18px` down to uniform `min-height: 34px; padding: 6px 14px; font-size: 13px; box-shadow: none`.
  - Removed permanent idle neon `::after` glow halos and idle button `box-shadow`s when not hovering/focused/active, and tightened `.site`, `main`, `.stack`, `.card`, and mobile spacing.

### 3. Portal ↔ Forum Visual Integration & Synced Rising Bubbles
- **True Main Portal Backdrop & Sides (`src/app/globals.css`, `src/components/PortalBackdrop.js`)**:
  - Removed the Forum's RGB shimmer and diagonal cyan stripes, replacing them with the Main Portal's deep `#04060f` cosmic canvas, subtle purple oil nebula, fine starfield, and deep inset edge/side vignette.
- **Synced Portal Phone FX & Interactive Fresnel Rising Bubbles (`errl-portal/src/apps/landing/scripts/portal-app.js`, `hue-controller.ts`, `PortalBackdrop.js`)**:
  - Mirrors active Phone background & Rising Bubbles settings (`interactionMode`, `speed`, `density`, `alpha`, `wobble`, `attract`, `ripples`, `rbHue`, background hue/saturation/brightness, vignette, stars) into the shared `.errl.wtf` `errl_fx_v1` cookie (with `/api/account/portal-state` fallback).
  - Renders a lightweight 2D Canvas Fresnel soap-bubble layer (hollow dark-indigo core, slow-drifting rainbow Fresnel rim, crisp upper-right white specular glint, `14–36px` + `10%` jumbo `1.6×` bubbles) supporting **Ambient**, **Drag & Fling (`classic`)**, and **Pop** modes without blocking Forum UI clicks.

### 4. Authentic Errl Face SVGs & Arrowless Portal Orb
- **Restored exact canonical Errl Face SVG paths** (`face`, `eyeL`, `eyeR`, `mouth` from `cbab3a6`) across Forum (`ErrlFaceSvg.js`, `ForumLogo.js`, `ScrollToTopButton.js`) and Portal (`index.html`, `portal-header-scroll.mjs`, Element Vault previews).
- **Arrowless Forum Return-to-Top Orb ported to Portal**:
  - Restyled the Portal Home minimized **Customize** orb (`index.html`, `styles.css`) to match the Forum's dark-glass circle + rainbow neon ring + canonical Errl face **without the 5 arrows**.
  - Mounted the same arrowless Errl orb as a **Return-to-Top** button across scrollable Portal subpages (`portal-header-scroll.mjs`, `errlStaticPage.css`).

### 5. Studio Element Vault Pruning & Admin / Drip Nomad Gating
- Added 8 reusable Forum UI elements under `src/apps/static/pages/assets/forum-elements/` and wired `vite.config.ts` to bundle them into `dist/assets/forum-elements/`.
- Archived all 24 generic CSS UI primitives (`ui-elements/example-01..24`) to `archive/assets-ui-elements/` and pruned redundant Remix/Minimal duplicates — leaving a curated **16-element Errl Vault**.
- Gated `/assets/` to **Admin & Drip Nomad accounts** via live `getSession({ forceRefresh: true })` + `errl:session-changed` reactivity (removed the Cloudflare Pages Function that triggered same-zone Error 1042) and hid the `Element Vault ↗` link in the Forum Library menu for non-Admin/non-Nomad users.

### 6. Cross-Site Ecosystem Uniformity, Glow Cleanup, Crisp Errl SVGs & Portal Subpage Backdrop
- **Shared Portal Subpage Phone FX & Rising Bubbles Backdrop (`errl-portal/src/shared/scripts/portal-subpage-backdrop.mjs`, `portal-nav-visibility.mjs`, `errlStaticPage.css`, `errlDesignSystem.css`)**:
  - Removed the diagonal stripes and loud per-section RGB washes across Portal subpages, unifying them onto the Main Portal's `#04060f` deep cosmic canvas + purple oil nebula + fine starfield + inset vignette.
  - Auto-mounted the synced Phone FX + Fresnel soap-bubble Rising Bubbles layer on all Portal subpages (`/about/`, `/gallery/`, `/studio/`, `/assets/`, `/design/`, `/forum/`, `/errl-designer/`), skipping Portal Home (`#errlPanel`) and preview iframes.
  - Added passive, non-interruptive pointer guards (ignoring `.box`, cards, canvases, SVGs, inputs, buttons, headers, drawers, and dialogs) so creative tools and menus work uninterrupted while open margin space remains interactive.
- **Crisp Errl Face SVG Stroke Refinement (Both Repos)**:
  - Standardized non-scaling stroke widths to **`1.25`** (`24–32px`: `ForumLogo.js` down from `4`, `ScrollToTopButton.js`, Portal Customize orb `index.html`, subpage Return-to-Top orb `portal-header-scroll.mjs`, Element Vault previews) and **`1.35`–`1.4`** (`ErrlFaceSvg.js` default, `HomeWelcomeHero.js`).
  - Removed the blurring `drop-shadow(0 0 6px ...)` on `.errl-home-face` in `errlPortalHeader.css`.
- **Cross-Site Glow Cleanup (`globals.css`, `errlPortalHeader.css`, `errlStaticPage.css`)**:
  - Removed permanent idle neon halos on Portal `.errl-browse-trigger`, `.errl-account-trigger`, and `.errl-static-card`, and stripped muddy `14–24px` hover/collapsible blur clouds and double-ring shadows across Forum buttons, header icons, nav/sidebar links, action menus, list rows, and footer links.
- **Return-to-Top Orb CSS & Unified Errl Designer Deployment**:
  - Moved `.errl-portal-scroll-top` styles from `errlStaticPage.css` into `errlPortalHeader.css` (loaded on every subpage, fixing unstyled buttons on `/about/`, `/studio/`, and `/errl-designer/`) and added an iframe guard in `portal-header-scroll.mjs`.
  - Committed and deployed the unified `errl-designer/` consolidation + redirects + `archive/cleanup-20261219/` to `main` so Cloudflare Pages GitHub Auto-Deploy and local `portal:deploy` stay 100% in sync.

### 7. Missing Post Detail Photos & Contextual Top-Header Controls
- **Restored missing post photos on 6 detail pages**:
  - Added `<Image src={/api/media/${post.image_key}} ... className="post-image" />` to `nostalgia/[id]`, `lore/[id]`, `memories/[id]`, `lore-memories/[id]`, `nomads/[id]`, and `rant/[id]` (which previously fetched `posts.image_key` and showed previews on category pages without rendering the photo on the post itself).
  - Also wired up the missing `PostEditForm` edit modal on `rant/[id]` so rant posts and their attached images can be edited.
- **Contextual Top-Header Action Slot (`HeaderActionSlot.js`, `SiteHeader.js`, `NewPostModalButton.js`, `PageTopRow.js`, `feed/page.js`, `globals.css`)**:
  - Added a `#site-header-page-actions` portal slot in `SiteHeader` and removed the hardcoded `SECTION_INDEX_PATHS` exclusion.
  - **Category pages**: Each category's `NewPostModalButton` now mounts into the top header slot (replacing the generic `+ New Post` button without duplicating it) while preserving each section's exact composer.
  - **Post detail pages**: `PageTopRow` portals `Edit Post` (`PostActionMenu`) into the top header slot whenever the user can edit/moderate, giving the breadcrumb bar full width while keeping `+ New Post` for regular viewers.
  - **Feed page**: Portaled `FeedSortMenu` into the top header slot alongside `+ New Post`, keeping the Feed intro card compact.

---

## Commits & Live Deployments

### Errl Forum (`errl-portal-forum-docs` → `https://forum.errl.wtf`)
- `efb1837` — `feat: fix forum perf & hover lag, add welcome home hero, global new post, and portal FX backdrop`
- `bc12c31` — `fix: restore authentic Errl face SVGs, dedupe New Post buttons, add collapsible Feed sort menu, tighten spacing, and gate Vault link`
- `b724af9` — `perf: cap AvatarCustomizer canvas & SVG filters, remove idle neon glows, tighten spacing, and add CSS rising bubbles`
- `ae190e2` — `feat: uniform button sizes, portaled compact Sort menu, Main Portal backdrop, and interactive synced Rising Bubbles`
- `b1a625a` — `perf: cut Home stats from 29 queries to 1, slash Worker polling, and match Main Portal Fresnel Rising Bubbles`
- `1d3b939` — `docs: add 2026-12-19 Forum & Portal performance and UX wrap-up log`
- `1c93610` — `chore: refine Errl Face SVG strokes and clean muddy hover glows`
- **Live Worker Version**: `6946444c-ffd9-41b1-8dfd-46488d052247` (21 ms startup)

### Errl Portal (`errl-portal` → `https://errl.wtf/`)
- `da8ee6d` — `feat: sync phone FX to forum, port arrowless Errl orb to customize & subpages, and add forum elements to vault`
- `d1ec785` — `feat: restore authentic Errl face SVGs, archive generic UI primitives, and gate Element Vault to Admin/Nomad`
- `9f48194` — `fix: recognize Admin/Nomad session on Element Vault by removing Cloudflare same-zone 1042 Pages Function`
- `7c748bc` — `feat: sync Rising Bubbles mode and physics settings to Forum via errl_fx_v1 cookie`
- `9a21abd` — `feat: unify Portal subpage Phone FX backdrop, clean glows, and crisp Errl SVGs`
- `bab9d51` — `fix: move Return-to-Top orb CSS to shared header and commit unified Errl Designer`
- **Live Pages Deployment**: `https://15b00ac6.errl-portal.pages.dev` (plus matching GitHub Auto-Deploy on `main`)

---

## Optional Future Follow-Ups
- **True edge-level Vault file blocking**: If you ever want direct URLs under `/assets/` blocked at the Cloudflare edge (not just the Vault UI), add a Cloudflare **Service Binding** from `errl-portal` Pages to the `errl-portal-forum` Worker so the Pages Function can call `/api/auth/me` without hitting Cloudflare's same-zone Error 1042.
- **Uncommitted working-tree items noticed from parallel work**: `src/lib/markdown.js` + `05-Logs/Development/2026-12-10-development-post-14.md` in Forum remain untouched.
