# Forum Notes — 2026-12-21 (Development Update Drafts, Showcase Screenshots & Inline Drag-and-Drop Image Upload)

Consolidated all post-Update #10 Portal & Forum history into ready-to-post drafts, captured a 10-shot 2× Retina live showcase pack, and added email-style drag-and-drop & clipboard-paste inline image uploads across every Forum editor.

---

## 1. Development Update Catch-Up Drafts & Showcase Pack
Saved under `05-Logs/Development/drafts-2026-12-21/`:
- **Option B (Chosen active path):**
  - `option-b-post-11-user-highlights.md` — Update #11 covering user-facing highlights across both `errl.wtf` and `forum.errl.wtf` with inline screenshot callouts.
  - `option-b-post-12-under-the-hood-and-experiments.md` — Update #12 covering D1/Smart Placement performance, auth/security, migrations `0067`–`0081`, and experiments rolled back/archived (Metaball nav, Arrival gate, Math Lab, Shape Madness, Boombox, WebGL opt-in).
- **Option A (Reference alternate split):** `option-a-post-11-forum-and-ecosystem.md` & `option-a-post-12-portal-studio-and-experiments.md`.
- **Saved for later:** `road-to-public-release.md` and `announcement-visual-showcase.md`, plus `README-COMPARE-OPTIONS.md`.
- **Showcase screenshots (`screenshots/` + `screenshots/INDEX.md`):** 10 live 2× Retina captures across desktop and mobile (`errl.wtf` Errl Phone Play/Advanced/mobile, Studio Hub, Browse drawer, Bubble Blitz, 7-band About page, and `forum.errl.wtf` Guest Home, `/devlog` scrollable previews, and mobile Browse drawer).

---

## 2. Email-Style Drag-and-Drop & Paste Inline Image Upload

### Upload API (`src/app/api/media/upload/route.js`)
- Added `POST /api/media/upload` with `rejectDisallowedOrigin(request)` CSRF protection, `getSessionUser()` auth check, `isImageUploadsEnabled(db)` + `canUploadImages(user, env)` permission checks, and `isAllowedImage(file)` (`image/*`, max 5 MB).
- Uploads to Cloudflare R2 (`UPLOADS`) under `inline/<uuid>-<filename>` with preserved `contentType` and returns `{ ok: true, key, url: '/api/media/' + key }` (served via existing `GET /api/media/[...key]`).

### Editor Integration (`src/components/MentionableTextarea.js`)
- Added drag-and-drop (`onDragEnter`/`onDragOver`/`onDragLeave`/`onDrop`) and clipboard paste (`onPaste`) image handling (enabled by default via `allowImageDrop = true`) across all post, edit, reply, comment, and DM editors.
- Displays a neon-cyan `"Drop image to upload & insert"` overlay while dragging files over the textarea.
- Inserts an immediate `![Uploading ...](...)` placeholder at the cursor so typing can continue uninterrupted, replaces it with `![alt](/api/media/inline/...)` on upload completion, and surfaces dismissible inline errors on failure.

### Safe Markdown Rendering & Styling (`src/lib/markdown.js`, `src/app/globals.css`)
- Enabled `<img>` in `renderMarkdown()` (`sanitize-html`) strictly for `/api/media/` and `https://` URLs (stripping unsafe schemes like `javascript:` or `data:`), automatically injecting `loading="lazy"` and `class="post-inline-image"`.
- Added `.post-inline-image`, `.post-body-scrollable .post-inline-image` (max-height `220px` inside compact previews), `.textarea-drop-overlay`, `.textarea-upload-status`, and `.textarea-upload-error` styles.

---

## 3. Post Composer Audit, Write/Arrange Image Manager & Button Placement Rework

### Visual Image Preview, Reordering & Removal (`src/components/ComposerBody.js`, `src/lib/inlineImages.js`)
- Built a shared `ComposerBody` editor used across `DevLogForm`, `PostForm`, `GenericPostForm`, and `PostEditForm` (replacing duplicated toolbar/body markup).
- Added a **Write / Arrange** mode toggle:
  - **Write mode:** Markdown textarea + formatting toolbar (with a new `+ Image` picker button alongside drag-and-drop & paste), collapsed `Import a Markdown file…` drawer, and sticky submit button that pauses while images finish uploading.
  - **Arrange mode:** Splits the Markdown body into ordered text and image-thumbnail blocks (preserving fenced code blocks intact). Supports `⠿` drag-and-drop reordering, `↑` / `↓` move buttons, per-gap `+ Text` / `+ Image` insert bars, editable alt text, and `×` remove buttons, syncing cleanly back to the underlying Markdown `body` textarea.
