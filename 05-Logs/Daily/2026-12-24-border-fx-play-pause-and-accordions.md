# Forum Notes — 2026-12-24 (Border FX Live Animations, Play/Pause & Attached Accordions)

Fixed frozen and non-responsive Border FX animations in `ForumBorderFxHost.js` and `globals.css`, added per-effect **Play / Pause** controls across all CSS Border FX modes and the Header Bubble Snake SVG, and replaced the detached `<details class="border-fx-tune">` drawers in **Account Settings → Visual Intensity & FX Packages** with attached accordion cards (`FxAccordionItem`) bound directly to each activating button.

---

## 1. Live Animation Fixes (`src/components/ForumBorderFxHost.js`, `src/app/globals.css`)

- **Diffraction & Gradient Jumper (`0deg` freeze):** Previously `--border-fx-bg` placed `conic-gradient(from var(--errl-border-angle), ...)` on `:root`, where `--errl-border-angle` was never animated, freezing the gradient at `0deg`. `ForumBorderFxHost` now sets only `--border-fx-stops` on `:root`, and `conic-gradient` / `repeating-conic-gradient` live directly on the animated `::before` selectors so `--errl-border-angle` spins live.
- **Gradient Jumper stops:** Added `JUMPER_PALETTE_COLORS` and `buildJumperStops(paletteKey, mirror, repeating)` (using a `120deg` period when repeating and mirroring the color sequence when enabled) so both **Mirror** and **Repeating Conic** visibly change the border. Also added **Reverse spin** (`jumpReverse`). Preserved the exported `JUMPER_PALETTES` object for backwards compatibility.
- **Static Noise:** Defaulted `staticAnimated` to `true` so noise animates immediately when enabled, fixed `opts.staticAnimSpeed ?? 30` so `0` is not coerced back to `30`, and wired `errlForumStaticShift` + `animation-play-state` onto `.errl-forum-static-crt`. Kept the lightweight Safari-safe 48×48 canvas PNG tile (zero `<feTurbulence>`).
- **Mode cleanup:** `clearVars()` now always runs before applying a mode (also clearing `--border-fx-stops`, `--border-fx-play-state`, `data-border-fx-repeat`, and `data-border-fx-paused`). When pausing inside Jumper with Quantum Jump enabled, `--border-fx-cx` / `--border-fx-cy` are preserved instead of snapping back to `50%`.
- **Header Bubble Snake (SVG):** Refactored the mount effect to depend only on `[headerSnake]` using `snakeOptsRef` and `syncSnakeRuntimeRef` so dragging sliders or toggling Play/Pause updates the SVG runtime in place without tearing down the `<svg>` or resetting `totalDist`. Preserved the 16px expanded `viewBox`, world-anchored wake, and `lastSpacing` cache invalidation; renders a static paused pose when paused or under `prefers-reduced-motion: reduce`.

## 2. Per-Effect Play / Pause Controls

- Added backwards-compatible keys to `DEFAULT_BORDER_FX_OPTS`: `diffPaused`, `jumpPaused`, `jumpReverse`, `cssSnakePaused`, `snakePaused` (all defaulting to `false`). Static Noise reuses `staticAnimated` directly as its Play/Pause state.
- `ForumBorderFxHost` sets `--border-fx-play-state` (`running` / `paused`) and `data-border-fx-paused="1"` on `<html>`.
- Every `[data-border-fx="..."]` rule and `.errl-forum-static-crt` rule places `animation-play-state: var(--border-fx-play-state, running)` after the `animation:` shorthand.

## 3. Attached Accordion Settings UI (`src/components/CompactFxControls.js`, `src/app/account/AccountSettings.js`, `src/app/globals.css`)

- Added presentational **`FxAccordionItem`** in `CompactFxControls.js` with inline **Play / Pause** pill (`▶ Play` / `⏸ Pause`), rotating chevron (`▾`), status badge (`Playing` / `Paused` / `On` / `Off`), and attached tuning panel directly underneath inside the same `.errl-fx-accordion` card. Active preview styles honor `prefers-reduced-motion` and pause via `.is-paused`.
- Replaced the two detached `<details className="border-fx-tune">` blocks and `<BorderFxChips>` in `AccountSettings.js` with attached `FxAccordionItem` cards for **Header Bubble Snake (SVG)** and **Experimental border FX** (`Off`, `Diffraction`, `Gradient Jumper`, `Static Noise`, `Neon Snake (CSS)`). Clicking an effect activates and expands it; clicking an already-active effect toggles its panel.
- Synced `AccountSettings.js` FX state to `BORDER_FX_EVENT`, `errl:fx-changed`, and `storage` events so Browse drawer tier changes stay reflected live.
- Preserved all existing exports (`BorderFxChips`, etc.) and `localStorage` keys (`errl_forum_border_fx`, `errl_forum_header_snake`, `errl_forum_border_fx_opts_v2`).

## 4. Docs & Hygiene

- Updated `docs/03-Features/Border-FX-Experiments.md` (replaced outdated `<feTurbulence>` note with 48×48 canvas PNG tile; documented Play/Pause, in-place SVG updates, and attached accordion panels).
- Merged duplicate `@media (max-width: 430px)` rules at the bottom of `src/app/globals.css`.
- Added `.agents/` to `errl-portal-forum-docs/.gitignore` (matching sibling `errl-portal/.gitignore`) so `deploy.sh` (`git add -A`) does not stage local agent hooks/skills.
- Updated `errl-portal-forum-docs/AGENTS.md` migration reference (`0079_add_user_names.sql` → `0084_portal_presets.sql`).

## 5. Branch, Migrations & Verification

- **Branch:** `feat/compact-visual-fx-settings` (3 commits ahead, 0 behind `main`).
- **Migrations:** None (zero DB/schema changes).
- **Checks:** `npm run lint` (`eslint .`), `npm run build`, and `npm run build:cf` all pass cleanly.
