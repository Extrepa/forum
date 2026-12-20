# 2026-12-20 Wrap-Up: Signed-Out Forum Flow, Self-Serve Reset, Google Auth & Bubble Blitz Studio Migration

## Summary
Audited and modernized the entire signed-out Errl Forum experience to match the current signed-in design language, relocated the deprecated header bubble-shooter Easter egg into Errl Studio, and added self-serve password reset plus Google OAuth 2.0 (PKCE) with an Errl username-picker step for new signups.

---

## 1. Signed-Out Forum Header & Mobile Drawer (`errl-portal-forum-docs`)
- **Unified header CSS** (`src/app/globals.css`): Removed `:not(.site-header--guest)` exclusions and legacy guest-only sizing overrides so desktop and mobile headers share the exact same 3-column grid, logo sizing, and title typography whether signed in or signed out.
- **Replaced disabled guest pills** (`src/components/SiteHeader.js`):
  - Removed the locked `Home`/`Feed` guest pills and deprecated drag-to-logo Easter egg state/overlay.
  - Added real desktop center nav for guests: `Home` + `Explore ▾` two-column popover (6 public Forum rooms + Errl Portal links + quick sign-in CTA).
  - Added clean desktop right actions: `Portal ↗` + `Create account` (on `/`) or `Sign in` with `?next=` bounce-back (on public subpages).
  - Enabled the Portal-matched mobile Browse drawer (`forum-mobile-nav-drawer`) for signed-out visitors with a guest welcome mini-card, Portal 2×2 grid (including expandable Studio with Bubble Blitz), Public Rooms, and Changelog.
- **Easter egg cleanup**: Removed dead Easter egg hooks from `src/components/NavLinks.js`, stripped unused `.header--easter-egg` / drag-ghost CSS from `src/app/globals.css`, and deleted `public/easter-eggs/`.

---

## 2. Signed-Out Home, Self-Serve Password Reset & Google OAuth (`errl-portal-forum-docs`)
- **Auth Card & UX** (`src/components/ClaimUsernameForm.js`, `src/app/globals.css`):
  - Added segmented `Sign in` / `Create account` tabs and fixed a bug where `?mode=signup` was overwritten back to `login` after `/api/auth/me` resolved.
  - Wired `errl:auth-mode` events so header/drawer CTAs switch modes and focus inputs smoothly on `/`.
  - Upgraded form attributes (`type="email"`, `type="tel"`, `autoComplete="current-password"` / `"new-password"`, `spellCheck={false}`, `enterKeyHint`, `aria-invalid`, `role="alert"`) and added **Show/Hide password** toggles.
  - Stacked the form first on mobile (`column-reverse`) while preserving the Errl lore + `.errl-depth` hover animation and adding a Create Account perks list.
- **Guest Pulse** (`src/app/page.js`): Added author username colors (`<Username />`) and made the `Sign in to jump in ↑` pill link to `#auth-panel`.
- **Database Migration** (`migrations/0082_auth_password_reset_and_google.sql`):
  - Added `users.google_sub` (unique index where not null).
  - Added `password_reset_tokens` (SHA-256 hashed, 30-min TTL, single-use).
  - Added `oauth_pending_signups` (SHA-256 hashed, 20-min TTL, stores pending Google signup until username is claimed).
- **Self-Serve Password Reset**:
  - `POST /api/auth/forgot-password` — accepts email or username and sends a 30-minute reset link via Resend (`src/lib/outboundNotifications.js`).
  - `POST /api/auth/reset-password` — validates token, updates password, and signs the user in.
- **Google OAuth 2.0 + PKCE + Errl Username Picker**:
  - `GET /api/auth/google` — initiates OAuth 2.0 + PKCE (`S256`) with CSRF `state` and `?next=` preservation.
  - `GET /api/auth/google/callback` — signs in existing users (matching `google_sub` or verified `email_norm`, auto-linking `google_sub`); redirects brand-new Google users to `/?google=choose-username`.
  - `GET /api/auth/google/status` & `POST /api/auth/google/complete` — powers the **"Pick your Errl username"** flow with the rotating retro username placeholders and live availability check. Uses a non-verifiable `'oauth_google_only'` sentinel in `password_hash` so Google-only users have full posting/commenting/liking permissions across all 40+ forum routes while still letting them optionally set a backup local password in Account settings (`change-password/route.js`).
  - Updated `src/lib/auth.js`, `src/app/layout.js`, `src/app/page.js`, and `src/app/api/auth/me/route.js` so Google-linked users are cleanly recognized.

### Google Cloud Console & Cloudflare Worker Status
- **Project**: `Errl-Portal` (`gen-lang-client-0933213056`)
- **OAuth Client**: `Errl Forum Web`
- **Client ID**: `1095002957253-s72nvrn4mru3kqa84are6gphk315k31n.apps.googleusercontent.com`
- **Authorized JavaScript origins**: `https://forum.errl.wtf`, `http://localhost:3000`
- **Authorized redirect URIs**: `https://forum.errl.wtf/api/auth/google/callback`, `http://localhost:3000/api/auth/google/callback`
- **Authorized domain**: `errl.wtf`
- **Remote D1 Migration**: `0082_auth_password_reset_and_google.sql` applied cleanly to `errl_forum_db` (`✅`).
- **Cloudflare Worker Secrets Verified**:
  - `EMAIL_FROM`, `RESEND_API_KEY`, `SITE_URL` — already set (self-serve password reset emails ready).
  - `GOOGLE_CLIENT_ID` — uploaded to `errl-portal-forum`.
  - `GOOGLE_CLIENT_SECRET` — uploaded to `errl-portal-forum`.
- **Google Auth Platform Audience**: Currently in **Testing** (0 test users). Add test emails under **Audience → Test users** or complete Branding URLs to click **Publish app** for public Production access.

---

## 3. Errl's Bubble Blitz in Errl Studio (`errl-portal`)
- Created `src/apps/static/pages/studio/bubble-blitz/index.html` using the official **Errl Face SVG** (`errl-face-2.svg`), automatic **Forum avatar** loading when signed in (with a `Ball: My Avatar` / `Ball: Errl Face` HUD toggle), Slingshot + Gravity Foam physics modes, and a **Former Forum Easter Egg** origin note.
- Created custom preview art (`src/shared/assets/studio/bubble-blitz-preview.svg`).
- Registered in `vite.config.ts`, `src/apps/static/content/studio-projects-content.mjs`, `src/apps/studio/src/app/pages/Studio.tsx`, `src/shared/scripts/portal-browse-drawer.mjs`, `src/shared/content/portal-changelog.mjs`, and Forum inline link-card embeds (`src/lib/markdown.js`).

---

## Verification
- `npm run build` in `errl-portal-forum-docs`: Passed (Next.js 15.5.9 production build, all 54 routes compiled).
- `npm run build` in `errl-portal`: Passed (Vite 7.3.1 production build including `studio/bubble-blitz/index.html`).