- Added `CoverImageField` (`src/components/CoverImageField.js`) with a live thumbnail preview, `Remove` button, and helper text clarifying cover image vs. inline body images.
- Fixed React controlled-input sync in `src/lib/formatting.js` (`setNativeValue`) and `src/components/MarkdownUploader.js` so toolbar formatting and `.md` file imports reliably update React state.
- Added `data-snapshot-ignore="true"` support in `CreatePostModal.js` so Arrange-mode inputs don't trigger false unsaved-changes prompts, and eliminated the 3 pre-existing `react-hooks/exhaustive-deps` lint warnings in `MentionableTextarea.js`.

### Section `Show hidden` & `New Post` Button Rework (`NewPostModalButton.js`, `ShowHiddenToggleButton.js`, `GlobalNewPostButton.js`)
- Updated `NewPostModalButton` default `inHeader = false` so section-specific buttons (`+ New Development Post`, `+ New Announcement`, `+ Add Event`, etc.) render directly inside `.section-intro__actions` right beside `Show hidden` (`[Show hidden] [+ New Development Post]`) with matching `34px` pill styling.
- Kept the global **`+ New Post`** button visible in the top `SiteHeader` on every section page, and updated `GlobalNewPostButton` to auto-preselect the active section from `usePathname()` while still allowing posting to any other section.

---

## 4. Verification & Deploy
- Verified `parseBodyBlocks` / `serializeBlocks` round-trip, code-fence preservation, reordering, and image removal via unit test.
- Verified drag-drop upload, toolbar `+ Image` picker, Arrange mode reorder/remove/insert, bold toolbar state sync, and modal layout via headless Playwright against local Next.js dev server.
- Verified `renderMarkdown()` renders `/api/media/inline/...` cleanly and strips `javascript:` image URLs.
- Ran a desktop (`1280×860`) + mobile (`390×844`) visual QA pass and flattened nested borders/shadows:
  - Removed outer `.composer-arrange` wrapper box, inner textarea borders, and image borders to eliminate bubble-within-bubble nesting.
  - Replaced the native `Choose File` bar in `CoverImageField` with a compact single-row `+ Choose image` trigger.
  - Removed idle glow shadows on `.formatting-toolbar` buttons, hid the Write toolbar while in Arrange mode, removed the sticky `.composer-actions` overlap bar, fixed mobile `.composer-block__text` min-height, and kept `Show hidden` + `+ New Development Post` side-by-side on mobile.
- Compact layout & admin-gating polish:
  - Moved `+ Import .md` to the top row opposite `+ Cover image` (`composer-file-row`) across `DevLogForm`, `PostForm`, `GenericPostForm`, and `PostEditForm` so the entire modal fits on one screen on both desktop and mobile.
  - Replaced the `DevLogForm` quick-update checkbox row with a compact `+ Template` pill beside `Body` (opposite `[Write | Arrange]`), and aligned hover/active/focus highlights with Errl Forum neon cyan/violet/pink accents.
  - Audited admin-only controls across all section pages and gated `New Announcement` on `/announcements` strictly behind `isAdmin` (matching `/devlog`).
  - Upgraded `MusicPostForm.js` and `ProjectForm.js` to the same compact `ComposerBody` + `CoverImageField` setup (now 100% of Forum post types share the unified compact layout), hid section `+ New Post` buttons for signed-out guests across all section pages, and updated `canCreate` to accept Google Sign-In accounts (`user.password_hash || user.google_sub`).
  - Added live **Preview** tab (`[Write | Arrange | Preview]` backed by `POST /api/markdown/preview` using the exact server `renderMarkdown()` pipeline, displaying cover image, title, and rendered `.post-body`) and per-section **Save / Auto-Save / Restore / Discard Draft** (`src/lib/postDrafts.js`, `localStorage`-backed and auto-cleared on submit) across all post composers.
  - Uploaded all 10 showcase screenshots to Cloudflare R2 (`inline/dev-update-2026-12-21/*`) and baked the live `/api/media/inline/...` URLs directly into `option-b-post-11-user-highlights.md`, `option-b-post-12-under-the-hood-and-experiments.md`, and `announcement-visual-showcase.md`.
  - Upgraded `+ Import .md` and editor drag-and-drop to support 1-drop `.md` + multi-image bundles: auto-fills the `Title` input from a leading `# Title` line, uploads any accompanying screenshots to R2, and replaces matching filename references (`![alt](.../file.png)` or `> **[Attach: `.../file.png`]**`) in-place automatically.
  - Sized inline post images cleanly for reading (`max-height: 280px` on post pages, `180px` in category previews) and added a global click-to-expand `PostImageLightbox` (`src/components/PostImageLightbox.js`) mounted in `layout.js`.
- Ran `npm run lint` (0 errors, 0 warnings), `npm run build` (55/55 routes), and `npm run build:cf` (OpenNext Cloudflare Worker bundle).

