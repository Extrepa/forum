# Experimental Border FX & Theme Studio (Forum)

> **Status:** Live on `main` (zero DB migrations). **Defaults:** Rainbow (`0`) + Glow avatar frame + Forum backdrop/bubbles ON + **Header Bubble Snake Off** (when enabled: `auto` head, `60m Fill`, `0.2×` speed) + **Border FX Off**.
> **Origin:** Border experiments adapted from the 7 standalone prototypes in `Border Examples/`.

## Architecture & Reusable Component

All Forum UI & FX controls live in the reusable **`src/components/ForumStyleControls.js`** (`mode="full"` in **Account Settings → Theme & UI Studio**; `mode="quick"` lazy-mounted in the **Browse drawer** and ready for a future floating paintbrush modal), using shared presentation primitives in `src/components/CompactFxControls.js`:

- **Draft-first live preview (`src/lib/stylePreviewBus.js`):** Edits update in-memory preview overrides only — **nothing is saved to `localStorage` or the server until you click Save changes** (or **Save** inside the quick drawer). Leaving `/account` with unsaved Studio/Boombox edits triggers a native `<dialog>` confirmation modal (**Stay**, **Discard & leave**, **Save & leave**), plus `beforeunload` for tab closes/reloads and tab-switch guarding inside `AccountTabsClient`. Unmounting clears preview overrides automatically.
- **Saved Styles (`src/lib/studioPresets.js`):** Users can save (`+ Preset`), apply (as draft preview), and delete named snapshots (`localStorage.errl_forum_studio_presets_v1`, event `errl:studio-presets-changed`) capturing color mode, neon accent, invert, avatar frame, border FX mode/options, header snake toggle, and Forum backdrop FX (capped at 20).
- **Default indicators (`.errl-default-dot`):** Tiny glowing cyan dots mark default choices (`Rainbow`, `Border Off`, `Glow`, `60m Fill`, and default toggles).
- **Reset:** Previews **Ambient with no border FX** (`Rainbow`, `Glow`, `Border Off`, `Header Bubble Snake Off`, and default backdrop) until saved or discarded.

1. **Experimental Border FX (Promoted up front, CSS-only — OFF by default)**
   - **Storage key:** `errl_forum_border_fx` (`'off' | 'diffraction' | 'jumper' | 'static' | 'snake-css'`)
   - **How it works:** `ForumBorderFxHost` sets `data-border-fx="<mode>"`, gradient color stops (`--border-fx-stops`), and animation play state (`--border-fx-play-state`) on `<html>` (keeping `conic-gradient(from var(--errl-border-angle), ...)` directly on the animated `::before` rules so angles animate smoothly in CSS), and listens for `errl:border-fx-changed` for instant live preview without page reload.
   - **Targeted surfaces:** `header::before`, `.card::before`, `.profile-card::before`, `.account-edit-card::before`, `.tabs-pill::before`, `.modal-content::before`, `.post-action-menu__popover::before`.
   - **Performance guardrail:** `.list-item` feed rows are intentionally excluded so scrolling long feeds stays fast. `static` caches its Safari-safe 48×48 canvas PNG noise tile (max 12 entries, zero `<feTurbulence>`), border chip previews only animate on `.is-active` / `:hover` / `:focus-visible`, and `jumper` updates `--border-fx-cx` / `--border-fx-cy` on `:root` on the configured Jump Timer instead of running per-card JS.
   - **UI:** Promoted `BorderFxChips` with border previews + inline **Play / Pause** directly in the main controls (in both full Studio and quick mode). In full mode, selecting an effect reveals a collapsible `Customize <Effect>` accordion right below with palette chips, sliders, and flat list-item toggles.

2. **Header Bubble Snake (Opt-in Canvas trail + CSS rail + GPU-composited head badge — OFF by default)**
   - **Storage keys:** `errl_forum_header_snake` (unset = **OFF by default**; `'1'` opts in), `errl_forum_border_fx_opts_v2`, and `sessionStorage.errl_header_snake_session_ms_v1` (persists active visible browsing time across Forum routes, flushed only on `visibilitychange` when hidden, `pagehide`, and unmount — never inside the animation loop).
   - **Default head mode (`snakeHead: 'auto'`):** `layout.js` passes `isSignedIn`, `avatarUrl`, and `timeSpentMinutes` to `<ForumBorderFxHost />`. In `'auto'` mode, signed-in users with a custom avatar orbit their **Avatar**; guests or users without a custom avatar orbit the **Errl SVG**.
   - **Default motion & growth:** `snakeSpeed: 0.2` (calm default crawl; slider `0.05–5.0×`) and `snakeGrowthMode: 'session60m'` (fills the entire header over **60 active minutes**). Additional growth/fill options:
     - `60m Fill` (`session60m`) — active visible browsing session (`0`→`60m`).
     - `Site Time` (`siteTime`) — cumulative Forum `time_spent_minutes` + current session (`0`→`180m`).
     - `24h Clock` (`timeOfDay`) — ambient progress through the current day.
     - `60s Demo` (`hyper60s`) — fast 60-second fill & speed demo loop.
     - `Manual` (`manual`) — fixed `0–100%` fill slider (`0` = Solo head).
   - **Canvas geometry & performance:** Initializes OFF (`useState(false)`) so disabled users mount zero DOM/canvas/observers/timers. When opted in: uses a single `<canvas>` trail (`MAX_TRAIL_CIRCLES_PER_HEAD = 48`), precomputed `HUE_FILLS` + `globalAlpha`, a `1×` DPR cap, a CSS `.errl-header-snake-rail` border instead of per-frame canvas stroking, decoupled session time tracking + cached fill/trail metrics (refreshed every 5s for time modes, 250ms for `hyper60s`, never on `manual`), O(1) rounded-rect perimeter math (`sampleRoundedRect`), rAF-debounced `ResizeObserver`, and 0–2 CSS-glowing head badges moved via `transform: translate3d(...)`. Frames are timer-paced (~15fps at calm speeds `<= 0.5×` / ~25fps when faster), paused during active scrolling (resuming 150ms after scroll stops), and cancelled when the tab is hidden (`visibilitychange` / `pagehide`).

