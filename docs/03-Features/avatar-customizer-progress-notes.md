# Avatar Customizer Progress Notes

Date: 2026-01-29
Branch: `feat/avatar-customizer`

## Current Status
- Build: `npm run build` passes (latest run completed successfully).
- UI/UX stable; this is a working checkpoint before QoL tweaks.

## Avatar Customizer Updates
- Scale/rotate controls simplified to +/- and left/right buttons.
- Outline thickness max increased to 15.
- Gradient fills now supported for outlines and fills.
- Glitter effect animated.
- Reset defaults updated: black face with white outlines; black eyes/mouth with white outlines.
- Action buttons (Random/Reset/Import/Save/Close) downsized and compacted.
- Hint text moved above action buttons.
- Scrollbars removed from the customizer panel (content now fits).
- Save/Close button styling now matches the Save/Cancel styling from profile edits.
- Import renamed to Accessories with “Coming Soon” text and disabled styling.
- Added image fill mode (supports GIFs) and gradient direction controls.
- Added glow intensity control row (when glow selected).
- Added mirror controls (flip/mirror) and kept button rows compact.
- Added neon rainbow palette (3 rows, 4 columns).
- Added question-mark help button (gray by default, glows on hover) with popover help text.
- Tooltip/hint now overlays canvas and auto-hides unless hovering empty canvas (or tapping on mobile); hides over bottom controls.
- Undo/redo hover glow added.
- Right-click on desktop / long-press on mobile opens settings; double-click/double-tap randomizes.
- Panel width behavior: settings panel stays fixed width on small viewports; canvas can scroll when needed.
- Removed extra nested box around the customizer so there’s a single rainbow outline.
- Save output viewBox tightened (no extra padding) to fix avatar centering; main + mini previews now centered.

## Account Profile Tab (Own Profile)
- Profile and Stats are separate cards; pink header underline removed.
- Avatar preview condensed (no large outer box when not editing).
- Mini preview displayed beside main avatar with label “Mini preview.”
- Three edit buttons: Edit Avatar / Edit Username / Edit Socials.
- Buttons aligned to their respective rows without resizing the card.
- Edit Avatar opens a full-width editor panel below the avatar row (no clipping).
- Edit Username opens only username + color controls.
- Edit Socials opens only socials editor.
- Username link disabled on account profile tab to avoid self-link.

## Public Profile Page (Viewing Others)
- Username label removed; now just avatar + username + socials.
- Profile/Stats presented as separate cards.
- Header underline removed.

## Notes
- All changes currently live only on `feat/avatar-customizer`.
- If needed, run `./deploy.sh --preview` for a preview deploy.
- Switched avatar previews back to `next/image` (unoptimized) after save centering fix.

## 2026-12-25 — Avatar Studio Layout & Edit Avatar Overhaul
Branch: `fix/forum-browse-drawer-pulse-parity` (commit `c4ff800`)

- **Dedicated `.avatar-studio*` grid layout (`src/app/globals.css`):** Detached from `.card` so global `.card` rules (`height: auto !important`, `overflow: visible !important`, `isolation: isolate`) no longer break fullscreen, scrolling, or stacking.
- **Topbar above stage:** Moved `⟲`, `⟳`, `Split`, `⤢ Full` / `✕ Exit`, and `?` into `.avatar-studio__topbar` above the SVG stage.
- **Corner mini preview (no text):** Moved the mini preview into `.avatar-studio__stage`'s bottom-right corner as a compact circular badge without the `"Mini preview"` text label so it never blocks the `Mouth` button or action bar.
- **Tap section to open Split:** Unified `isSplitOpen` + `selectedLayerId` state. Clicking or tapping any avatar section (SVG or pill) opens or switches Split instead of closing it; dragging eyes/mouth continues to work smoothly with mouse and touch while Split is open.
- **Mobile split window:** On `≤ 680px`, `.avatar-studio.is-split` uses a viewport-fitted stacked split (`height: min(80dvh, 640px)`) with a compact stage, region pills, scrollable inspector, and pinned action bar. Desktop and short landscape viewports keep the 2-column side-by-side split.
- **Portaled Fullscreen:** Fullscreen renders through `createPortal` into `document.body` (`.avatar-studio-portal`, `z-index: 14500`, safe-area padding) with body scroll lock and `Escape` order: Help → Split → Fullscreen.
- **6×2 palette grid & clean inspector:** Replaced the overlapping floating color wheel with a 6×2 swatch grid (spectrum picker in cell 12) and readable titles (`Face`, `Left Eye`, `Right Eye`, `Mouth`). Preserved `buildExportSvgPayload()` (`1024×1024`, gzip-capable) for `errl-design-sync.mjs` compatibility.
- **Edit Avatar tab & draft guard (`src/app/account/AccountTabsClient.js`):** Placed `<AvatarCustomizer />` directly beneath `.account-avatar-summary`, improved `Edit avatar` / `Close` contrast and tap target, added live draft preview + explicit Save / Discard for Avatar Border, accurate memoized dirty tracking (`saveRef`), and a native `<dialog>` unsaved-changes leave guard across `beforeunload`, links, tabs, subtabs, and closing the editor.

## 2026-12-25 — Avatar Border Color Picker & Account Footer Save Notice
Branch: `feat/account-save-bar-and-avatar-border-color` (commit `f81aad2`)

- **Unified bottom save confirmation:** Removed duplicate `"All settings saved."` (top of `AccountSettings.js`) and `"Settings saved."` (inside `ForumStyleControls.js` when `hideSaveBar` is true) banners, consolidating success/info/error feedback into the sticky bottom `.errl-account-footer` bar with `4.2s`/`3.2s` auto-clear and a **Dismiss** control.
- **Avatar border color picker (`Glow` / `Ring`):** Added a color selector inside `AvatarFramePicker` (`src/components/CompactFxControls.js`) with **Match username** (default, via `getUsernameColorHex` in `src/app/layout.js` and `UiPrefsProvider.js`), the 8 forum username swatches, and an optional custom color swatch stored under `localStorage` key `errl_avatar_frame_color_v1`.
- **Theme safety:** `--avatar-frame-color` applies strictly to avatar rings/glows (`.account-avatar-summary__frame`, `.errl-avatar-preview`, `.errl-studio-preview__avatar`, and site-wide `html[data-avatar-frame-mode="ring"|"glow"|"minimal"]` selectors); usernames remain strictly on the 8-color curated palette (+ Auto).
- **Draft & leave-guard parity:** Extended `AccountTabsClient.js` draft preview (`stylePreviewBus`), dirty tracking, Save/Discard, and unsaved-changes leave guard to cover `avatarFrameColor` alongside `avatarFrameMode`.
