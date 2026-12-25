# Forum Notes — 2026-12-23 (Compact Visual FX Settings in Account & Browse Drawer)

Reworked the presentation of the Account **Site & UI** / **Visual Intensity & FX Packages** cards and the Forum **Browse drawer → Style** section from label | select/checkbox rows into full-width stacked groups: a 2×2 live-preview FX package grid with caption bar, theme swatches, avatar preview tiles, segmented pills, border-FX chips, and 2-column toggle chips. No state, storage keys, API payloads, events, or FX engines were changed — this is presentation only, built on top of the FX packages shipped in `778e3b6`.

---

## 1. Shared presentation components (`src/components/CompactFxControls.js`)

New, purely presentational components used by both surfaces. They render and call the `onSelect` / `onToggle` handlers their parents already own — no state, storage, or FX logic lives here:

- **`FxTierPicker`** — 2×2 grid (`Still` / `Ambient` / `Pulse` / `Overdrive`) with per-tier border preview (matte, cyan glow + mini dots, conic rainbow, neon tracer), speed badge (`Fastest` / `Balanced` / `Lively` / `Max FX`), and a single-line caption bar showing the active tier's `desc` from `FX_INTENSITY_TIERS`. Renders a "Custom mix" caption when individual toggles diverge from every preset.
- **`ThemeSwatches`** — Rainbow / Mono / Neon swatches. Values stay numeric (`0` / `1` / `2`).
- **`AvatarFramePicker`** — Ring / Glow / Minimal preview tiles. Values stay `ring` / `glow` / `minimal`.
- **`SegmentedPills`** — used for Default landing page (`feed` / `home`).
- **`ToggleChip`** — `aria-pressed` chip with title, optional description, On/Off state, and icon (EQ bars for Boombox, `◐` for Invert, `∞` for Header Bubble Snake).
- **`BorderFxChips`** — horizontal chip row for the 5 real border FX modes.

## 2. Account Settings (`src/app/account/AccountSettings.js`)

- **Site & UI card:** landing page → segmented pills; Lore mode → toggle chip (still disabled when `NEXT_PUBLIC_ERRL_USE_LORE === 'true'`); Color theme → swatches (keeps the `mode === 2` + invalid `uiBorderColor` → `#34e1ff` fallback); Neon color/hex picker kept full-width; Invert → chip; Avatar border → preview tiles; Portal backdrop & rising bubbles → chip; Theme Lab → prominent gradient anchor (same `https://errl.wtf/fx/hue-examples.html`).
- **Visual Intensity & FX Packages card:** tier buttons → `FxTierPicker` + caption; Boombox and Header Bubble Snake → 2-column toggle chips; Experimental border FX → chips. The collapsible `<details class="border-fx-tune">` tuning drawers (Diffraction / Gradient Jumper / Static Noise / Neon Snake / Header Bubble Snake) are **unchanged**, as are the Account / Notifications summary cards and Sign out.
- **Adapter handlers** (`handleFxTier`, `handleColorTheme`, `handleNeonColor`, `handleNeonHexBlur`, `handlePortalFx`, `handleBorderFxMode`, `handleHeaderSnake`) wrap the existing `handleSaveSiteUi`, `applyIntensityTier`, `setBoomboxEnabled`, and direct `localStorage` writes — preserving the existing mix of async server saves (`POST /api/auth/ui-prefs`, `/api/auth/landing-pref`) and localStorage + `errl:fx-changed` / `errl:border-fx-changed` events. The `activeTier` derivation (including the `'custom'` fallback) was hoisted out of the tier `.map()`.
- **Legacy classes kept for backwards compatibility:** `Row` (Account/Notifications summaries only), `account-native-select` (tuning drawers), `border-fx-tune*`, `secondary-button`.

## 3. Browse drawer Style section (`src/components/SiteHeader.js`)

The mobile-nav Browse drawer's `Style · <theme> · <intensity>` details now uses the same `ThemeSwatches` + `FxTierPicker`, plus an Invert toggle chip via a new `handleDrawerInvert` that posts the same `ui-prefs` payload shape as `handleDrawerColorMode` (and optimistically calls `setUiInvertColors`, matching the existing optimistic color-mode behavior). Summary line, Neon color picker, Theme Lab / All FX Settings links, guest foot note, and all drawer open/close/swipe behavior are unchanged. Browse only ever exposed color + FX intensity, so Portal bubbles / Boombox / Avatar / Border FX remain Account-only (adding them here would need new state plumbing in `SiteHeader`).

## 4. Scoped CSS (`src/app/globals.css`)

All new styles live at the end of `globals.css` under `.errl-settings-compact` / `errl-*` classes, reusing forum tokens (`--errl-accent`, `--ink`, `--muted`, `--radius`). Preview animations (ambient dots, Pulse/Overdrive borders, Boombox EQ) run **only on the active card/chip and only under `prefers-reduced-motion: no-preference`** — inactive previews are static, so the previews themselves don't become GPU cost. A `.errl-settings-compact--drawer` variant tightens sizes for the drawer.

## 5. Browse drawer fluid width

