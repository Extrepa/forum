# Forum Notes — 2026-12-25 (Account Studio v2: Simplified, Promoted Border FX, Saved Styles, Forum-Only Backdrop & Gradient Snake Fill)

Refined the **Theme & UI Studio** based on preview feedback: removed the confusing **Visual Intensity** grid and hardcoded **Theme Presets**, promoted **Border FX** right to the top, added user **Saved Styles**, extracted a reusable modal-ready **`ForumStyleControls`** component (powering both `/account` and the Browse drawer, ready for a future floating paintbrush modal), isolated **Forum Backdrop & Bubbles** from `errl.wtf`, upgraded the **Header Bubble Snake** into a smooth tapering gradient snake (`0.2×`, fills full header in 60 active minutes + `Site Time` & `24h Clock` modes), set **Reset** to Ambient with **no Border FX**, and added tiny default dot indicators.

---

## 1. Reusable `<ForumStyleControls />` (`src/components/ForumStyleControls.js`)

- Extracted all Forum UI & FX controls out of `AccountSettings.js` (~1,000 lines slimmed down) into a shared component supporting:
  - `mode="full"` — mounted inside **Account Settings → Theme & UI Studio**.
  - `mode="quick"` — mounted inside the **Browse drawer** Style section (ready to drop into a bottom-left paintbrush quick-edit modal).
- Syncs live across surfaces via `UiPrefsProvider`, `BORDER_FX_EVENT`, `errl:fx-changed`, `STUDIO_PRESETS_EVENT`, and `storage`.

## 2. Simplified Flow, Promoted Border FX & Saved Styles

- **Removed:** `Visual intensity` 4-up grid and hardcoded `THEME_STUDIO_PRESETS` tiles from Account Settings.
- **Added Saved Styles (`src/lib/studioPresets.js`):** Single compact row with dropdown (`Saved styles…`), `Save` (inline name input), and `Delete` storing full snapshots under `localStorage.errl_forum_studio_presets_v1` (capped at 20).
- **Promoted Border FX up front:** `BorderFxChips` (`Off ●`, `Diffraction`, `Jumper`, `Static`, `Neon Snake`) + inline **Play / Pause** now appear right below Color Mode. When an effect is active in full mode, a collapsible `Customize <Effect>` accordion appears immediately underneath with palette chips, sliders, and flat toggle rows.
- **Flat list toggles (`StudioToggleRow`):** `Invert colors (Light)`, `Forum backdrop & bubbles`, and `Header Bubble Snake` render as clean hairline-divided list rows instead of bulky boxes.
- **Basic dropdowns:** `Default landing page`, `Orbit head`, `Static target`, and `Bubble interaction` use crisp native `<select>` dropdowns.
- **Default indicators (`DefaultDot`):** Subtle glowing cyan dots (`●`) mark default options (`Rainbow`, `Border Off`, `Glow`, `60m Fill`, and default toggle rows), with a tiny `● Default` legend in the Studio header.
- **Reset:** Restores **Ambient with no border FX** (`Rainbow`, `Glow`, `Border Off`, `Header Bubble Snake ON`, `60m Fill` at `0.2×`, clears `errl_forum_backdrop_fx_v1`).

## 3. Forum-Only Backdrop & Bubbles Isolation (`src/lib/backdropFxPrefs.js`, `src/components/PortalBackdrop.js`)

- Forum backdrop controls now read/write **`localStorage.errl_forum_backdrop_fx_v1`** only — they **no longer overwrite** `errl.wtf`'s `errl_fx_v1` cookie or `localStorage.errl_portal_settings_v1`.
- `PortalBackdrop.js` checks `errl_forum_backdrop_fx_v1` first and falls back cleanly to the Portal cookie/API when unset.

## 4. Gradient Header Bubble Snake & Time-Based Fill (`src/components/ForumBorderFxHost.js`, `src/lib/auth.js`, `src/app/layout.js`)

