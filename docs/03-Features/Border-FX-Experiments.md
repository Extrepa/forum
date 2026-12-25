# Experimental Border FX (Default: Diffraction On)

> **Status:** Border FX defaults to `diffraction` when `errl_forum_border_fx` is unset; users can switch to `off`, `jumper`, `static`, or `snake-css` in Account Settings. Stored in `localStorage`, zero DB migrations, zero changes to Rainbow / Mono / Custom Neon data.
> **Origin:** Adapted from the 7 standalone prototypes in `Border Examples/` (`diffraction-jump.html`, `gradient-jumper.html`, `static-border.html`, `neon-snake.html`, `bubble-snake.html`, `audio-viz.html`, `audio-viz-tool.html`).

## Architecture & Placement

To keep long Forum feeds smooth and avoid breaking existing theme modes (`ui_color_mode`), the border experiments, backdrop controls, and header orbit now live together in **Account Settings → Theme & UI Studio** (replacing the old "Visual Intensity & FX Packages" card and external Theme Lab link), while **Errl Boombox** lives in its own separate left-column card matching the same studio style (shared presentation components in `src/components/CompactFxControls.js`):

1. **Backdrop & Bubbles Studio (Built-in Theme Lab parity)**
   - **Module:** `src/lib/backdropFxPrefs.js`
   - **Storage / Cookie sync:** Mirrors `errl_fx_v1` cookie (`h, s, b, he, vg, st, rb, rbm, rbs, rbd, rba, rbw, rbat, rbrip, pr`) and `localStorage.errl_portal_settings_v1` (clearing `sessionStorage.errl_portal_fx_cache_v1` and dispatching `errl:fx-changed`) so changes stay 100% compatible with `errl.wtf` subpages (`portal-subpage-backdrop.mjs`).
   - **Theme Studio presets:** `Errl Rainbow`, `Calm Mono`, `Cyber Cyan`, `Ultraviolet`, `Acid Lime`, and `Sunset Ember` (with swatch example tiles in Account Settings) apply both Forum UI prefs (`POST /api/auth/ui-prefs`) and matching Backdrop FX together. `Invert colors (Light)` remains a separate toggle, so there is no duplicate inverted preset.
   - **Controls:** Toggle switches for `Hue filter`, `Starfield`, `Cosmic vignette`, and `Rising bubbles`; `Bubble interaction` segmented pills (`Ambient`, `Fling`, `Pop`; full labels in tooltips); and compact native stepped sliders (`StudioStepSlider`) for `Hue` (`0–360°`), `Saturation` (`0–200%`), `Bubble density`, and `Rise speed`.

2. **Experimental Border FX (Site-wide, CSS-only)**
   - **Storage key:** `errl_forum_border_fx` (`'off' | 'diffraction' | 'jumper' | 'static' | 'snake-css'`; unset defaults to `'diffraction'`)
   - **How it works:** `ForumBorderFxHost` sets `data-border-fx="<mode>"`, gradient color stops (`--border-fx-stops`), and animation play state (`--border-fx-play-state`) on `<html>` (keeping `conic-gradient(from var(--errl-border-angle), ...)` directly on the animated `::before` rules so angles animate smoothly in CSS), and listens for `errl:border-fx-changed` for instant live preview without page reload.
   - **Targeted surfaces:** `header::before`, `.card::before`, `.profile-card::before`, `.account-edit-card::before`, `.tabs-pill::before`, `.modal-content::before`, `.post-action-menu__popover::before`.
   - **Performance guardrail:** `.list-item` feed rows are intentionally excluded so scrolling long feeds stays fast. `static` generates a lightweight Safari-safe 48×48 canvas PNG noise tile (zero `<feTurbulence>`), and `jumper` updates `--border-fx-cx` / `--border-fx-cy` on `:root` on the configured Jump Timer instead of running per-card JS.
   - **Studio accordion UI:** Lives inside **Theme & UI Studio → Advanced Controls → Experimental Border FX** with visual border-preview tiles (`BorderFxChips`), inline **Play / Pause** button, palette example chips, segmented-target pills, toggle switches (`StudioCheckbox`), and compact native stepped sliders (`StudioStepSlider`).