---

## 5. Homepage Latest Posts 24-Hour Activity Window
- **Intent:** When multiple posts are published or active within 24 hours (e.g., Development Updates #11 and #12 posted back-to-back), expand the signed-in homepage hero preview from 1 post up to 3 posts. Automatically drop posts off as they grow older than 24 hours unless they receive new activity (replies/comments), and fall back to showing the single most recent post when nothing has happened in the last 24 hours.
- **Selection Logic (`src/lib/homeLatestPosts.js`):**
  - Added `selectHomeLatestPosts(activities, nowMs, { windowMs: 24h, maxRecent: 3 })` to deduplicate posts by `href` across all visible sections, track each post's latest activity timestamp/type/author, keep up to 3 posts active within 24 hours (ordered by latest activity), and fall back to 1 latest post when none fall within the 24-hour window.
- **Homepage Data Wiring (`src/app/page.js`):**
  - Retained the unsliced per-section post and reply/comment lists (`sectionRecentAll`) alongside the 3-item `sectionRecentLists` used by `Explore Sections` (no extra D1 queries), and passed resolved `latestPosts` (with `timeAgo`, `authorColorIndex`, and `activityAuthorColorIndex`) into `HomeWelcomeHero`.
- **UI & Styling (`src/components/HomeWelcomeHero.js`, `src/app/globals.css`):**
  - Kept the single-post layout unchanged when 1 post is shown, while adding `Latest Posts` header + `{n} in 24h` badge (and `+{n} more` when collapsed) and a compact stacked list with per-row section badges, new reply/comment activity notes, timestamps, and `Open post →` links when 2–3 posts are active.
- **Verification:** Passed unit assertions for all 24-hour window, cap-at-3, activity-bump, fallback-to-1, and cross-section deduplication cases; verified `npm run lint`, `npm run build`, and `npm run build:cf`.

---

## 6. Admin-Only `Show hidden` Fade-Out & 30-Day Trash Retention System
- **`Show hidden` button polish (`src/lib/hiddenCount.js`, `src/components/ShowHiddenToggleButton.js`, `src/app/globals.css`, all 11 section pages):**
  - Confirmed `ShowHiddenToggleButton` is strictly admin-only across all 11 section pages.
  - Added `getSectionHiddenCount(db, sectionKey)` (runs only for admins; 0 queries for members/guests) and faded/disabled the button (`opacity: 0.36`, desaturated, `"No hidden posts in this section"` tooltip) when a section has 0 hidden posts, while lighting up as `Show hidden (N)` whenever hidden posts exist.
  - Fixed `await searchParams` handling in `bugs-rant`, `nomads`, `events`, and `shitposts` so `?showHidden=1` works reliably on Next.js 15.
- **30-Day Trash System (`migrations/0083_trash_retention_and_dm_soft_delete.sql`, `src/lib/trash.js`, `/api/admin/trash/{restore,purge}`, `/admin` → Trash tab):**
  - Added `is_deleted` and `deleted_at` columns to `dm_conversations` (plus `deleted_at` to `dm_messages`) and switched `DELETE /api/messages/conversations/[id]` from immediate hard-delete to 30-day soft-delete, filtering out deleted conversations across DM list, read, reply, and create routes.
  - Added a dedicated **`Trash`** tab in `/admin` (`AdminConsole.js`) surfacing soft-deleted **Posts**, **Comments & Replies**, and **DM Conversations** with days remaining until auto-purge, **Restore**, **Delete permanently**, and **Purge expired (>30d)** actions.
  - Enabled automatic opportunistic purging of trashed items older than 30 days on `/admin` load via `purgeExpiredTrash(db)`.

---

## 7. Quick-Link Deep-Edit, Guest Mood Copy & Neon Section Badges
- **Profile / Avatar / Mood quick-link auto-edit (`HomeWelcomeHero.js`, `src/app/account/page.js`, `AccountTabsClient.js`):**
  - Wired `Avatar` (`/account?tab=profile&subtab=avatar&edit=1`) and `Mood` / `Set a mood` (`/account?tab=profile&subtab=mood&edit=1`) to open directly with their respective editors already active (`autoEdit` prop initializing/syncing `isEditingAvatar` and `isEditingExtras`).
- **Guest homepage `"Live inside the Errl Forum"` polish (`src/app/page.js`, `src/app/globals.css`):**
  - Updated the guest mood vital chip from `username: ✨ Sparkly` to natural context copy (`username is feeling ✨ Sparkly`, or `username's mood: ✨` when emoji-only).
  - Updated `.guest-pulse-badge` to match the neon pink/magenta `.home-recent-preview__section-badge` pill styling from the signed-in homepage hero.
