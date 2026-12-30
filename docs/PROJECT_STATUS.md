# Errl Forum — Project Status

**Last updated:** 2026-12-29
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

## Recent updates (December 2026)

### `feat/style-popout-save-presets-12-29` (Dec 29 — merged & deployed)

- **Full 4-sided header perimeter on both desktop & mobile:** Updated `audioWaveBorder.js` and `ForumBorderFxHost.js` so Forum `header.site-header` always uses `'closed'` 4-sided perimeter on all viewports (keeping bottom-only exclusively for Portal's flush header).
- **Bottom-left Style Pop-Out, inline rainbow handle & rearranged Bubble Snake:** Anchored `.errl-style-popout` to bottom-left (auto-shifting on desktop when drawer preview opens), moved the Errl Phone animated rainbow drag handle inline inside `.errl-style-popout__head`, hid `::before` at rest, and rearranged Bubble Snake controls with `Track position` gated underneath `Ride Audio Wave`.
- **Explicit Basic `Save` for guests & members + Basic `My presets`:** Shortened `"Save to Account"` → **`Save`** for both guests and members (preview-only until clicked); restored read-only `errl_guest_ui_prefs_v1` hydration in `UiPrefsProvider.js` so explicit guest `Save` persists across reloads and shows a **`Saved locally ✓`** multi-preset account note + `Sign in` link; added **`My presets`** in Basic (`StylePopout.js`) live-synced with `studioPresets.js` (`STUDIO_PRESETS_EVENT`) + compact guest upsell strip (suppressed while the green `Saved locally ✓` banner is visible), with mobile specificity guards in `globals.css`.
- **Feed/Devlog filtering & `MarqueeText` polish:** Hardened `is_deleted`/`is_hidden`/`moved_to_id = ''` filters across `src/app/api/devlog/route.js`, `src/app/devlog/page.js`, `src/app/feed/page.js`, and `src/app/page.js`; upgraded `MarqueeText.js` with `hoverParentSelector` for `PostMetaBar.js` (`.list-item`) and live marquee scrolling on mood & status in `SiteHeader.js` user mini-menu.

### `fix/header-perimeter-snake-growth-gpu-hints-12-29` (Dec 29 — merged & deployed)

- **Desktop 4-sided header vs. mobile bottom-only header:** Updated `audioWaveBorder.js` and `ForumBorderFxHost.js` so `header.site-header` wraps all 4 rounded sides on desktop (`> 640px`) and dynamically switches on resize to bottom-only on mobile (`<= 640px`), with `.errl-snake-target--header-closed` (`inset: -16px`) for full-perimeter breathing room.
- **Bubble Snake layered over Audio Wave:** Lowered Audio Wave SVGs to `z-index: 22` / `24` and raised `.errl-header-snake-layer` / `.errl-snake-target--*` to `z-index: 30` so Bubble Snake always paints above the live wave.
- **Time-based growth modes, cleaner naming & `GPU heavy` hints:** Added **`Every Sec`** (`perSecond`, 1/60 step every second) and **`Every Min`** (`perMinute`, 1/60 step every minute) alongside `Manual`, `24h Clock`, and `60s Cycle`, synced cross-site via `sk.gm` in `errl_bfx_v1`. Renamed `"Bubble Snake Orbit"` → **`Bubble Snake`**, `"Orbit on"` → **`Show on`**, and `"Orbit head"` → **`Snake head`**. Added warm-amber `.errl-gpu-hint` (`GPU heavy`) micro-badges beside `Customize Audio Wave`, `CRT backdrop overlay`, `Animate static`, `Forum backdrop & bubbles`, and `Bubble Snake`.

### `fix/inline-style-open-path-fx-12-29` (Dec 29 — merged & deployed)

- **Fused inline Basic tray, faded bottom-left Style FAB & non-modal drawer auto-preview:** Clicking `Style` in the Browse drawer footer now opens a seamlessly fused inline Basic folder-tab tray (`#mobile-nav-inline-style` connected flush to the `▾ Style` tab with aligned footer heights, `0.84` frosted drawer opacity, 28px scroll-fade mask, `#06101e` surface, and zero divider gap), featuring an icon-only cyan pop-out SVG button (`padding: 0; min-width/min-height: 24px` + explicit `12×12` SVG sizing) beside `▾`, full-width gliding cyan/magenta `Basic | Advanced` switcher, auto-collapse/restore of open drawer folds above it, and right-aligned `Explore Errl Phone ↗ | Reset` (no stretched pill) with red hover and 2-click `Confirm?` guard (4s auto-cancel / blur disarm). Added a subtle faded bottom-left `.errl-floating-style-fab` when Browse and `<StylePopout />` are closed. Checking **`Drawer`** or **`Divider`** targets auto-opens the Browse drawer non-modally (`drawer.show()`, `.is-preview-open`) behind the pop-out.
- **Static Noise defaults, 7 color styles & behind-content CRT:** Defaulted `staticCrt` and `staticAnimated` to **OFF** (hiding `Anim speed` when off), replaced `Monochrome grain` with a 7-style `Color / Style` dropdown (`Monochrome`, `Rainbow`, `Neon`, `Heat`, `Cyan`, `Magenta`, `Custom` + picker) using memoized canvas noise tiles, and moved `.errl-forum-static-crt` to `z-index: -1` behind content over `.forum-portal-bg` (`z-index: -2`).
- **Open-path Audio Wave & Bubble Snake + `On Rail` & `Ride Audio Wave`:** Upgraded `audioWaveBorder.js` and `ForumBorderFxHost.js` so sticky Header runs along the **bottom edge only** and Browse drawer runs along **3 sides only** (no left edge, ping-pong snake + canvas rail), aligned Bubble Snake directly **`On Rail`** (removed `drawer-3side` `y`-clamp so the head sits dead-center on the live top Audio Wave; added `Track position`: `On Rail | Inside | Outside`, cookie `sk.pos`, and `overflow: visible` right edge), wrapped `<StylePopout />` interior in `.errl-style-popout__surface` (`overflow: visible` outer, keeping Audio Wave crests unclipped), removed the duplicate unscoped `html[data-border-fx="audio"] .mobile-nav-drawer__sheet::before` rule, and added **`Ride Audio Wave`** (`snakeRideWave`, cookie `sk.wv`) so Bubble Snake surfs the live wave.

### `fix/style-popout-border-fx-polish-12-29` (Dec 29 — merged & deployed)

- **Gliding neon tab switcher & Style Pop-Out self-preview:** Upgraded `<StylePopout />` `Basic | Advanced` tabs to `<ErrlTabSwitcher className="errl-popout-tab-switcher" colorSequence={['#34E1FF', '#FF34F5']} />` (`padding: 3px`, `overflow: visible`, symmetrical neon glow). Added live Border FX self-preview directly on `.errl-style-popout` across both CSS and Audio Wave modes.
- **Single-target default, `Screen Edge`, contextual hiding & zero double borders:** Defaulted Border FX targets to **`Header` only** (unchecked targets keep normal theme borders instead of graying out). Renamed `Background`/`Viewport` → **`Screen Edge`** (wrapping perimeter frame at `z-index: 65`). Hid `Boombox` target checkboxes when Boombox is off and hid bubble-only controls inside `Background & Bubbles` when `Rising bubbles` is off.
- **Audio Wave full controls & Static CRT overlay:** Expanded `audioWaveBorder.js` and `ForumStyleControls.js` with `Rainbow`, `Neon`, `Heat`, `Cyan`, `Magenta`, `Custom` + color picker and suppressed underlying borders so Audio Wave replaces instead of doubling up. Sped up Static Noise (`0.14s–0.56s steps(6)`), added a **`CRT backdrop overlay`** toggle (`staticCrt`, default `true`), and upgraded `.errl-forum-static-crt` scanlines/grain (`opacity: 0.14`, `mix-blend-mode: screen`).
- **Full-bleed Errl Face Snake & Browse drawer chips:** Removed inner padding on `createErrlHeadElement()` (`object-fit: cover; transform: scale(1.28);`, `21px × 21px`), inset header snake to `inset: 11` with `.errl-snake-target--header` contained inside the header bar so the head never clips at `y = 0`, and updated `.mobile-nav-mini__links` to `Profile` (`/account?tab=profile`), `View Profile` (`/profile/<username>`), and `Settings` (`/account?tab=account`).

### `feat/unified-style-popout-canonical-snake-12-29` (Dec 29 — merged & deployed)

- **Translucent floating `<StylePopout />` & 1:1 Browse footer:** Added `src/components/StylePopout.js` mounted outside `<dialog>` (`SiteHeader.js`, `globals.css`) matching Portal's draggable, collapsible `.errl-style-popout` (desktop `bottom: 54px; right: 18px`; mobile bottom sheet `max-height: 64svh` with tight spacing and pill switch for `Invert colors (Light)` via `role="switch"`). Fixed `applyBasic()` to persist via `/api/auth/ui-prefs` for members and `localStorage` (`errl_guest_ui_prefs_v1`, hydrated in `UiPrefsProvider.js` via `initialIsSignedIn`) for guests, and passed `hideBasicControls={true}` to quick mode so Basic controls aren't duplicated in `Advanced`. Made Browse footer `Style` button visible to all visitors with `Basic` and `Advanced` (frosted guest lock card; signed-in Border FX, Bubble Snake Orbit, Background & Bubbles, `Full Themes & UI ↗`). Removed inline `#mobile-nav-style-panel` and `Theme Lab ↗`.
- **Aligned `Themes & UI` (`Basic Look` / `Advanced FX`) & promoted Bubble Interaction controls:** Reorganized `ForumStyleControls.js` (`mode="full"`) into `Basic Look` (`Quick Themes`, `Color mode`, `Neon accent`, `Invert colors (Light)`) and `Advanced FX` (with `↙ Pull look from Errl Phone` right in the section header, Border FX, Bubble Snake Orbit, renamed `Background & Bubbles`, and Saved styles), and removed retired `FX_INTENSITY_KEY` logic. Promoted all 5 **Bubble Interaction** modes (`Ambient`, `Fling & Pop`, `Repel Wake`, `Zero-G Float`, `Oil Rain`) with live descriptions plus `Pointer attract` / `Tap ripples` toggles to the top of `Background & Bubbles` in both `Themes & UI` and `StylePopout` quick mode, plus `Attract strength` and `Ripple strength` sliders inside `Motion & Size Tuning`.
- **One-way Errl Phone pull & Forum-lighter defaults:** Removed `Customize Forum separately` toggle, updated `PortalBackdrop.js` to drop the automatic `/api/account/portal-state` overwrite fallback (and ignore `.errl-style-popout` pointer taps), and upgraded `↙ Pull look from Errl Phone` in `ForumStyleControls.js` to read `errl_fx_v1` cookie or fall back to `/api/account/portal-state` (clamped safely for Forum: `count <= 22`, `riseSpeed <= 1.2`, syncing `interaction`, `attract`, and `ripples`).
- **Canonical `errl-face-2.svg` Bubble Snake:** Copied official `errl-face-2.svg` into `public/icons/errl-face-2.svg` and replaced the custom hand-drawn head in `ForumBorderFxHost.js` (`createErrlHeadElement()`), renamed `'Errl SVG'` → `'Errl Face'`, and stubbed `isSiteStyleIsolated()` → `false`.
- **Avatar Customizer pop-out modal, full layers list & true Full mode:** Moved `AvatarCustomizer.js` (with dedicated `src/components/AvatarCustomizer.css` and `onClose={toggleAvatarEditor}` in `AccountTabsClient.js`) into a portal pop-out modal on desktop (`min(94vw, 980px)` side-by-side workspace with `face` selected by default and collapsible Controls) and mobile (roomier stage, horizontally scrollable Layers strip, compact footer bar, landscape side-by-side). Fixed **Full** mode to expand truly edge-to-edge (`100vw × 100dvh`), replaced the hardcoded 4-part picker with a dynamic **Layers** list showing all layers (including duplicated eyes/mouths/imports with live swatch dots and count badge), and temporarily disabled Accessories behind `ACCESSORIES_ENABLED = false` without triggering false unsaved-change prompts.

### `fix/mobile-parity-smoothness-bug-ux-12-29` (Dec 29 — merged & deployed)

- **Drawer close reliability & detached-node fix:** Removed both blocking `window.confirm(...)` dialogs from `SiteHeader.js` (`closeMobileDrawer` and Style button toggle), added a `260ms` `closeFallbackTimerRef` fallback so closing always completes, and guarded backdrop clicks with `target.isConnected` so re-rendering controls inside the drawer never auto-close it. Kept drawer-targeted Bubble Snake (`inset: 10, pad: 0`) and Audio Wave (`inset: 8`) overlays strictly inside `.mobile-nav-drawer__sheet`.
- **Smooth Bubble Snake, minimal defaults, Viewport rim & lighter Forum bubbles:** Removed `60m Fill` / `Site Time` modes (kept `Manual` default at `25%`, `24h Clock`, `60s Cycle`, coercing legacy values to `manual`); defaulted `snakeTargets` to `drawer` only; shortened `Browse Drawer` → `Drawer` and `Drawer Divider` → `Divider`; hid rail and set `6px` outer rim inset on Viewport target; removed `1.6px` step-skipping and `85ms` timer throttling in favor of smooth frame-paced rAF (`32ms` mobile / `16ms` desktop, `18`/`30` dot caps). Lowered Forum default bubble speed/count (`riseSpeed: 0.35`, `count: 14`, cap `14` mobile / `22` desktop) and DPR cap (`1.0` mobile / `1.25` desktop).
- **Mobile sizing, pills & scroll-lock relocation:** Fixed stretched circular `⏸ Pause` button (`.errl-fx-play-btn`) at `<= 640px`; restyled `All Theme Settings ↗` and added `Theme Lab ↗` as compact pills in `.mobile-nav-style__links`; replaced `feTurbulence` in `.errl-border-chip[data-border='static']` with Safari-safe CSS speckle; removed `Touch & Scroll Comfort` card from `AccountSettings.js` Preferences and added a compact mobile-only `Lock controls while scrolling` toggle inside Browse → Style (`ForumStyleControls.js`).
- **Sync-by-default + optional separate site style:** Added `errl_site_style_isolated_v1` helpers (`ForumBorderFxHost.js`, `PortalBackdrop.js`) and `Customize Forum separately` toggle (OFF by default) in Browse → Style and `Themes & UI`.
- **Friendly public Spot a Bug modal:** Reworked `SpotABugTool.js` + `globals.css` to match Portal's friendly intro, plain-English `Pick Element` / `Capture Screenshot` tool cards, admin/nomad/`?debug=1`/`?inspect=1`-only `Toggle UI Map`, collapsed `<details>` for technical details, and a note that direct team submission is coming next.

### `fix/ui-polish-bubbles-snake-settings-12-29` (Dec 29 — merged & deployed)

- **Public Spot-a-Bug custom SVG icon next to Changelog:** Removed `Spot a Bug` from `Admin & Nomads` and placed a compact 32×32 custom inline `<svg>` bug icon button (`.mobile-nav-bug-btn`) immediately beside `Changelog` in the Browse drawer footer, visible and usable for all visitors (signed-in and signed-out) with PII redaction intact (`SiteHeader.js`, `SpotABugTool.js`, `globals.css`).
- **Custom `<ErrlSelect>` dropdowns & hardened native selects:** Added accessible custom `src/components/ErrlSelect.js` (keyboard support, single cyan chevron, dark-neon glass listbox, upward auto-flip) across `ForumStyleControls.js`, `AccountSettings.js`, `AccountTabsClient.js`, and `AccountMediaLibraryModal.js`, eliminating macOS WebKit/Chromium double-chevron and top-left text quirks. Hardened remaining native `<select>` CSS fallback (`appearance: none !important`, `select::picker-icon { display: none; }`, balanced vertical padding + `line-height: 1.25`).
- **Live bubbles & Bubble Snake while Browse drawer is open:** Excluded `.mobile-nav-drawer` and `#errl-browse-drawer` from `dialog[open]` pause checks in `bubbleLabRenderer.js` and `ForumBorderFxHost.js` so animations stay live as users adjust controls.
- **Removed Bubble Presets & simplified controls:** Removed the `Bubble preset` dropdown and `Quick Combos` grids from `ForumStyleControls.js`; tucked `Bubble Motion`, `Form`, `Fill`, `Finish`, `Palette`, `Backdrop`, `Count`, and `Speed` into a collapsible `Background & Bubbles` accordion in Browse → Style and tucked full-mode sliders inside `Motion & Size Tuning`.
- **Targetable multi-surface Bubble Snake Orbit:** Generalized `Header Bubble Snake` → **Bubble Snake Orbit** in `ForumBorderFxHost.js` to mount across `Header`, `Cards`, `Browse Drawer`, `Viewport` (14px inset), and `Boombox` with one shared throttled rAF loop and `sk` field sync in `errl_bfx_v1` cookie; added target checkboxes and controls in both Browse → Style (`mode="quick"`) and `Themes & UI` (`mode="full"`).
- **`/account` → `Settings` hub, flip-flopped tabs & full-width cards:** Exported `Settings · Errl Forum` metadata in `account/page.js`, updated nav labels (`Account` → `Settings`, `Account & Messages` → `Settings & Messages`) in `SiteHeader.js`, flip-flopped the two tab bars so top-level `Account | Profile | Themes & UI | Preferences` uses the single glowing neon `<ErrlTabSwitcher />` while `Profile` sub-tabs (`Basics | Avatar | Gallery | Socials | Notes`) use the clean boxed/underline `.profile-subtabs-bar`, and removed `maxWidth` constraints on `AccountSettings.js` cards so every tab fills 100% cleanly across viewports.

### `feat/ecosystem-unification-fx-12-29` (Dec 29 — merged & deployed)

- **Universal `<select>` dropdown styling fix:** Replaced broken Chromium `appearance: base-select` with universal `appearance: none`, `color-scheme: dark`, cyan SVG chevron, dark `<option>` styling, and single-line ellipsis truncation across viewports (`globals.css`, `BoomboxWidget.css`, `AccountTabsClient.js`, `AccountSettings.js`, `ClaimUsernameForm.js`). Fixed mobile `main button { width: 100%; }` and `label { width: 100%; }` leaks and `:where(:not(...))` specificity collisions.
- **4-tab `/account` split & Theme Lab merge:** Split `/account` into **`Account | Profile | Themes & UI | Settings`** (`page.js`, `AccountTabsClient.js`, `AccountSettings.js`; `themes` alias redirects to `ui`), keeping `ForumStyleControls` mounted hidden when off `ui` so drafts persist. Merged the 7 Theme Lab Quick Presets into `Themes & UI` (`ForumStyleControls.js`, `globals.css`) and updated `SiteHeader.js` links.
- **Global `@` removal outside markdown mentions:** Removed leading `@` before displayed usernames across UI components (`HomeWelcomeHero.js`, `ReplyForm.js`, `CommentActions.js`, `ThreadedCommentsSection.js`, `quotes.js`), keeping `@username` strictly inside Forum markdown mentions (`MentionableTextarea.js` & `markdown.js`).
- **Ecosystem-wide Bubble Lab 2D:** Added `src/lib/bubbleLabConfig.js` and `src/lib/bubbleLabRenderer.js` (8 forms, 8 fills incl. cached Errl face & user avatar, 4 finishes, 12 palettes, 5 interaction modes, trails, ripples, pop bursts, scroll/dialog/hidden/reduced-motion pauses). Updated `backdropFxPrefs.js` and `PortalBackdrop.js` to read `bubbleLab` → `errl_fx_v1.bl` cookie → legacy `rb*` fallback. Upgraded `ForumStyleControls.js` with full **Backdrop & Bubble Lab** accordion in `Themes & UI` and compact controls in Browse drawer, plus `backdropFxEqual` dirty tracking and symmetric `.errl-blab-*` grids.
- **Target-aware Border FX, shared Audio Wave & animated divider:** Added `src/lib/audioWaveBorder.js` (Safari-safe `16px` expanded SVG viewBox, optional Mic reactivity, `--audio-wave-energy`). Upgraded `ForumBorderFxHost.js` with `'audio'` mode, per-target checkboxes (`Header`, `Cards`, `Browse Drawer`, `Drawer Divider`, `Background`, `Boombox`), `borderFxOptsEqual`, `errl_bfx_v1` cross-site cookie sync, `.errl-bg-border-frame`, and `BoomboxWidget.js` harmony. Animated `.mobile-nav-group--community::before` divider across all Border FX modes and themed unchecked checkboxes with `color-scheme: dark`.
- **Rich `ChangelogModal` & `SpotABugTool`:** Added `src/lib/ecosystemChangelog.js` and guest-accessible `src/components/ChangelogModal.js` (wired from both Browse drawer footer and desktop user mini-menu). Added `src/components/SpotABugTool.js` (`Alt+Shift+B`, role/`?debug=1`/`?inspect=1`-gated, hydration-safe `debugFlag` in `SiteHeader.js`) with Element Picker, interactive drag/resize screenshot crop (`Use Crop`, `Full View`, `Cancel`), `?inspect=1` `[data-ui-part]` UI Map parity, PII-safe error/context buffer, Download PNG, and AI-ready Markdown report.

### `feat/profile-header-spacing-and-stats-12-27` (Dec 27 — merged & deployed)

- **Balanced `Profile Settings` top spacing:** Unified `.account-tabs` `marginBottom` to `10px`, gave `.account-page-title-row` `padding: 10px 2px` with balanced heading scale (`clamp(19px, 4.8vw, 24px)`), and bumped the divider margin to `12px` so the header breathes cleanly like `Account Settings`.
- **Restored collapsible `Your Stats`:** Added a matching collapsible `Your Stats` `<details>` disclosure directly below `Live Profile Preview` (auto-opens on `?subtab=stats`) showing Portal entry, threads started, replies contributed, total contribution, profile visits, minutes on site, and minutes editing avatar with rarity colors.

### `fix/tabs-pill-mobile-width-12-27` (Dec 27 — merged & deployed)

- **Mobile tab pill width & `Edit` button fix:** Overrode `@media (max-width: 640px) { main button { width: 100%; } }` on `.tabs-pill .profile-tab` and `.tabs-pill .account-edit-tab` (`width: auto !important; flex: 1 0 auto; min-width: 0;`) so both `Edit profile` and public `/profile/[username]` tab switchers render all 5 tabs on one crisp row; set `.account-summary-card__btn { min-width: 64px !important; }` so `Basics` `Edit` pills stay compact.
- **1:1 `Live Profile Preview` mirror:** Updated the collapsed `Live Profile Preview` disclosure in `AccountTabsClient.js` to mirror the centered public profile card layout (live avatar border frame/color, username/color, role toggle, mood chip, status line, lazy-mounted `ProfileSongPlayer` embed with provider glow, cover photo fetch on open, and centered featured socials — no `Mood:` / `Status:` / `Song:` label prefixes).

### `feat/profile-settings-clean-layout-12-27` (Dec 27 — merged & deployed)

- **Flat `Edit profile` layout & 5 non-scrolling tabs:** Replaced the nested `.account-edit-card` border wrapper with flat `.account-profile-flat` sections, removed read-only `Activity` and `Stats` tabs from the edit switcher, merged `Username` + `Mood & Song` into **`Basics`** (`Basics | Avatar | Gallery | Socials | Notes`, defaulting to `Basics` while normalizing legacy `?subtab=` deep links), and tightened summary card edit buttons (`Edit` / `Edit links`).
- **Fixed glowing tab pill width bug:** Changed `.tabs-pill .account-edit-tab` / `.profile-tab` from `flex: 1 1 0` (which squeezed labels to `56px` so the glowing ring clipped text) to `flex: 1 0 auto` with responsive mobile padding (`min-width: 0`).
- **Collapsed `Live Profile Preview`:** Kept `Default profile tab` below the editor and moved `Live Profile Preview` into a collapsed-by-default `<details>` disclosure (removed the duplicate `Open profile ↗` link since `View profile ↗` sits at the top).

### `feat/profile-settings-reorder-and-guest-pulse-12-27` (Dec 27 — merged & deployed)

- **Reordered `Profile Settings` + `View profile` button:** Moved `<ErrlTabSwitcher />` and the active tab editor to the top of `.account-edit-card` (`AccountTabsClient.js`), placed the `Default profile tab` selector and `Live Profile Preview` below, and added a frosted `View profile ↗` (`View ↗` on `<= 440px`) pill beside the `Profile Settings` heading.
- **Tab wrap, avatar centering & `Match username` pill:** Removed `User<wbr />name` / `Mood &<wbr /> Song` breaks and forced `white-space: nowrap` on sub-tabs so every tab stays single-line; fixed off-center Avatar summary preview images by sizing `img` to `100%` inside the `border-box` frame; tightened `.errl-avatar-color-auto` to `22px` height / `10.5px` font.
- **Condensed signed-out `Live inside Errl Forum` card:** Tightened `.guest-pulse-head` to a single row with compact `Sign in ↑` pill, deduplicated active/mood usernames, and compacted vital chips into 2 tight rows (`src/app/page.js`, `globals.css`).

### `fix/profile-edit-btn-and-tab-gap-12-27` (Dec 27 — merged & deployed)

- **Quick `Edit profile` button on own profile:** Added a frosted corner `Edit profile` (`Edit` on `<= 440px`) link pill in the top-right of `.profile-card-header` on `/profile/[username]` when viewing your own profile, linking straight to `/account?tab=profile`.
- **Fixed mobile profile tab squish after click:** Removed the later `@media (max-width: 640px)` cascade override that snapped `.profile-tabs-wrapper` back to `margin-top: 4px` when a tab was selected (aligned to `margin-top: 16px; gap: 10px;` matching `.profile-tabs-wrapper--no-selection`).

### `feat/account-ux-preview-polish-12-27` (Dec 27 — merged & deployed)

- **Centralized Default Profile Tab & Profile Editor polish:** Replaced the 5 repeated `Show expanded on your public profile by default` checkboxes with a single `Default profile tab` selector row above the sub-tabs (`AccountTabsClient.js`). Humanized song URL slugs and kept `Song:` inline with the pill; stopped `Username` tab label wrapping; tightened spacing across all 8 tabs with tidy summary cards (`Mood & Song`, `Socials`), updated `Socials` copy (removed `(Lately)`), side-by-side `Forum Photos` / `My Errl Designs` buttons, balanced `My Errls` + `Edit avatar` mobile buttons, and shrunk `Match username` pill (`24px`).
- **Safer Google Disconnect & Experimental Features:** Moved `Disconnect Google Sign-In` off the main Account card and inside the `Edit contact info` sheet (still guarded by `DeleteConfirmModal`). Moved `Errl Boombox` behind a collapsed `Experimental Features` disclosure card placed directly above `Sign out`.
- **Themes & UI naming, live FX preview & swatches:** Renamed `Theme & UI Studio` → `Themes & UI` (`All Theme Settings →` in Browse drawer). Fixed Color Mode swatch circles (`Mono` crisp diagonal split, `Neon` showing actual selected color), upgraded `Border FX` preview chips (`Static` real SVG fractal-noise border, sharp stepped `Jumper`, comet-arc `Neon Snake`), and wired `.errl-studio-preview` to render live Diffraction/Jumper/Static/CRT/Neon Snake/Invert/Header Snake FX. Renamed scroll-safe lock to `Lock controls while scrolling` with helper explanation, and hid inactive `ADVANCED CONTROLS` accordions (`Header Bubble Snake`, `Forum Backdrop & Bubbles`).

### `fix/account-crash-and-drawer-12-27` (Dec 27 — merged & deployed)

- **Fixed `/account` client-side crash:** Removed stray duplicate `<DeleteConfirmModal />` placed inside top-level helper `EditSheet` in `src/app/account/AccountSettings.js` (out-of-scope state refs). Audited all 12 other edited files with `eslint --rule "no-undef: error"` (0 errors).
- **Mobile Browse drawer layout, scroll & pills:** Collapsed vertical gap above `Hi, username` when search is closed; moved `Admin & Nomads` Vault and expandable `#mobile-nav-style-panel` inside the scrollable `.mobile-nav-drawer__body` (auto-scrolling into view on open) so the entire Style card scrolls cleanly; kept only a slim pinned `Style` (with active/dirty dot) + `Changelog` row in `.mobile-nav-drawer__foot`; vertically stacked `.errl-studio-quick .errl-swatch-btn` labels and tuned `.errl-border-chip` sizing so `"Rainbow"` and Border FX chips never truncate.

### `feat/mobile-ui-media-errls-12-27` (Dec 27 — merged & deployed)

- **Mobile Browse drawer footer & quick Style lock:** Refactored `.mobile-nav-foot-bar` into a top row (`Style · ...` toggle + `Changelog` link) above a full-width `#mobile-nav-style-panel`; set Border FX chips to 3 non-wrapping columns (`text-overflow: ellipsis`). Added `lockControls` mode on `MobileSliderLockGroup` (`src/components/MobileSliderGuard.js`) and wrapped quick `ForumStyleControls` (`!isFull`) so the entire card is scroll-safe locked until unlocked.
- **Swatch overflow, Profile spacing & compact Account cards:** Fixed `.errl-swatch-btn` overflow with absolute top-right `<DefaultDot />` on swatches and border chips (`CompactFxControls.js`). Added top spacing on `.profile-tabs-wrapper` so the song player clears the tabs pill. Condensed `Navigation` prefs (`AccountSettings.js`) to a single line, slimmed `.errl-studio-head` (`ForumStyleControls.js`), compacted the Avatar summary row with a `My Errls` button (`AccountTabsClient.js`), and deduplicated `AvatarFramePicker`'s `Match username` control into the header above a 9-column swatch row.
- **Browse drawer color accents & dropdown reveals:** Added per-item `--nav-item-accent` tokens and colored open fold reveals (`--fold-accent`) across `SiteHeader.js`, `ForumBrowsePulse.js`, and `globals.css` with Mono (`data-ui-color-mode='1'`) and Neon (`'2'`) parity matching `errl.wtf`.
- **Header Bubble Snake mobile GPU optimizations:** Updated `ForumBorderFxHost.js` with `IntersectionObserver` off-screen pause, `MutationObserver` pause while any `<dialog[open]>` is open, mobile trail cap (`22` vs `48`), mobile cadence throttling, distance-gated redraw skip (`1.6px`), 4-band perimeter `clearRect`, `contain: layout style`, and removed mobile `box-shadow` blur on `.errl-header-snake-head`.
- **Consistent delete confirmations:** Upgraded `DeleteConfirmModal.js` (`title`, `message`, `confirmLabel`, `busy`) and wired confirmations into Account Notes, Gallery removals, Saved Presets, Disconnect Google, and `MessagesClient.js` (replacing `window.confirm`); added 2-tap inline `Delete?` confirm in `NotificationsMenu.js`.
- **Connected Forum Photos & My Errls library:** Added `src/lib/mediaLimits.js` (`PROFILE_GALLERY_DISPLAY_LIMIT = 10`, `ERRL_DESIGNS_MAX = 30`, `POSTED_MEDIA_QUERY_LIMIT = 120`, `sanitizeErrlSvg`), migration `0086_user_errl_designs.sql`, `/api/account/posted-media`, `/api/account/errl-designs`, `/api/account/errl-designs/[id]`, and `src/components/AccountMediaLibraryModal.js` (2-tab Forum Photos + My Errls modal with caption edit, Set Cover, Display/Remove on Profile Gallery, `Open Post to Edit / Remove ↗`, `Open in Errl Designer ↗`, and confirmed Delete Saved Errl). Removed bare `×` corner delete buttons from Account Gallery tiles, added responsive 3-col mobile / 5-col desktop grid, and applied `objectFit: 'contain'` for SVG items in both `AccountTabsClient.js` and `ProfileTabsClient.js`. Extended `/api/media/[...key]/route.js` with `errl-designs/` CORS and SVG CSP sandbox header.
- **Migrations:** Added **`0086_user_errl_designs.sql`** (86 total migrations, `0001`–`0086`).

### `feat/mobile-slider-scroll-lock` (Dec 26 — merged & deployed)

- **Small-screen & touch scroll-safe slider guards:** Added SSR-safe `src/components/MobileSliderGuard.js` (`errl_forum_mobile_slider_lock_v1`, active on `(max-width: 640px), (pointer: coarse)`, defaults ON). Prevents accidental slider scrubs while scrolling by locking range inputs (`pointer-events: none`) with whole-group `Edit`/`Done` pills and clean-tap unlock (`<= 8px` move, `< 350ms`), single active unlocked group, and auto-relock on `Done`, enclosing `<details>` close, or scrolling away.
- **Integrated across all 4 slider surfaces:** `ForumStyleControls.js` (`Border FX sliders`, `Snake sliders`, `Backdrop sliders`, plus mobile-only `Lock sliders while scrolling` toggle in full mode), `CompactFxControls.js` (`StudioStepSlider` lock context & activity ping), `AccountSettings.js` (Boombox `Wave sliders`), `BoomboxWidget.js` (compact `Wave sliders`), and `AvatarCustomizer.js` (compact `STATIC ROUGHNESS` & `THICKNESS` sliders with `.errl-avatar-slider-row`).
- **Mobile CSS safety:** Added `.errl-slider-guard` styles (Mono/Neon parity & `prefers-reduced-motion`) and explicit `width: auto !important` exemption for `main .errl-slider-guard__btn` against the mobile `main button { width: 100%; }` rule in `src/app/globals.css`.
- **Migrations:** Zero new D1 migrations (latest remains `0085_messaging_and_notification_overhaul.sql`).

### `feat/slim-section-headers-and-bars` (Dec 26 — merged & deployed)

- **Slim section intro headers (all 11 active rooms):** Added `src/components/SectionIntroCard.js` mirroring the compact `/feed` intro card height, with right-aligned in-post-style `[ + New ]` pill + `[ 🔔 ]` circular notification bell (matching `[ ✎ Edit ] [ ⋯ ]`). Extended `src/components/NewPostModalButton.js` with `shortLabel` so mobile renders `+ New` / `+ Event` while desktop preserves full labels (`New Post`, `Add Event`, `New Announcement`, etc.).
- **Feed-style section list utility bar:** Added `src/components/SectionListBar.js` (plus `useSectionListLimit` hook) to replace the plain `More` heading across the 10 featured+More sections (`devlog`, `announcements`, `events`, `music`, `projects`, `art-nostalgia`, `bugs-rant`, `lore-memories`, `nomads`, `shitposts`) and sit directly above the main thread list in `/lobby`. Houses the interactive `MORE · X of Y ▾` / `THREADS · X of Y ▾` limit selector on the left (with `5 / 10 / 20 / All` presets) and compact `👁` Show Hidden + `Sort: Recent ▾` controls on the right (keeping `Sort` and `Show hidden` accessible even on 0- or 1-post rooms).
- **CSS cascade & mobile safety:** Added section-slim & toolbar styles to the end of `src/app/globals.css`, keeping `grid-column: 2; grid-row: 1`, `Sort:` visible in toolbars, and explicit `width: auto !important` exemptions from the mobile `main button { width: 100%; }` rule.
- **Home Welcome Hero role cleanup:** Removed the redundant role pill badges from both the Welcome and Your Stats slide headers in `src/components/HomeWelcomeHero.js`, and applied the role accent color directly to the `Rank` stat tile value text.

### `fix/mobile-ui-and-admin-controls` (Dec 26 — merged & deployed)

- **Global mobile button reset:** Exempted Messages, Account Avatar swatches, Feed menus, Post action menus, and Composer buttons from `@media (max-width: 640px) { main button { width: 100%; } }` in `src/app/globals.css`.
- **Messages overhaul (`/messages`):** Added `flex: 1 1 auto; min-width: 0` on the wrapper in `src/components/MentionableTextarea.js` so the DM composer textarea never collapses on mobile. Condensed the Inbox header/search/`All`/`Unread` filters, slimmed the conversation header (compact `←` back control, smaller mobile avatar, non-clipped participant names), kept inline `Edit`/`Delete` single-line, and pinned the composer cleanly inside safe-area bounds.
- **Home Welcome Hero & Latest Post (`/`):** Kept `Profile` + `More ▾` anchored to the top-right on mobile, replaced bulky carousel pills/`‹ ›` arrows with minimal corner `Welcome / Stats` text tabs (`HomeWelcomeHero.js`), and constrained the mobile Latest Post watermark/head so titles never collide with the corner label.
- **Account Avatar & Border Style (`/account`):** Removed interactive `<Username>` inside Border Style tiles (`CompactFxControls.js`) so tapping `Ring`/`Glow`/`Minimal` never opens the mini-profile popover or clips labels; fixed circular ring/glow swatch sizing on mobile; condensed `.account-avatar-summary`; contained horizontal scrolling inside `.tabs-pill-inner`.
- **Feed layout (`/feed`):** Added `src/components/FeedLimitMenu.js` (`Latest · N ▾` picker for `10 / 20 / 40 / All`), updated `FeedSortMenu.js` to preserve `?limit=`, and slimmed the top intro card in `src/app/feed/page.js` with a single utility bar (`Latest · N ▾` left, `Recent ▾` right) directly above the first post.
- **Modern-forum admin controls & condensed post editor:** Rendered post actions inline inside `PageTopRow.js` (stopping `HeaderActionSlot` from clipping `Errl Foru` in the sticky navbar). Rewrote `PostActionMenu.js` as a click-to-toggle `Edit` + `⋯` vertical dropdown (fixing the portaled `pointerdown` race and keeping children mounted so `DeleteConfirmModal` stays open). Upgraded `HidePostButton.js`, `PinPostButton.js`, and `DeletePostButton.js` with clean row styling, active badges, and redirect `?error=` handling; added `LockPostButton.js` and wired it into all 14 post detail routes (`announcements`, `art`, `bugs`, `devlog`, `events`, `lobby`, `lore`, `lore-memories`, `memories`, `music`, `nomads`, `nostalgia`, `projects`, `rant`). Condensed `ComposerBody.js` into 2 compact rows + a collapsible `Tools ▾` drawer kept mounted via `hidden={!toolsOpen}` so selected cover images always submit.
- **Desktop typography lift:** Added `@media (min-width: 769px)` rules lifting sub-`11px` labels, meta, and toolbar text to comfortable desktop sizes without bloating mobile.
- **Migrations:** Zero new D1 migrations (latest remains `0085_messaging_and_notification_overhaul.sql`).

---

## D1 migrations & bindings

- **Database:** `errl_forum_db` (binding `DB`)
- **Migrations:** 86 append-only SQL files (`0001`–`0086`). Latest: **`0086_user_errl_designs.sql`**. See [04-Migrations/MIGRATION_ORDER.md](./04-Migrations/MIGRATION_ORDER.md).
- **Storage:** Cloudflare R2 bucket `errl-forum-uploads` (binding `UPLOADS`).
- **Environment separation:** Preview deploys (`[env.preview]` in `wrangler.toml`) use `workers.dev` URLs with empty `routes` so they never claim `forum.errl.wtf`.

---

## Cross-site contracts with `errl.wtf`

1. **Auth, session & CORS:** `src/lib/session.js`, `src/lib/auth.js`, `src/lib/cors.js`, `/api/auth/me`, `/api/auth/ui-prefs`, `/api/public/pulse`.
2. **Portal state & presets sync:** `/api/account/portal-state` (`0080`), `/api/portal/presets` (`0084` — supports `kind: 'site_default'` / slug `__site_default__`, 32 KB payload cap, admin-only publish/clear, returned as `siteDefault` on `GET`; no new SQL migration needed).
3. **Mood themes & backdrop parity:** `src/lib/moodThemes.js`, `src/components/PortalBackdrop.js` (reads `errl_fx_v1` cookie when Forum-isolated `errl_forum_backdrop_fx_v1` is unset).
4. **Two-way Avatar ↔ Errl sync:** `src/components/AvatarCustomizer.js`, `src/components/ErrlFaceSvg.js`, `/api/account/avatar`.
5. **Border FX parity:** `src/components/ForumBorderFxHost.js`, `src/components/CompactFxControls.js`, `src/lib/fxIntensityPresets.js`.
6. **Cloud Errl Designer library sync:** `/api/account/errl-designs` (`0086_user_errl_designs.sql`), `/api/account/errl-designs/[id]`, `/api/media/errl-designs/*` (CORS + SVG CSP sandbox), `src/lib/mediaLimits.js`, and `src/components/AccountMediaLibraryModal.js` ↔ `errl-portal` `errl-session.mjs` & `errl-designer.js` (`?design=<id>`).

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
| [Development-Workflow.md](./Development-Workflow.md) | Feature branch, preview & Cloudflare Workers deploy workflow |
| [Quick-Reference.md](./Quick-Reference.md) | Command cheat sheet |
| [04-Migrations/MIGRATION_ORDER.md](./04-Migrations/MIGRATION_ORDER.md) | Canonical D1 migration order (`0001`–`0086`) |
| [03-Features/COMMUNITY_ROOMS_AND_CONTENT.md](./03-Features/COMMUNITY_ROOMS_AND_CONTENT.md) | 16 rooms, Feed, Search, uploads, drafts & Trash |
| [03-Features/AUTH_ACCOUNTS_AND_ROLES.md](./03-Features/AUTH_ACCOUNTS_AND_ROLES.md) | Auth, Google OAuth, cookies, roles & Portal bridge |
| [03-Features/MESSAGING_NOTIFICATIONS_AND_HEADER_UPDATE.md](./03-Features/MESSAGING_NOTIFICATIONS_AND_HEADER_UPDATE.md) | DMs, notifications, section bells & header menu |
| [03-Features/AVATAR_SYSTEM.md](./03-Features/AVATAR_SYSTEM.md) | Avatar Studio, Split/Fullscreen, border picker, Cloud Errls (`0086`) & sync |
| [03-Features/Border-FX-Experiments.md](./03-Features/Border-FX-Experiments.md) | Themes & UI, live FX preview, `Lock controls while scrolling`, Saved Styles, Border FX, Bubble Snake & Boombox |
| [03-Features/ADMIN_AND_MODERATION.md](./03-Features/ADMIN_AND_MODERATION.md) | Admin console, moderation, backups, audit & telemetry |
| [03-Features/RECENT_ACTIVITY_DISPLAY_AND_LOGGING.md](./03-Features/RECENT_ACTIVITY_DISPLAY_AND_LOGGING.md) | User activity log (`0078`) and display |
| [VIEW-COUNT-SYSTEM.md](./VIEW-COUNT-SYSTEM.md) | View tracking system |
| [Errl-Lore.md](./Errl-Lore.md) | Canonical Errl origin lore |
| [common-database-commands.md](./common-database-commands.md) | Common Wrangler / D1 commands |
| [02-Deployment/WORKER_CPU_LIMIT_ERROR_1102.md](./02-Deployment/WORKER_CPU_LIMIT_ERROR_1102.md) | Cloudflare Worker Error 1102 notes |
| [forum-texts/README.md](./forum-texts/README.md) | UI copy & tone guide |
