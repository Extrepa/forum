# Forum Ecosystem & Feed Polish Notes — 2026-12-10

Summary of changes shipped on `feat/ecosystem-upgrades` and merged to `main` for live `forum.errl.wtf` + `errl.wtf` integration:

## 1. Unified Errl Account & Cross-Subdomain Bridge
- Shared `.errl.wtf` cookie (`errl_forum_session`, `HttpOnly`, `SameSite=Lax`, `Secure`) in `src/lib/session.js`.
- Centralized CORS + CSRF origin guard in `src/lib/cors.js` (`https://errl.wtf`, `https://www.errl.wtf`, `https://forum.errl.wtf`, and local dev) applied across:
  - `/api/auth/me` (enriched with `profileMoodText`, `profileMoodEmoji`, `profileHeadline`, `unreadNotifications`, `usernameColorIndex`)
  - `/api/auth/login`, `/api/auth/logout`, `/api/auth/signup`, `/api/auth/ui-prefs`
  - `/api/notifications`, `/api/account/avatar`, `/api/account/profile-extras`, `/api/public/pulse`, and `avatars/*` in `/api/media/[...key]`
- Added safe `?next=` and `?mode=signup` return-URL handoff in `src/app/page.js` and `src/components/ClaimUsernameForm.js`.
- Expanded **Errl Portal** links (Home, Gallery, Studio, About, Vault) inside the Forum Library menu (`src/components/SiteHeader.js`).
- Added D1 migration `migrations/0080_portal_state.sql` (`user_portal_state`) and `/api/account/portal-state` (`GET`/`POST`) for Errl Phone presets and Rising Bubbles cloud sync.

## 2. Feed Visual Glitch Fix, Calm Motion & Faster D1 Loads
- Removed `backdrop-filter: blur(12px)` from `.card` in `src/app/globals.css` (preventing Safari/mobile blurred-layer tile tearing).
- Converted `.list-item` feed rows from 20 simultaneous animated masked `background-position` borders into calm static staggered neon gradient borders (`contain: layout style` + subtle hover/focus glow).
- Slowed global `neonChase`, footer tagline rainbow cycles, and `ForumLogo` hue drift to a gentle **20–30s** ambient pace.
- Halved per-type Feed query fetches (`limitPerType: 20 → 10`) and parallelized unread-status checks via `Promise.all` in `src/app/feed/page.js`.
