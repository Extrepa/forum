# Forum Notes — 2026-12-24 (Unified Quick Browse Header & Avatar Chase Trail)

Unified the desktop Forum header navigation by retiring the overlapping **Library** dropdown and upgrading the three-dot (`⋮`) button into a **Quick Browse** mini ecosystem browser (with inline instant search, full Forum Rooms list, Errl Portal links, Account/Guest controls, Admin/Vault shortcuts, and a **Full Browse ↗** trigger into the existing slide-out drawer). Also refined the **Header Bubble Snake** chasing avatar trail so dots sit tighter together and visually emit from behind the moving head(s) instead of appearing pre-placed behind the start position.

---

## 1. Desktop Header Unification (`src/components/SiteHeader.js`)

- **Simplified center nav:** Removed the **Library / Explore** dropdown and its hover/pin state, refs, timers, arrow-key handler, and now-unused `subscribeMediaQuery` import. Center nav is now **`Home` | `Feed`** (`Home` only for guests).
- **Quick Browse mini browser (`#header-mini-browser` inside `.header-kebab`):**
  - Rendered on desktop for both signed-in and guest users (still hidden below `860px`, where `.header-mobile-menu-btn` opens `#forum-mobile-nav-drawer` directly).
  - Uses proper disclosure semantics (`aria-expanded` / `aria-controls`, Tab-navigable links, no `role="menu"` / `aria-haspopup="menu"`) and restores focus to `kebabTriggerRef` on `Escape`.
  - Centralized closing/resetting in `closeMiniBrowser()` (called on pathname change, outside click, `Escape`, sign-out, auth prompt, opening Full Browse, and clicking links/results).
  - **Header bar:** `Errl Ecosystem` kicker, `Quick Browse` title, signed-in **inline instant-search toggle (🔍)** wired to `/api/search` (with live matches and `View all N results →`), and **Full Browse ↗** button launching `#forum-mobile-nav-drawer`.
  - **Identity strip:** Avatar + username + `Sign out` + `Profile` / `Edit Profile` / `Avatar` / `Account` chips (signed in), or welcome banner + `Sign in` / `Create account` buttons (guest).
  - **Two-column browser body:**
    - **Left (`Forum Rooms` / `Public Rooms`):** Full sortable `activeLibraryLinks` list with active-path highlight and guest `Sign in for Feed & Lobby →` button.
    - **Right (`Errl Portal` + `Shortcuts`):** `Portal Home ↗`, `Gallery ↗`, `Studio & Tools ↗`, `Errl Designer ↗`, `About & Lore ↗`, plus signed-in `Messages`, `FX & Style`, and `Changelog` links beneath.
  - **Admin & Vault strip:** Shown for admins and Drip Nomads (`Admin Panel`, `Mod Queue` for admins; `Element Vault ↗` for admins and Drip Nomads; duplicate `Nomads` chip omitted since it is already in Forum Rooms).

## 2. Quick Browse Styles (`src/app/globals.css`)

- Added active trigger states for `.header-icon-button.is-active` and `.header-icon-button[aria-expanded="true"]`.
- Added scoped `.header-menu.header-mini-browser` (`min(404px, calc(100vw - 16px))`, max height `min(84vh, 640px)`) and `.header-mini-browser__*` layout/chip/column styles matching the dark glass cyan/magenta theme, with a reduced-motion-safe `headerMiniBrowserIn` entrance animation.
- Reused existing `.header-library-filter`, `.header-library-search-form`, `.header-library-instant*`, and `.header-library-guest-note` styles.

## 3. Header Bubble Snake Trail (`src/components/ForumBorderFxHost.js`)

- Replaced wrapped `phase` trailing offsets with monotonic `totalDist` and world-anchored discrete slots so dots stay where the head emitted them.
- Tightened maximum spacing from `11px` to `min(5.8px, (pathLen * maxArcFrac) / maxPerHead)` (`maxArcFrac`: `0.48` single head, `0.40` dual heads).
- Tucked emitter origin `5.5px` behind head center (inside the `9.5px`-radius badge), initialized newly created circles at `r="0"` / `opacity="0"`, and suppressed any slot `< 0` (or `emitRel < 0`) so zero dots appear behind the starting position before the head passes.
- Added smooth quadratic emergence near the head, gradual shrink/fade toward the tail tip, immediate initial head placement before the first animation frame, and dual split trails in `Errl + Avatar` (`both`) mode.
- Added `geomVersion` (header resize) and `lastSpacing` (dynamic `autoGrow` / `hyperCycle` spacing) cache invalidation so positions and slot-locked hues update immediately when dimensions or density change.

## 4. Fixes Caught During Audit

- **Legacy button specificity (`globals.css`):** Scoped `.header-menu button` / `:hover` to `.header-menu:not(.header-mini-browser) button` / `:hover` so legacy menu rules cannot override `.header-library-guest-note` inside Quick Browse. Also allowed `.header-menu.header-mini-browser .header-library-guest-note` to wrap cleanly (`white-space: normal; line-height: 1.25;`).
- **Dynamic spacing cache (`ForumBorderFxHost.js`):** Added `lastSpacing: -1` to circle entries and included `Math.abs(item.lastSpacing - spacing) > 0.01` in the cached position check so `autoGrow` / `hyperCycle` spacing changes on narrow headers re-project dots immediately.

## 5. Docs Updated

- `docs/03-Features/Border-FX-Experiments.md` — updated Section 2 (**Header Bubble Snake**) with the tighter world-anchored wake, dual trail split, pre-start suppression, and cache invalidation details.

## 6. Repo Status & Verification

- **`errl-portal-forum-docs` branch:** `feat/compact-visual-fx-settings` (changes uncommitted in working tree; pre-existing unrelated working-tree changes left untouched).
  - Modified for this session: `src/components/SiteHeader.js`, `src/app/globals.css`, `src/components/ForumBorderFxHost.js`, `docs/03-Features/Border-FX-Experiments.md`.
  - Added for this session: `05-Logs/Daily/2026-12-24-header-quick-browse-and-avatar-trail.md`.
- **`errl-portal` branch:** `main` (clean, untouched — out of scope for this session).
- **Checks:**
  - `grep` confirmed zero leftover `libraryOpen` / `header-library-menu` / `nav-pill-library` / `subscribeMediaQuery` references in `SiteHeader.js`.
  - `npm --prefix errl-portal-forum-docs run lint` — passed (`0` errors/warnings).
  - `npm --prefix errl-portal-forum-docs run build` — passed (`57/57` static pages generated).
- **No DB migrations** or API/storage contract changes.

## Next Steps

1. Visual check in Safari (signed-in + guest, narrow desktop `861px–1024px`, and Header Bubble Snake with `Errl`, `Avatar`, and `Errl + Avatar` modes).
2. Optionally mirror the tighter emerging-from-behind Bubble Snake trail logic in `errl-portal/src/apps/landing/scripts/phone-border-fx.mjs` for cross-site FX parity.
3. Commit on `feat/compact-visual-fx-settings` and run `./deploy.sh --preview` when ready.
