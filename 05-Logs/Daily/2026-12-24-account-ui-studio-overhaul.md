# Forum Notes — 2026-12-24 (Account Settings Theme & UI Studio Overhaul)

> **2026-12-25 follow-up:** Studio dropdowns and rotary knobs were replaced with compact swatch tiles, palette chips, segmented pills, and native sliders; **Lore mode** was removed from Account Settings (provider/API support remains); and defaults are now **Rainbow + Ambient + Diffraction Border On + Glow avatar frame**. See `2026-12-25-account-studio-simplify-and-defaults.md`.

Overhauled `/account` into a compact, unified **Theme & UI Studio** that brings theme presets, color modes, backdrop/bubble FX, border FX, and header orbit controls together without leaving the page or scrolling through tall stacks of separate cards. Separated **Errl Boombox** into its own matching card, made the header **Errl / Avatar orbit** ON by default (`'auto'` head), replaced fake placeholder avatar tiles with real avatar + colored username previews, and aligned every new control with the canonical **Errl Portal** design system.

---

## 1. Unified Theme & UI Studio (`src/app/account/AccountSettings.js`, `src/components/CompactFxControls.js`, `src/lib/backdropFxPrefs.js`)

- Replaced the separate **Site & UI** card, **Visual Intensity & FX Packages** card, and external **Open Theme Lab ↗** button with a single right-column **Theme & UI Studio** card (`id="theme-studio"`), widening the desktop grid to `minmax(0, 0.85fr) minmax(0, 1.15fr)`.
- **Live Identity & Theme Preview Strip:** Renders active backdrop hue/stars/bubbles/vignette, border mode accent (`neonChase` rainbow rim in Rainbow mode, grayscale in Mono, custom accent in Neon), user's **real avatar** framed by `avatarFrameMode`, colored `@username`, role badge, mood/headline snippet, and active FX summary chips.
- **Basic Controls (always visible, compact):**
  - 4-stop **Visual Intensity stepping slider** (`Still` · `Ambient` · `Pulse` · `Overdrive`, showing `Custom mix` when individual controls diverge) + 1-line active caption.
  - **Theme Preset** dropdown (`Errl Rainbow`, `Calm Mono`, `Cyber Cyan`, `Ultraviolet`, `Acid Lime`, `Sunset Ember`, `Inverted Light`, `Custom`) applying both `POST /api/auth/ui-prefs` and matching Backdrop FX cookie/`localStorage` via `backdropFxPrefs.js`.
  - Inline **Color mode** swatches (`Rainbow` / `Mono` / `Neon`) + compact Neon hex/color bar when `Neon` is selected.
  - **2×2 checkboxes** (`Invert colors (Light)`, `Lore mode`, `Backdrop & bubbles`, `Header Errl / Avatar`).
  - **2 dropdowns** (`Default landing`, `Header orbit`).
  - Header **Reset** button restoring Rainbow defaults, `ring` avatar frame, default backdrop FX, default border FX options, and `Ambient` intensity.
- **Advanced Controls (3 native `<details>` accordions, closed by default):**
  - *Backdrop & Bubbles Studio*: checkboxes (`Hue filter`, `Starfield`, `Cosmic vignette`, `Rising bubbles`), interaction dropdown (`Ambient Drift`, `Drag & Fling`, `Pop Bubbles`), `Hue` (`0–360°`) & `Saturation` (`0–200%`) rotary knobs, `Bubble density` & `Rise speed` stepped sliders.
  - *Experimental Border FX*: mode dropdown (`Off`, `Diffraction`, `Gradient Jumper`, `Static Noise`, `Neon Snake (CSS)`) + inline **Play / Pause** button and effect-specific knobs, dropdowns, checkboxes, and timers.
  - *Header Orbit & Bubble Snake*: orbit head dropdown + **Play / Pause**, `Trail` (`0–100`, `0` = Solo) / `Speed` (`0.2–5.0×`) / `Rail` (`0–8px`, `0` = Off) rotary knobs, `Auto Grow` & `Hyper Cycle (60s)` checkboxes.
- **Reusable Studio Primitives (`src/components/CompactFxControls.js`):**
  - `StudioCheckbox` — accessible `appearance: none` checkbox with SVG checkmark mask and `:focus-visible` outline.
  - `StudioStepSlider` — native `<input type="range">` with Safari-safe JS `--slider-progress` fill, separate WebKit/Firefox pseudo-element rules, and optional clickable stop buttons.
  - `StudioKnob` — 270° SVG rotary dial (`role="slider"`) supporting pointer drag, mouse wheel, keyboard arrows / `PageUp` / `PageDown` / `Home` / `End`, and double-click reset.
  - `StudioAccordion` — native `<details>` / `<summary>` (no heading tags inside `<summary>`) with rotating chevron, status badge, and progressive-enhancement `::details-content` animation under `prefers-reduced-motion: no-preference`.

## 2. Real Avatar & Username Color Previews

- Updated `AvatarFramePicker` (`src/components/CompactFxControls.js`) to render the user's **real avatar** (`AvatarImage` with `ErrlFaceSvg` fallback) inside `Ring` (clipped cyan circle), `Glow` (unclipped drop-shadow), and `Minimal` (borderless) frames alongside their colored `<Username>` handle.
- Normalized user fields across both SSR (`getSessionUser` snake_case) and `/api/auth/me` (camelCase): `avatarSrc`, `preferredColorIndex`, `defaultLandingPage`, `moodText`, `moodEmoji`, and `headline`.

## 3. Default-ON Header Errl / Avatar Orbit (`src/components/ForumBorderFxHost.js`, `src/app/layout.js`, `src/lib/fxIntensityPresets.js`)

