# Errl Portal Forum - Development Update #14 (Portal ↔ Forum Ecosystem, Two-Way Avatar & Cloud Sync, Performance Overhaul)

Hey everyone. We're back from the Update #13 wrap-up freeze with the biggest update yet.

Up until now, **Errl Portal (`errl.wtf`)** and **Errl Forum (`forum.errl.wtf`)** lived side by side as two mostly separate sites. This release connects them into a single unified **Errl ecosystem**—one account, one login, two-way Errl/avatar syncing, cloud-backed Errl Phone settings, rich Portal previews inside Forum posts, and shared navigation—alongside a major Forum performance overhaul and a big round of Portal, Studio, and UI polish.

Here's a full breakdown of how everything connects now and what changed on both sides.

---

## How Errl Portal & Errl Forum Are Now Connected

### 1. One Account, One Login (Shared Session)
- **Sign in once, stay signed in everywhere**: Your session now lives on a shared `.errl.wtf` cookie, so signing in on `forum.errl.wtf` automatically recognizes you on `errl.wtf` (and vice versa).
- **Sign in directly from the Portal**: You can log in right inside the new **Account** popout in the Portal header or from the **Errl Phone** on the homepage. If you click **Create Account** or jump to the Forum login page, it now hands you right back to the Portal page you came from.
- **Your Forum identity follows you**: Your `@username` (in your chosen Forum username color), role badge, mood, custom avatar, and live unread notification count now show up on `errl.wtf`—both in the header Account button and inside the Errl Phone.

### 2. Two-Way Errl ↔ Forum Avatar & Face Sync
- **Portal tools and Forum avatars now talk to each other**: You can design your Errl on the Portal and push its face straight to your Forum avatar, or pull your Forum avatar face onto your homepage Errl—**without** overwriting your body colors.
- **Where it works**:
  - **SVG Color Customizer** (`/studio/svg-colorer/`): Dedicated **Portal & Forum Sync** actions in the export menu (`Use on Home`, `Set Forum Avatar`, etc.).
  - **Pin Designer** (`/pin-designer/`): Added a **Full Errl | Face / Avatar** view toggle plus `Use on Home`, `Load Home`, `Set Forum Avatar`, and `Pull Forum Face`.
  - **Face Designer** (`/pin-designer-face-only/`): Two-way sync with `Pull Home Face`, `Apply to Home`, `Pull Forum`, and `Set Forum Avatar`.
  - **Errl Phone** (on `errl.wtf`): Quick `Edit Errl`, `Forum Avatar ↗`, `Face → Errl`, and `Errl → Forum` buttons right in the Phone's account tray (with confirmation before overwriting your Forum avatar).
- **Forum avatar customizer hardening**: `/api/auth/me` now exposes your parsed `avatarState`, and the Forum's `AvatarCustomizer` normalizes saved layer state (including accessories) so round-trips stay clean.

### 3. Errl Phone Cloud Backup & Restore
- **Save your Portal setup to your Forum account**: Signed-in users can now back up and restore their **Errl Phone** visual settings and **Rising Bubbles** scores to the cloud (`/api/account/portal-state`, stored in D1).
- Inside the Errl Phone account tray, use **`☁↑` (Back up)** to save your current setup and **`☁↓` (Restore)** to pull it onto another browser or device (with a confirmation prompt before overwriting local settings). Click **`?`** in the tray anytime to toggle a quick inline legend explaining the cloud and face-sync buttons.

### 4. Synced Display Style & Shared Visual Language
- **Synced site style**: Your display style preference (**Rainbow**, **Mono**, or **Custom Neon**) now syncs between Forum (`Account → Settings → UI`) and Portal (tucked cleanly at the bottom of the Portal **Browse** drawer and in Phone **HUD → Site style**).
- **Unified look & calmer motion**: The Portal now shares the Forum's layered cosmic backdrop, section-coded neon accents, and slowed **20–30s** ambient glow/hue drift so jumping between `errl.wtf` and `forum.errl.wtf` feels like one continuous space instead of two clashing themes.

