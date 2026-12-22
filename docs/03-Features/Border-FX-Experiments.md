# Experimental Border FX (Opt-In Features)

> **Status:** Opt-in experiment (off by default, stored in `localStorage`, zero DB migrations, zero changes to Rainbow / Mono / Custom Neon defaults).
> **Origin:** Adapted from the 7 standalone prototypes in `Border Examples/` (`diffraction-jump.html`, `gradient-jumper.html`, `static-border.html`, `neon-snake.html`, `bubble-snake.html`, `audio-viz.html`, `audio-viz-tool.html`).

## Architecture & Placement

To keep long Forum feeds smooth and avoid breaking existing theme modes (`ui_color_mode`), the border experiments are split by rendering weight and placed in **Account Settings → Additional Features (Opt-in experiments)**:

1. **Experimental Border FX (Site-wide, CSS-only)**
   - **Storage key:** `errl_forum_border_fx` (`'off' | 'diffraction' | 'jumper' | 'static' | 'snake-css'`)
   - **How it works:** `ForumBorderFxHost` sets `data-border-fx="<mode>"` on `<html>` and listens for `errl:border-fx-changed` for instant live preview without page reload.
   - **Targeted surfaces:** `header::before`, `.card::before`, `.profile-card::before`, `.account-edit-card::before`, `.tabs-pill::before`, `.modal-content::before`, `.post-action-menu__popover::before`.
   - **Performance guardrail:** `.list-item` feed rows are intentionally excluded so scrolling long feeds stays fast. `static` mounts a single shared SVG `<feTurbulence>` filter throttled to ~110ms, and `jumper` updates two `:root` CSS variables (`--border-fx-cx`, `--border-fx-cy`) every 2.4s instead of running per-card JS.

2. **Header Bubble Snake (Single-element SVG)**
   - **Storage key:** `errl_forum_header_snake` (`'1'` or `'0'`)
   - **How it works:** Attaches a single `pointer-events: none` SVG overlay to `header.site-header` synced via `ResizeObserver` + `requestAnimationFrame` with 24 orbiting rainbow bubbles.

3. **Boombox Audio Wave Border (Single-element SVG)**
   - **Storage key:** `errl_boombox_wave_border` (`'1'` or `'0'`)
   - **UI Location:** **Wave** and optional **Mic** buttons in the floating Errl Boombox dragbar (`BoomboxWidget.js`).
   - **How it works:** Draws a live perimeter waveform around `.errl-boombox__panel` using `ResizeObserver` + `requestAnimationFrame`. Runs in simulated wave mode by default; mic capture (`AnalyserNode`) is strictly opt-in per session and never auto-persisted.

## Files Touched
- `src/components/ForumBorderFxHost.js` — global opt-in host, shared static filter, jumper timer, and header bubble snake
- `src/app/layout.js` — mounts `<ForumBorderFxHost />`
- `src/app/globals.css` — `@property --errl-border-angle`, `[data-border-fx="..."]` rules, `.errl-header-snake-svg`, and `prefers-reduced-motion` guards
- `src/app/account/AccountSettings.js` — opt-in controls under **Additional Features**
- `src/components/boombox/BoomboxWidget.js` & `src/components/boombox/BoomboxWidget.css` — Boombox Audio Wave border & optional Mic toggle

## Companion Portal Implementation (`errl-portal`)
All 5 effects (Diffraction, Gradient Jumper, Static Noise, Bubble Snake SVG, Audio Wave SVG) are also wired as an opt-in **Border FX (Experiment)** accordion inside the Errl Phone's **HUD** tab (`src/apps/landing/scripts/phone-border-fx.mjs`).