3. **Forum Backdrop & Bubbles (Forum-only — isolated from `errl.wtf`)**
   - **Module:** `src/lib/backdropFxPrefs.js`
   - **Storage key:** `localStorage.errl_forum_backdrop_fx_v1` — Forum edits **no longer** overwrite `errl_fx_v1` cookie or `localStorage.errl_portal_settings_v1`. `PortalBackdrop.js` reads `errl_forum_backdrop_fx_v1` first and only falls back to the Portal cookie/API if unset.
   - **Controls (Advanced accordion):** Flat toggle list (`Hue filter`, `Starfield`, `Cosmic vignette`, `Rising bubbles`), `Bubble interaction` dropdown (`Ambient Drift`, `Drag & Fling`, `Pop Bubbles`), and compact `Hue`, `Saturation`, `Bubble density`, `Rise speed` sliders.

4. **Boombox Audio Wave Border (Separate Errl Boombox Card + Floating Widget)**
   - **Storage keys:** `errl_boombox_enabled`, `errl_boombox_wave_border` (`'1'` or `'0'`), and `errl_boombox_wave_opts_v2` (shared via `src/components/boombox/storage.js` + `errl:boombox-wave-changed` event for bidirectional live sync).
   - **UI Location:** Separate **Errl Boombox** card in Account Settings left column **and** **Wave / Tune / Mic** buttons in `BoomboxWidget.js`. Mic capture (`AnalyserNode`) is strictly opt-in per session.

## Files Touched
- `src/lib/stylePreviewBus.js` — in-memory live preview overrides (never persists until explicit Save)
- `src/components/ForumStyleControls.js` — reusable, draft-first Forum UI & FX controls (`mode="full"` | `mode="quick"`)
- `src/lib/studioPresets.js` — user-saved named style presets (`errl_forum_studio_presets_v1`)
- `src/lib/backdropFxPrefs.js` — Forum-only backdrop preferences (`errl_forum_backdrop_fx_v1`)
- `src/components/PortalBackdrop.js` — sprite-cached Fresnel bubble canvas (12 offscreen hue buckets, `1×` DPR cap, ~24fps timer-paced loop, pauses on scroll and when hidden, reads preview bus)
- `src/components/ForumBorderFxHost.js` — default-OFF border FX, memoized static noise tiles, default-OFF opt-in canvas Bubble Snake (`0.2×`, CSS static rail, decoupled session timing, cached metrics, `1×` DPR cap, 48-circle cap, timer-paced 15–25fps, pauses on scroll/hidden, reads preview bus)
- `src/components/UiPrefsProvider.js` & `src/components/BoomboxPrefsProvider.js` — apply in-memory preview overrides without mutating saved state
- `src/components/boombox/BoomboxWidget.js` — cached perimeter geometry, ~30fps cap, pauses rAF when hidden, reads preview bus
- `src/lib/fxIntensityPresets.js` — `Ambient` updated to `borderFx: 'off'` (kept for backwards compatibility)
- `src/lib/auth.js` & `src/app/layout.js` — pass `isSignedIn`, `avatarUrl`, and `timeSpentMinutes` to `<ForumBorderFxHost />`
- `src/components/CompactFxControls.js` — `DefaultDot`, `StudioToggleRow`, default indicators on swatches/chips/pills/avatar frames
- `src/app/account/AccountSettings.js` & `AccountTabsClient.js` — draft-first Boombox + Studio, sticky Save/Discard bar, and 3-path unsaved-changes leave-page guard (native `<dialog>`, link capture, `beforeunload`, tab switch)
- `src/components/SiteHeader.js` — lazy-mounts `<ForumStyleControls user={user} mode="quick" />` only when Browse drawer Style fold is open, with unsaved close guard
- `src/app/globals.css` — canvas snake head/layer styles, sticky save bar, native leave dialog, idle animation cleanup (active/hover/focus chips, compositor-only Static pulse)

## Companion Portal Implementation (`errl-portal`)
All 5 effects (Diffraction, Gradient Jumper, Static Noise, Bubble Snake SVG, Audio Wave SVG) are also wired as an opt-in **Border FX (Experiment)** accordion inside the Errl Phone's **HUD** tab on [Extrepa/errl-portal](https://github.com/Extrepa/errl-portal) (`src/apps/landing/scripts/phone-border-fx.mjs`).