### 5. Two-Way Navigation, Live Forum Pulse & Rich Portal Link Cards
- **Portal → Forum**: The Portal's **Browse** mega-drawer now surfaces **Live on Forum** activity and **Upcoming Events** pulled live from the Forum, alongside quick links to jump straight in.
- **Forum → Portal**: The Forum's **Library** menu has been redesigned into a two-column dropdown—**Forum** on the left, **Errl Portal** (Home, Gallery, Studio, About, Vault) on the right.
- **Rich Portal Cards in Forum Posts**: Pasting a standalone `https://errl.wtf/...` link into a Forum post now automatically renders a styled preview card instead of a bare URL—including saved **SVG Color Customizer** colorway presets (with an `Open & Remix →` button), **Gallery** items/collections, **Pin Designer**, and **Face Designer**.

---

## Errl Portal (`errl.wtf`) Updates

### Cleaner Header, Account Popout & Borderless Avatars
- **Minimal subpage header**: Stripped redundant inline nav links so every Portal subpage shows `← [Errl Face] Portal` (now using the true Errl face SVG) on the left and **`☰ Browse`** + **`Sign in` / `@username`** on the right.
- **Dedicated Account popout**: Separated the Account button from the Browse drawer so clicking your `@username` (or `Sign in`) opens a compact anchored popout with Profile, Alerts, `Edit Errl`, `Edit Forum Avatar ↗`, and `Sign out` (or inline sign-in for guests).
- **Borderless avatars**: Removed extra rings around circular avatars in the header, Account popout, and Errl Phone so the Errl face itself acts as the frame (and fixed a mobile CSS cascade issue so custom avatars always stay compact).
- **Rainbow border polish**: Moved the subtle animated rainbow border onto the `☰ Browse` button and wrapped it around the Browse mega-drawer edges.

### Errl Phone, Idle Auto Zen & Comfort / Accessibility
- **Compact Phone account tray**: Collapsed the Phone's identity tray into two slim rows so it doesn't push tabs down, with side cloud backup/restore icons and a toggleable `?` legend.
- **Better Phone move/dock handle**: When docked, the corner handle shows a diagonal expand arrow (`↗↙`); when floating, it switches to a 4-way move handle (`↑↓←→`) so you can drag the Phone anywhere or click to dock it back.
- **Idle Auto Zen (~60s)**: On the homepage, orbiting nav bubbles and corner chrome now smoothly fade out after ~60 seconds of inactivity so Errl can just breathe. Any mouse move, touch, scroll, or keypress brings everything right back. (On by default; toggleable in Phone **HUD → Zen Mode**.)
- **Atmospheric defaults & Rising Bubbles modes**: Unified homepage defaults around the calmer **Atmospheric** preset (keeping WebGL dormant on initial load for fast startup), fixed full and per-tab resets, and restored **Rising Bubbles** interaction modes (`Ambient`, `Drag & Fling`, `Pop`) in the `RB` tab.
- **Comfort / Accessibility controls**: Added a subtle bottom-left accessibility icon with a quick popover for reduced motion (`Alt+M`), contrast/mono/invert filters, and a direct jump to Phone **HUD → Accessibility**. Also fixed a reduced-motion centering bug where Errl and the nav orbit shifted down-right when animations paused.

### Studio Refresh & Public-Ship Cleanup
- **Balanced Studio Hub**: Updated `/studio/` into a clean 2×2 desktop grid showcasing the finished public tools—**SVG Color Customizer**, **Pin Designer**, **Face Designer** (all marked **Complete**), and **LimeWire Simulator** (**Playable Toy**)—with concise Highlights callouts alongside the Element & UI Vault.
- **Archived rough experiments**: Moved **Psychedelic Math Lab**, **Shape Madness**, and **Metaball Lab** out of the public nav into the archive with clean 301 redirects to `/studio/`.
- **Visual fixes**: Fixed the white viewport bleed behind `/studio/`, `/pin-designer/`, and `/pin-designer-face-only/`, fixed `/studio/` header contrast, and fixed the SVG Color Customizer export flyout so it never overflows horizontally.

---

## Errl Forum (`forum.errl.wtf`) Updates