- **Default Border FX:** Set back to `'off'` (`readBorderFx`, `AccountSettings`, `fxIntensityPresets`).
- **Default snake settings:** `snakeSpeed: 0.2` (range `0.05–5.0×`), `snakeGrowthMode: 'session60m'`, `snakeHead: 'auto'`.
- **Fill / growth modes:**
  - `60m Fill` (`session60m`, default) — active visible browsing persisted in `sessionStorage.errl_header_snake_session_ms_v1` fills the full header over 60 minutes.
  - `Site Time` (`siteTime`) — grows from cumulative `users.time_spent_minutes` (passed via `auth.js` + `layout.js`) + current session (full at 180 min).
  - `24h Clock` (`timeOfDay`) — reflects progress through the day.
  - `60s Demo` (`hyper60s`) — fast 60-second demo cycle.
  - `Manual` (`manual`) — fixed `0–100%` fill (`0` = Solo head).
- **Smooth tapering gradient geometry:** Bubbles start close to the avatar SVG head (`~8.2px` radius vs `9.5px` head badge), taper smoothly down (`>= spacing * 0.54` to stay continuously overlapping with zero bead gaps), step hues smoothly (`4.5°` per slot), and fade opacity from `0.95` → `0.28` (capped at 210 circles/head, keeping the 16px Safari-safe `viewBox` pad).

## 5. Verification

- Verified with `npm run lint` (`eslint .`) and `npm run build` (`57/57` pages).
- Zero DB migrations; `errl-portal/` remains clean and untouched.
- Changes live on branch `feat/account-ui-studio-overhaul`.


---

## 6. Follow-Up: Performance Overhaul & Draft-First Save / Leave-Page Guard

- **Preview bus (`src/lib/stylePreviewBus.js`):** In-memory override layer wired into `UiPrefsProvider`, `BoomboxPrefsProvider`, `BoomboxWidget`, `PortalBackdrop`, and `ForumBorderFxHost` so edits preview live without writing to `localStorage`, cookies, or the server.
- **Draft-first explicit Save:**
  - `ForumStyleControls.js` keeps `savedSnapshot` vs `draft`, renames the preset button to `+ Preset`, drops `aria-pressed` from label-toggling Play/Pause buttons, clears preview overrides on unmount, and shows a compact Save/Discard bar in `mode="quick"`.
  - `AccountSettings.js` converts Errl Boombox + Audio Wave Border to draft state, mounts a unified sticky bottom Save/Discard bar, and guards unsaved exits across `beforeunload`, in-app link clicks (capture phase), and tab switches (`AccountTabsClient.js` `guardRef`) with a native `<dialog>` modal (**Stay**, **Discard & leave**, **Save & leave**).
  - `SiteHeader.js` lazy-mounts quick `<ForumStyleControls mode="quick" />` only when the Browse drawer Style fold is open, and guards closing while dirty.
- **Performance optimizations:**
  - **Header Bubble Snake (`ForumBorderFxHost.js`):** Rewritten from 210–420 animated SVG `<circle>` DOM nodes + `feGaussianBlur` + `getPointAtLength()` to a single `<canvas>` trail (`MAX_TRAIL_CIRCLES_PER_HEAD = 160`), O(1) rounded-rect math, and 0–2 GPU-composited head badges (`translate3d`). Throttled to 30fps at calm speeds (`<= 0.5×`), cancels `requestAnimationFrame` when hidden (`visibilitychange`) or scrolled offscreen (`IntersectionObserver`), flushes `sessionStorage` every 10s, and memoizes Static Noise PNG tiles (max 12).
  - **Backdrop bubbles (`PortalBackdrop.js`):** Pre-renders 12 offscreen hue-bucket Fresnel sprites once instead of per-frame `createRadialGradient()` allocations, keeps the canvas mounted across slider changes (`[enabled, fx.rbEnabled]`), caps at ~40fps, early-exits `onPointerMove`, and cancels rAF when hidden.
  - **Boombox Wave (`BoomboxWidget.js`):** Caches perimeter points in `syncGeom()`, caps at ~30fps, and cancels rAF when hidden.
  - **CSS (`globals.css`):** Border chip preview animations run only on `.is-active` / `:hover` / `:focus-visible`, Static chip pulse uses compositor-only `opacity`, and removed idle `neonChase` animation on `.errl-studio-preview`.
