# Forum Notes — 2026-12-25 (Unified Account Save Bar & Avatar Border Color Picker)

Summary of changes on branch `feat/account-save-bar-and-avatar-border-color` (code commit `f81aad2`), replacing duplicate `/account` save banners with a single sticky footer confirmation and adding a color picker for avatar `Glow` / `Ring` frames with automatic username-color fallback.

---

## 1. Unified Bottom Save Confirmation on `/account` (`AccountSettings.js`, `ForumStyleControls.js`, `globals.css`)

- Removed the top-of-page `"All settings saved."` banner in **`src/app/account/AccountSettings.js`**.
- Suppressed duplicate inner `"Settings saved."` / discard notices in **`src/components/ForumStyleControls.js`** when `hideSaveBar` is enabled (embedded on `/account`). Quick-mode Browse drawer notices remain intact with `3.5s` auto-clear.
- Added `showAccountStatus` / `clearAccountStatus` in **`AccountSettings.js`** with auto-clear timers (`4.2s` success, `3.2s` info; errors stay visible until dismissed or resolved) and automatic clearing of non-error status as soon as new unsaved edits begin.
- Rendered status confirmation (success, info, and errors) directly inside the sticky bottom **`.errl-account-footer`** bar where the user clicks **Save changes**, keeping the same `68px` minimum height across idle, dirty, and feedback states with an icon badge, **Dismiss** button, and compact **Sign out** action.
- Surfaced save errors inline inside the dirty bar next to **Save changes** so failures stay visible in context.
- Routed contact info, password, notification prefs, Google link/unlink, and Settings save/discard notices through the unified footer helper.

## 2. Avatar Border (`Glow` / `Ring`) Color Picker (`CompactFxControls.js`, `AccountTabsClient.js`, `UiPrefsProvider.js`, `layout.js`, `globals.css`)

- Extended **`src/components/UiPrefsProvider.js`** with `avatarFrameColor` (persisted in `localStorage` under `errl_avatar_frame_color_v1`), `usernameColor`, and `effectiveAvatarFrameColor`, setting **`--avatar-frame-color`** on `document.documentElement`.
- Uses `Object.prototype.hasOwnProperty.call(preview, 'avatarFrameColor')` so live-previewing `null` (**Match username**) properly overrides a previously saved custom hex color.
- Passed `initialUsernameColor` from **`src/app/layout.js`** via `getUsernameColorHex(user.username, user.preferred_username_color_index ?? null)` so frames match the user's current username color (explicit choice or automatic hash color) on initial render.
- Updated **`refresh()`** in **`UiPrefsProvider.js`** to refresh `usernameColor` from `/api/auth/me`, and called `refreshUiPrefs()` in **`AccountTabsClient.js`** when username or username color changes save.
- Added a compact **Ring color / Glow color** bar inside **`AvatarFramePicker`** (`src/components/CompactFxControls.js`, shown for `Ring` and `Glow`, hidden for `Minimal`) containing:
  - **Match username** button (`null`, default),
  - the 8 curated forum username palette swatches (`USERNAME_COLOR_PALETTE`),
  - an optional custom `<input type="color">` swatch scoped strictly to `--avatar-frame-color` (never affecting page borders, card chrome, text contrast, or usernames).
- **Usernames remain strictly on the curated 8-color forum palette (+ Auto)** with no custom color picker.
- Wired draft preview, dirty tracking, Save/Discard, and leave-guard persistence for `avatarFrameColor` in **`src/app/account/AccountTabsClient.js`**, passing `--avatar-frame-color` to `.account-avatar-summary__previews` and `<AvatarFramePicker />`.
- Deduplicated **Edit Profile → Avatar** copy in **`src/app/account/AccountTabsClient.js`** (`Shown across the forum — edits preview live until you save.`, `Full & mini sizes`, `Open the editor to customize face, eyes, and mouth.`, `Border style`), removing the redundant bottom live-preview caption.
- Updated **`src/app/globals.css`** so `.account-avatar-summary__frame`, `.errl-avatar-preview`, `.errl-studio-preview__avatar`, and global `html[data-avatar-frame-mode="ring"|"glow"|"minimal"]` selectors (including `.header-user-mini__avatar*`) read `--avatar-frame-color`, replacing hardcoded cyan/pink drop-shadows.

## 3. Verification & Deploy Notes

- ESLint (`npm run lint`): passed (0 errors/warnings).
- Next.js build (`npm run build`) and OpenNext Worker build (`npm run build:cf`): passed (57 static pages generated).
- Preview deployed to `https://errl-portal-forum-preview.extrepatho.workers.dev` (Worker Version ID `d8b95fe8-fee0-4e32-b4e3-fed9e79d3432`).
- No D1 migrations added.
- Sibling repo `errl-portal/` remains clean on `main` and untouched.
- Production target: `https://forum.errl.wtf` (deployed from `main` after merging `feat/account-save-bar-and-avatar-border-color`).