### Major Performance & Database Speedups
We audited every major Forum page for D1 and Worker latency and cleared out the biggest bottlenecks:
- **Cloudflare Smart Placement enabled**: The Worker now runs closer to the D1 database to cut round-trip latency on every request.
- **Batched D1 queries (`db.batch()`)**:
  - **Home page**: Removed ~450 lines of duplicate queries and collapsed both signed-in and guest loads into a single `db.batch()` round-trip.
  - **Profiles & Account stats**: Collapsed ~30 sequential `SELECT` queries into one `db.batch()` call.
  - **Lobby**: Removed per-request `PRAGMA table_info`, fixed a latest-replies bind-parameter bug, parallelized announcements/stickies/threads, and batched read-state lookups.
  - **Notifications**: Batched unread count + latest items into a single round-trip.
- **Less redundant work**: Memoized per-request session lookups (`getSessionUser()`), cached theme lookups per isolate, throttled `last_seen` writes to once every 2 minutes, removed redundant `/api/auth/me` polling, and paused background polling when your browser tab is hidden.
- **New database indexes**: Added missing `created_at DESC` and `(author_user_id, created_at DESC)` indexes across all content and comment/reply tables.

### Feed Stability & Calm Motion
- **Fixed `/feed` freezes**: Disabled aggressive RSC prefetching (`prefetch={false}`) on dynamic feed links and sort tabs, and simplified client tracking so scrolling or clicking around the Feed doesn't trigger bursts of concurrent D1 requests.
- **Fixed Feed visual tearing / glitchiness**: Removed the heavy `backdrop-filter: blur(12px)` from `.card` (which caused mobile/Safari tile tearing) and replaced 20 simultaneous animated row borders with calm staggered neon borders (`contain: layout style` + subtle hover/focus glow).
- **Faster Feed loads**: Halved per-type Feed fetches (`20 → 10`) and parallelized unread-state checks.

### Search, Library Menu & UI Polish
- **Upgraded Search**: `/search` now has category filter buckets (**All**, **Posts**, **Events**, **Music**, **Projects**, **Dev Logs**, **Replies**, **Users**) with result counts and **Relevance / Newest** sorting.
- **Two-column Library menu**: Split into **Forum** and **Errl Portal** columns, with full-width mobile header anchoring and a clean single-column fallback on narrow screens (`<360px`).
- **Hover outline consistency**: Normalized mismatched pink-on-cyan hover borders across buttons to use thicker same-color outlines (keeping Portal links distinctly pink on hover).
- **Compact mobile Feed sort**: Tightened the `Recent` / `Hot` / `Top` sort pills on mobile so they stay compact.

### Unified Visitor Telemetry (Admin)
- **Cross-site visitor overview**: Replaced per-click D1 writes with lightweight, batched passive navigation tracking shared across `errl.wtf` and `forum.errl.wtf` via a single cookie.
- **Admin System Log**: Added a **Recent Visitors (Portal & Forum)** panel with `[portal]` and `[forum]` tags, capped unbounded click log queries for faster admin loads, and added one-time `new_visitor` admin notifications (linking straight to `/admin?tab=system%20log`).

---

## Technical Notes

- **Forum D1 Migrations**:
  - `0080_portal_state.sql`: Adds `user_portal_state` for Errl Phone & Rising Bubbles cloud sync.
  - `0081_performance_indexes_and_visitor_telemetry.sql`: Adds content/comment performance indexes, extends `click_events` with `visitor_id` / `source` / `event_type`, and adds `visitor_sessions`.
- **Cross-Subdomain API Bridge**: Centralized CORS + CSRF origin guard (`https://errl.wtf`, `https://www.errl.wtf`, `https://forum.errl.wtf`) across auth, profile, avatar, media, notifications, `/api/public/pulse`, `/api/account/portal-state`, and `/api/telemetry/click`.
- **Live Status**: Both `errl.wtf` (Cloudflare Pages) and `forum.errl.wtf` (Cloudflare Workers + D1) are built, verified, and deployed live.

---

Thanks for sticking around through the freeze and checking out the connected setup! Since this ties together a lot of moving parts across both `errl.wtf` and `forum.errl.wtf`, let me know if anything feels weird—especially **signing in across sites**, **syncing your Errl face / Forum avatar**, **Errl Phone cloud backup/restore**, or **mobile layout**—and include the page and device/width so we can squash it quickly.