- Exported `readHeaderSnakeEnabled()` so the header orbit defaults **ON** when `errl_forum_header_snake` is unset (only `'0'` turns it off).
- Updated `DEFAULT_BORDER_FX_OPTS.snakeHead` to `'auto'`: orbits the signed-in user's real avatar when available, otherwise falls back to the Errl SVG head. Explicit modes (`avatar`, `errl`, `both`, `bubbles`) still override.
- Passed `isSignedIn` and `avatarUrl` from `src/app/layout.js` to `<ForumBorderFxHost />`; updated `syncRuntime` to rebuild heads cleanly if auth or avatar changes without tearing down the `<svg>`.
- Added support for `snakeCount === 0` (`Solo` orbiting head with no bubble tail) and `snakeRailWidth === 0` (`Off`, hiding the rail stroke while keeping `<path>` in the DOM for `getPointAtLength()`), preserving the 16px Safari-safe `viewBox` padding.
- Updated `FX_INTENSITY_TIERS` and `detectCurrentIntensityTier()` so `ambient`, `pulse`, and `overdrive` include the header orbit while `still` disables everything.

## 4. Separate Errl Boombox Card & Bidirectional Wave Sync (`src/app/account/AccountSettings.js`, `src/components/boombox/storage.js`, `src/components/boombox/BoomboxWidget.js`)

- Moved **Errl Boombox** out of Visual Intensity & FX into its own dedicated left-column card matching the new studio look (`errl-boombox-card`).
- Moved shared wave constants (`BOOMBOX_WAVE_KEY`, `BOOMBOX_WAVE_OPTS_KEY`, `BOOMBOX_WAVE_EVENT = 'errl:boombox-wave-changed'`, `DEFAULT_WAVE_OPTS`) and `readBoomboxWavePrefs()` / `saveBoomboxWavePrefs()` into `src/components/boombox/storage.js` so `AccountSettings` never statically imports the floating widget.
- Added a collapsible **Audio Wave Border** accordion inside the Boombox card (when enabled) with checkboxes (`Enable wave border`, `Pulse corners`), dropdowns (`Style`, `Shape`, `Band` + inline custom color input), and `Gain` / `Freq` / `Width` rotary knobs synced bidirectionally with `BoomboxWidget`.

## 5. Routing & Navigation Fixes

- **`src/app/account/page.js`:** Normalized `?tab=settings` → `'account'` so header mini-menu `"FX & Style"` and Browse drawer links open Account Settings cleanly.
- **`src/components/SiteHeader.js`:** Replaced the external `Open Theme Lab ↗` link in the Browse drawer Style fold with `Theme & UI Studio →` pointing to `/account?tab=settings`.

## 6. Errl Portal Look & Feel Alignment (`src/app/globals.css`)

- Replaced generic slate neutrals inside `.errl-studio-*`, `.errl-boombox-card*`, and `.errl-signout-card` with the canonical **Errl Design System** tokens (`--errl-bg: #02070a`, `--errl-bg-alt: #041017`, `--errl-surface: #071b25`, `--errl-border: #163a4a`, `--errl-text: #ecf9ff`, `--errl-muted: #8eb7c7`, `--errl-accent: #34e1ff`, `--errl-accent-2: #ff34f5`, `--errl-accent-3: #f5ffb7`, `--errl-accent-4: #00f5a0`).
- Applied **`Unbounded`** display font and soft cyan glow to `.errl-studio-title` and `.errl-boombox-card__title`.
- Added signature masked **`neonChase`** animated rainbow border rim on `.errl-studio-preview[data-preview-mode='0']` (honoring `prefers-reduced-motion: no-preference`).
- Styled sliders with cyan → magenta → mint active gradients, rotary knobs in recessed cosmic-teal bays with luminous glowing SVG arcs, custom gradient checkboxes, glowing cyan focus states, and cosmic-teal Boombox / Sign Out cards matching `BoomboxWidget.css`.
- Added `html[data-ui-color-mode="2"]` Custom Neon overrides so badges, active slider stops, checked checkboxes, open accordions, and the live preview strip adopt `var(--ui-border-color)`.

## 7. Storage Keys, Cookies, Events & Status

- **Preserved / reused keys & cookie (cross-site compatible with `errl-portal`):** `errl_fx_v1`, `errl_portal_settings_v1`, `errl_portal_fx_cache_v1`, `errl_fx_intensity_v1`, `errl_forum_portal_fx`, `errl_forum_border_fx`, `errl_forum_header_snake` (now default-ON when unset), `errl_forum_border_fx_opts_v2`, `errl_boombox_enabled`, `errl_boombox_wave_border`, `errl_boombox_wave_opts_v2`, `errl_avatar_frame_mode_v1`.
- **Events:** `errl:fx-changed`, `errl:border-fx-changed`, `errl:boombox-wave-changed` (new).
- **DB migrations:** None.
- **Branches:**
  - `errl-portal-forum-docs`: `feat/account-ui-studio-overhaul`
  - `errl-portal`: `main` (untouched — full cookie/storage parity preserved)
- **Verification:** `npm run lint` (`eslint .`) and `npm run build` (`57/57` static pages generated) pass cleanly.
- **Preview CORS fix:** Added `https://errl-portal-forum-preview.extrepatho.workers.dev` and `https://errl-portal-forum.extrepatho.workers.dev` to `ALLOWED_ORIGINS` in `src/lib/cors.js` so login, signup, `ui-prefs`, and cookie-authenticated POST routes work on the preview Worker origin (fixing `403 Origin not allowed.`).