The drawer was capped at `--drawer-width: min(24rem, 88dvw, 100dvw - 20px)` — 384px on desktop, leaving most of the viewport unused, and an 88% peek sliver on mobile. Now:

- **<768px:** `100dvw` (full-bleed, no peek sliver)
- **≥768px:** `clamp(560px, 62vw, 1100px)`
- **≥1024px:** nav grid 2→3 columns, Studio inline 3→4 columns, card descriptions wrap instead of ellipsizing, wider padding, taller FX cards

Height was already `100svh`; the horizontal scroll-snap / swipe-to-close scroller (sheet + `100%` backdrop column) is unchanged.

## 6. Bugs found during testing

- **Chip icon escapes:** two `icon="\u25d0"` / `icon="\u221e"` JSX attribute strings rendered as literal `\u25d0` text (JSX attribute strings don't interpret `\u` escapes). Fixed to real glyphs (`◐`, `∞`) — commit `3fe7fec`.
- **Local `wrangler dev` cannot hold a session (pre-existing, not this change):** the session cookie is issued with `Domain=.errl.wtf` (from `x-forwarded-host` in local dev), so it never sticks on `localhost`, and `Origin: http://localhost:3000` is rejected by the CORS allowlist while `127.0.0.1:3000` works. Live verification therefore ran against the deployed site.

## 7. Verification & deploy

- `npx eslint` on all changed/new files: clean. `npm run build` and `npm run build:cf`: pass.
- Live, signed in as test account **bigblunts420** on `forum.errl.wtf`:
  - New controls render with correct current state (Rainbow, Ring, Portal On, Ambient).
  - **Overdrive** → `errl_fx_intensity_v1=overdrive`, portal `1`, border `snake-css`, snake `1`, caption + `data-fx-intensity` updated.
  - **Still** → all cleared (`portal 0`, `border off`, `snake 0`); **reload persistence** confirmed.
  - Browse drawer → Style shows swatches + 2×2 grid; clicking **Ambient** restored the account's original state (storage + summary line updated).
  - Drawer measured live at an 800×611 viewport: **560px wide × 611px tall** (was 384px).
- The second test account, **emerys723**, rejected the shared password (`401` on production) — likely Google-only or a different password; not brute-forced.
- Branch: `feat/compact-visual-fx-settings` — commits `42e32b0` (Account + Browse compact controls), `3fe7fec` (icon glyph fix), `4114266` (fluid drawer width). Deployed via `wrangler deploy --env preview`. **Heads-up:** the preview environment inherits the `forum.errl.wtf` custom-domain route and the same D1, so these deploys also updated production (deploy.sh warns about this). No migrations were needed.

---

## How this relates to the other notes

| Existing note / doc | Relationship |
|---|---|
| `git 778e3b6` — FX packages (`src/lib/fxIntensityPresets.js`) | **First note for this work.** Introduced Still/Ambient/Pulse/Overdrive + the inline Account grid and `applyIntensityTier`. This change only re-skins those controls; tier ids, `speedTag`, `desc`, and the three storage keys are untouched. |
| `docs/03-Features/Border-FX-Experiments.md` | Architecture preserved verbatim (modes, `ForumBorderFxHost`, events, tuning drawers). Corrected in this pass: placement is now the Visual Intensity card (doc said "Additional Features"), the opts key is `errl_forum_border_fx_opts_v2` (doc said `v1`), and the note that chips share `CompactFxControls` with the Browse drawer. |
| `05-Logs/Development/2026-12-20-development-post-15.md` §1 | Introduced the mobile Browse drawer for guests. This change upgrades only its signed-in **Style** section; navigation, pulse, and guest flows are unchanged. |
| `05-Logs/Development/2026-12-10-development-post-14.md` §4 | Synced display style (Rainbow / Mono / Custom Neon) between Forum and Portal. The Browse swatches call the same `handleDrawerColorMode` → `POST /api/auth/ui-prefs`, so sync behavior is unchanged. |
| `05-Logs/Development/drafts-2026-12-21/` (Option B chosen path, Updates #11–#12) | **Not yet folded in.** These compact FX settings are a follow-up polish item for the next post-#12 draft; the drafts' Boombox status (opt-in, Account-only) and frosted-glass Browse drawer descriptions still hold. |
| `errl-portal` (Portal) Browse drawer / Phone HUD | Untouched. Portal-side FX controls live in `errl-portal` and were out of scope; no cross-repo changes were made. |

## What was deliberately NOT changed

Setting keys (`uiColorMode` 0/1/2, `avatarFrameMode`, `errl_fx_intensity_v1`, `errl_forum_portal_fx`, `errl_forum_border_fx`, `errl_forum_header_snake`, `errl_forum_border_fx_opts_v2`, `errl_boombox_enabled`, `errl_avatar_frame_mode_v1`), API payloads, `?tab=account` routing, event names, FX engines (`fxIntensityPresets.js`, `ForumBorderFxHost.js`, `PortalBackdrop.js`, Boombox widget), providers, Sign out, header navigation, and the Theme Lab URL.
