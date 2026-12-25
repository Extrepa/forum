# Forum Notes — 2026-12-25 (Avatar Studio Overhaul & Browse Pulse Parity)

Summary of changes on branch `fix/forum-browse-drawer-pulse-parity` (`4cdbed4` → `c4ff800`), covering Browse drawer pulse parity, Account Settings layout polish, the responsive Avatar Studio overhaul, and Edit Avatar draft-save / leave-guard protections.

---

## 1. Browse Drawer Pulse Parity & Layering (`4cdbed4`, `ca5bdf9`)

- Aligned **`ForumBrowsePulse.js`** and **`SiteHeader.js`** Browse drawer pulse sections with `errl.wtf` (`errl-portal`).
- Fixed drawer and **`UserPopover.js`** layering/z-index behavior.
- Optimized the header bubble snake loop in **`ForumBorderFxHost.js`**.
- Updated **`docs/03-Features/Border-FX-Experiments.md`** and **`src/lib/usernameColor.js`**.

## 2. Account Settings & Studio Layout (`4f2a6a1`, `2a81daa`)

- Moved Studio presets and **Sign Out** into the unified bottom Save / Sign-Out bar inside **`AccountSettings.js`** and **`ForumStyleControls.js`**.
- Separated the **Default landing page** preference from the Studio block.
- Relocated the **Avatar border & username preview** picker (`AvatarFramePicker`) into **Edit Profile → Avatar** (`AccountTabsClient.js`).

## 3. Avatar Studio Overhaul (`c4ff800`)

- **Dedicated `.avatar-studio*` CSS (`src/app/globals.css`):** Detached the customizer from `.card` so global `.card` rules (`height: auto !important`, `overflow: visible !important`, `isolation: isolate`) no longer break fullscreen, scrolling, or stacking.
- **Top toolbar above stage:** Separated Undo (`⟲`), Redo (`⟳`), `Split`, `⤢ Full` / `✕ Exit`, and `?` help controls into `.avatar-studio__topbar` above the SVG stage so nothing overlaps the avatar.
- **Corner mini preview (no text label):** Moved the mini preview inside `.avatar-studio__stage`'s bottom-right corner as a compact circular badge without the `"Mini preview"` label, clearing the `Mouth` pill and action buttons.
- **Unified Split & selection state (`src/components/AvatarCustomizer.js`):**
  - Replaced separate floating/docked `contextMenu` + `isSideBySide` state with `isSplitOpen`, `isFullscreen`, and `selectedLayerId`.
  - Tapping/clicking any avatar section (`Face`, `L Eye`, `R Eye`, `Mouth`) on the SVG or any region pill now **opens Split** (or switches Split to that section) instead of closing it.
  - Dragging eyes/mouth works smoothly with mouse or touch while Split is open, using movement thresholds (`4px` mouse / `6px` touch) and synthetic-mouse guards.
  - Clicking empty stage background toggles the hint only and never closes Split.
- **Responsive desktop & mobile Split:**
  - Desktop (`> 680px`): 2-column side-by-side workspace (`minmax(0, 1fr) 268px`, `290px` in fullscreen).
  - Mobile (`≤ 680px`): Viewport-fitted stacked split (`height: min(80dvh, 640px)`) with compact stage + region pills above a scrollable inspector and pinned action bar instead of pushing controls below the fold.
  - Short landscape mobile (`max-width: 900px` and `max-height: 540px`): Keeps the 2-column side-by-side split.
- **Portaled Fullscreen mode:** Renders via `createPortal` into `document.body` (`.avatar-studio-portal`, `z-index: 14500`, safe-area padding), locks `document.body.style.overflow`, and handles `Escape` in order: Help → Split → Fullscreen.
- **Inspector polish & export compatibility:**
  - Replaced the overlapping floating color wheel with a clean 6×2 palette grid (spectrum picker in slot 12) and readable titles (`Face`, `Left Eye`, `Right Eye`, `Mouth`).
  - Preserved `INITIAL_LAYERS` and extracted `buildExportSvgPayload()` so `SAVE CHANGES` and `Ctrl/Cmd+S` emit the exact same `1024×1024` gzip-capable SVG format expected by `errl-design-sync.mjs`.

## 4. Edit Avatar Tab & Unsaved-Changes Guard (`c4ff800`)

- Placed `<AvatarCustomizer />` directly beneath `.account-avatar-summary` (above the Avatar Border picker).
- Improved `Edit avatar` / `Close` button contrast and touch target (`padding: 8px 16px`, `minHeight: 34px`), and trimmed the verbose performance note from the summary card.
- Added **live draft preview + explicit Save / Discard** for Avatar Border using `stylePreviewBus` (`setStylePreview` / `clearStylePreview`).
- Memoized `normalizedInitialLayers` and `initialLayersJson` for accurate dirty tracking, wired `saveRef` into `AvatarCustomizer`, and added a native `<dialog>` unsaved-changes leave guard across `beforeunload`, in-app link clicks, top-level tabs, profile subtabs, and closing the avatar editor.

## 5. Verification

- ESLint (`npm run lint`): passed (0 errors/warnings).
- Next.js build (`npm run build`) and OpenNext Worker build (`npm run build:cf`): verified prior to preview deploy.
- No D1 migrations added.
- Sibling repo `errl-portal/` remains clean on `main` and untouched.
- Preview target: `https://errl-portal-forum-preview.extrepatho.workers.dev` (`[env.preview]` has `routes = []`, `workers_dev = true`).
