# Experimental Border FX & Theme Studio (Forum)

> **Status:** Live on `feat/account-ui-studio-overhaul` (zero DB migrations). **Defaults:** Rainbow (`0`) + Glow avatar frame + Forum backdrop/bubbles ON + Header Bubble Snake ON (`auto` head, `60m Fill`, `0.2×` speed) + **Border FX Off**.
> **Origin:** Border experiments adapted from the 7 standalone prototypes in `Border Examples/`.

## Architecture & Reusable Component

All Forum UI & FX controls live in the reusable **`src/components/ForumStyleControls.js`** (`mode="full"` in **Account Settings → Theme & UI Studio**; `mode="quick"` in the **Browse drawer** and ready for a future floating paintbrush modal), using shared presentation primitives in `src/components/CompactFxControls.js`:

- **Saved Styles (`src/lib/studioPresets.js`):** Users can save, apply, and delete named snapshots (`localStorage.errl_forum_studio_presets_v1`, event `errl:studio-presets-changed`) capturing color mode, neon accent, invert, avatar frame, border FX mode/options, header snake toggle, and Forum backdrop FX (capped at 20).
- **Default indicators (`.errl-default-dot`):** Tiny glowing cyan dots mark default choices (`Rainbow`, `Border Off`, `Glow`, `60m Fill`, and default toggles).
- **Reset:** Restores **Ambient with no border FX** (`Rainbow`, `Glow`, `Border Off`, `Header Bubble Snake ON` with `60m Fill` at `0.2×`, and removes `errl_forum_backdrop_fx_v1`).

1. **Experimental Border FX (Promoted up front, CSS-only — OFF by default)**
   - **Storage key:** `errl_forum_border_fx` (`'off' | 'diffraction' | 'jumper' | 'static' | 'snake-css'`)
   - **How it works:** `ForumBorderFxHost` sets `data-border-fx="<mode>"`, gradient color stops (`--border-fx-stops`), and animation play state (`--border-fx-play-state`) on `<html>` (keeping `conic-gradient(from var(--errl-border-angle), ...)` directly on the animated `::before` rules so angles animate smoothly in CSS), and listens for `errl:border-fx-changed` for instant live preview without page reload.
   - **Targeted surfaces:** `header::before`, `.card::before`, `.profile-card::before`, `.account-edit-card::before`, `.tabs-pill::before`, `.modal-content::before`, `.post-action-menu__popover::before`.
   - **Performance guardrail:** `.list-item` feed rows are intentionally excluded so scrolling long feeds stays fast. `static` generates a lightweight Safari-safe 48×48 canvas PNG noise tile (zero `<feTurbulence>`), and `jumper` updates `--border-fx-cx` / `--border-fx-cy` on `:root` on the configured Jump Timer instead of running per-card JS.
   - **UI:** Promoted `BorderFxChips` with animated border previews + inline **Play / Pause** directly in the main controls (in both full Studio and quick mode). In full mode, selecting an effect reveals a collapsible `Customize <Effect>` accordion right below with palette chips, sliders, and flat list-item toggles.

2. **Header Bubble Snake (Single-element SVG — ON by default, smooth tapering gradient)**
   - **Storage keys:** `errl_forum_header_snake` (unset = **ON by default**; `'0'` turns off), `errl_forum_border_fx_opts_v2`, and `sessionStorage.errl_header_snake_session_ms_v1` (persists active visible browsing time across Forum routes).
   - **Default head mode (`snakeHead: 'auto'`):** `layout.js` passes `isSignedIn`, `avatarUrl`, and `timeSpentMinutes` to `<ForumBorderFxHost />`. In `'auto'` mode, signed-in users with a custom avatar orbit their **Avatar**; guests or users without a custom avatar orbit the **Errl SVG**.
   - **Default motion & growth:** `snakeSpeed: 0.2` (calm default crawl; slider `0.05–5.0×`) and `snakeGrowthMode: 'session60m'` (fills the entire header over **60 active minutes**). Additional growth/fill options:
     - `60m Fill` (`session60m`) — active visible browsing session (`0`→`60m`).
     - `Site Time` (`siteTime`) — cumulative Forum `time_spent_minutes` + current session (`0`→`180m`).
     - `24h Clock` (`timeOfDay`) — ambient progress through the current day.
     - `60s Demo` (`hyper60s`) — fast 60-second fill & speed demo loop.
     - `Manual` (`manual`) — fixed `0–100%` fill slider (`0` = Solo head).
   - **Tapering gradient geometry:** Circles start near the avatar SVG size (`~8.2px` radius vs `9.5px` head badge) and taper smoothly down while overlapping tightly (minimum radius `>= spacing * 0.54`, capped at 210 circles per head) with gradual hue steps (`4.5°` per slot) and opacity fade so it reads as a continuous gradient snake. Preserves the 16px Safari-safe `viewBox` pad.