3. **Header Orbit & Bubble Snake (Single-element SVG — ON by default)**
   - **Storage keys:** `errl_forum_header_snake` (unset = **ON by default**; `'0'` turns off) and `errl_forum_border_fx_opts_v2`
   - **Default head mode (`snakeHead: 'auto'`):** `layout.js` passes `isSignedIn` and `avatarUrl` to `<ForumBorderFxHost />`. In `'auto'` mode, signed-in users with a custom avatar orbit their **Avatar**; guests or users without a custom avatar orbit the **Errl SVG**. Explicit modes (`avatar`, `errl`, `both`, `bubbles`) can be chosen anytime from **Advanced Controls → Header Orbit & Bubble Snake**.
   - **How it works:** Attaches a single `pointer-events: none` SVG overlay (with a 16px expanded `viewBox` so heads & bubbles never clip in Safari) to `header.site-header` synced via `ResizeObserver` + `requestAnimationFrame` with orbiting rainbow bubbles. Supports `snakeCount: 0` (solo orbiting head with no bubble tail) and `snakeRailWidth: 0` (hidden stroke while preserving the SVG path for `getPointAtLength()`). Trail bubbles use tight spacing (`<= 5.8px`), emit world-anchored from `5.5px` behind the moving head center with smooth emergence/tail fade, and suppress pre-start dots so nothing appears behind the starting position before the head passes. Option changes, identity updates, and Play/Pause update the live SVG runtime in place without resetting the trail position.
   - **Studio controls:** All orbit controls live together in the first advanced accordion (**Advanced Controls → Header Orbit & Bubble Snake**): `Header Errl / Avatar` toggle switch, Play/Pause, orbit head segmented pills, compact native stepped sliders for `Trail` (`0–100`, `0` = Solo), `Speed` (`0.2–5.0×`), and `Rail` (`0–8px`, `0` = Off), plus `Auto Grow` and `Hyper Cycle (60s)` toggle switches. **Advanced order:** Header Orbit & Bubble Snake → Experimental Border FX → Backdrop & Bubbles Studio.

4. **Boombox Audio Wave Border (Separate Errl Boombox Card + Floating Widget)**
   - **Storage keys:** `errl_boombox_enabled`, `errl_boombox_wave_border` (`'1'` or `'0'`), and `errl_boombox_wave_opts_v2` (shared via `src/components/boombox/storage.js` + `errl:boombox-wave-changed` event for bidirectional live sync)
   - **UI Location:** Separate **Errl Boombox** card in Account Settings left column in a compact footprint (enable toggle switch + collapsible **Audio Wave Border** accordion with inline palette example chips for style, segmented pills for shape/band, compact Gain/Freq/Width sliders, and a `Pulse corners` toggle switch) **and** **Wave / Tune / Mic** buttons in the floating `BoomboxWidget.js` dragbar.
   - **How it works:** Draws a live perimeter waveform around `.errl-boombox__panel` using `ResizeObserver` + `requestAnimationFrame`. Mic capture (`AnalyserNode`) is strictly opt-in per session and never auto-persisted.

## Files Touched
- `src/components/ForumBorderFxHost.js` — global FX host, `readHeaderSnakeEnabled()`, default-ON `'auto'` header orbit, solo/hidden-rail support, live identity ref, and static/jumper hosts
- `src/lib/fxIntensityPresets.js` — `Still` / `Ambient` / `Pulse` / `Overdrive` tiers updated for default-ON header orbit
- `src/lib/backdropFxPrefs.js` — 6 Theme Studio presets (`Inverted Light` removed; invert toggle remains) and `errl_fx_v1` / `errl_portal_settings_v1` sync helpers
- `src/app/layout.js` — passes `isSignedIn` and `avatarUrl` to `<ForumBorderFxHost />`
- `src/app/account/page.js` — maps `?tab=settings` cleanly to the Account tab
- `src/app/account/AccountSettings.js` — unified **Theme & UI Studio** (with live identity/theme preview strip) + separate **Errl Boombox** card
- `src/components/CompactFxControls.js` — visual `FxTierPicker` intensity buttons, compact avatar/username `AvatarFramePicker`, `ThemePresetPicker`, `PaletteChips`, `SegmentedPills`, visual-preview `BorderFxChips`, toggle-switch `StudioCheckbox`, compact `StudioStepSlider`, and `StudioAccordion` primitives
- `src/components/SiteHeader.js` — Browse drawer Style link updated to `Theme & UI Studio →` (`/account?tab=settings`)
- `src/app/globals.css` — `@property --errl-border-angle`, `[data-border-fx="..."]`, `.errl-header-snake-svg`, Errl Portal-aligned `.errl-studio-*` / `.errl-boombox-card*` / `.errl-signout-card` styles, Mode 2 Custom Neon overrides, and `prefers-reduced-motion` guards
- `src/components/boombox/storage.js` & `src/components/boombox/BoomboxWidget.js` — shared wave border constants, bidirectional live sync event (`errl:boombox-wave-changed`), and optional Mic toggle

## Companion Portal Implementation (`errl-portal`)
All 5 effects (Diffraction, Gradient Jumper, Static Noise, Bubble Snake SVG, Audio Wave SVG) are also wired as an opt-in **Border FX (Experiment)** accordion inside the Errl Phone's **HUD** tab (`src/apps/landing/scripts/phone-border-fx.mjs`).
