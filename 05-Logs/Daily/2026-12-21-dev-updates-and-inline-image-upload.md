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

## 3. Verification & Deploy
- Verified `renderMarkdown()` renders `/api/media/inline/...` cleanly and strips `javascript:` image URLs.
- Ran `npm run lint` (0 errors), `npm run build` (55/55 routes), and `npm run build:cf` (OpenNext Cloudflare Worker bundle).
- Committed and deployed live to `https://forum.errl.wtf/`.