3. **Forum Backdrop & Bubbles (Forum-only — isolated from `errl.wtf`)**
   - **Module:** `src/lib/backdropFxPrefs.js`
   - **Storage key:** `localStorage.errl_forum_backdrop_fx_v1` — Forum edits **no longer** overwrite `errl_fx_v1` cookie or `localStorage.errl_portal_settings_v1`. `PortalBackdrop.js` reads `errl_forum_backdrop_fx_v1` first and only falls back to the Portal cookie/API if unset.
   - **Controls (Advanced accordion):** Flat toggle list (`Hue filter`, `Starfield`, `Cosmic vignette`, `Rising bubbles`), `Bubble interaction` dropdown (`Ambient Drift`, `Drag & Fling`, `Pop Bubbles`), and compact `Hue`, `Saturation`, `Bubble density`, `Rise speed` sliders.

4. **Boombox Audio Wave Border (Separate Errl Boombox Card + Floating Widget)**
   - **Storage keys:** `errl_boombox_enabled`, `errl_boombox_wave_border` (`'1'` or `'0'`), and `errl_boombox_wave_opts_v2` (shared via `src/components/boombox/storage.js` + `errl:boombox-wave-changed` event for bidirectional live sync).
   - **UI Location:** Separate **Errl Boombox** card in Account Settings left column **and** **Wave / Tune / Mic** buttons in `BoomboxWidget.js`. Mic capture (`AnalyserNode`) is strictly opt-in per session.

## Files Touched
- `src/components/ForumStyleControls.js` — reusable, modal-ready Forum UI & FX controls (`mode="full"` | `mode="quick"`)
- `src/lib/studioPresets.js` — user-saved named style presets (`errl_forum_studio_presets_v1`)
- `src/lib/backdropFxPrefs.js` — Forum-only backdrop preferences (`errl_forum_backdrop_fx_v1`)
- `src/components/PortalBackdrop.js` — prioritizes Forum-only backdrop prefs before Portal cookie/API fallback
- `src/components/ForumBorderFxHost.js` — default-OFF border FX, default-ON tapering gradient Bubble Snake (`0.2×`, `60m Fill`, `Site Time`, `24h Clock`, `60s Demo`, `Manual`)
- `src/lib/fxIntensityPresets.js` — `Ambient` updated to `borderFx: 'off'` (kept for backwards compatibility)
- `src/lib/auth.js` & `src/app/layout.js` — pass `isSignedIn`, `avatarUrl`, and `timeSpentMinutes` to `<ForumBorderFxHost />`
- `src/components/CompactFxControls.js` — `DefaultDot`, `StudioToggleRow`, default indicators on swatches/chips/pills/avatar frames
- `src/app/account/AccountSettings.js` — mounts `<ForumStyleControls user={user} mode="full" />` alongside Account, Notifications, Boombox, and Sign out
- `src/components/SiteHeader.js` — mounts `<ForumStyleControls user={user} mode="quick" />` in Browse drawer Style fold; header menu meta shows `Color · Border FX`
- `src/app/globals.css` — `.errl-default-dot`, `.errl-studio-list`, `.errl-studio-presets-bar`, `.errl-studio-quick`, `.errl-studio-notice`, Mode 2 Custom Neon parity

## Companion Portal Implementation (`errl-portal`)
All 5 effects (Diffraction, Gradient Jumper, Static Noise, Bubble Snake SVG, Audio Wave SVG) are also wired as an opt-in **Border FX (Experiment)** accordion inside the Errl Phone's **HUD** tab (`src/apps/landing/scripts/phone-border-fx.mjs`).
