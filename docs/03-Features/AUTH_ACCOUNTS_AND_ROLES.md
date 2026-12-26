# Auth, Accounts, Roles & Portal Bridge

**Last updated:** 2026-12-25

Errl Forum owns identity, sessions, and cloud persistence for both `forum.errl.wtf` and `errl.wtf`.

---

## Authentication flows

- **Guest read access:** Visitors can browse public rooms and Forum Pulse without signing in.
- **Claim-once username + password:** Users claim a unique username with password protection and real-time availability checking (`/api/auth/signup`, `/api/auth/login`, `/api/auth/logout`, `/api/auth/username-availability`).
- **Google OAuth 2.0:** Optional Sign-In / link / unlink flows (`/api/auth/google`, `/api/auth/google/callback`, `/api/auth/google/complete`, `/api/auth/google/status`, `/api/auth/google/unlink`) backed by migration `0082_auth_password_reset_and_google.sql`.
- **Self-serve password reset & changes:** `/api/auth/forgot-password`, `/api/auth/reset-password`, `/api/auth/change-password`.
- **Contact & preferences:** `/api/auth/set-email`, `/api/auth/set-phone`, `/api/auth/landing-pref`, `/api/auth/notification-prefs`, `/api/auth/ui-prefs`.

---

## Sessions, cookies & CORS

- **Session layer:** `src/lib/session.js`, `src/lib/auth.js`, `src/lib/passwords.js`, `src/lib/authTokens.js`.
- **Cross-subdomain access:** Cookie sessions and `src/lib/cors.js` allow `errl.wtf` (and local dev ports `http://127.0.0.1:5174` / `localhost:5174` / `:3000`) to read session state and call shared APIs safely.
- **Account & Profile controls:** `/account` exposes tabbed editing (`AccountTabsClient.js`), username color customization (8-color curated palette + Auto), social links, mood/headline, song player, profile gallery, and guestbook.

---

## Roles & visibility

Managed via `src/lib/roles.js` and `src/lib/visibility.js`:
- **Guest** — read public surfaces; prompted to sign in for posting/messaging.
- **Driplet** (`user`) — post, reply, customize avatar/themes, use direct & group messaging.
- **Drip Nomad** (`drip_nomad`) — access to the `/nomads` room and its notifications.
- **Drip Guardian** (`mod`) — moderator role with elevated community permissions.
- **Drip Warden** (`admin`) — full moderation console, user management, trash restore/purge, and site settings.

All role badges, pills, headers, popovers, and role pickers pull display labels and colors from `roleDisplayLabel`, `roleDisplayPluralLabel`, and `roleColorVar` in `src/lib/roles.js`.

---

## Portal (`errl.wtf`) bridge endpoints

| Endpoint | Purpose |
|----------|---------|
| `GET /api/auth/me` | Shared identity check for Portal header, Browse Hub, and Errl Phone |
| `GET/POST /api/auth/ui-prefs` | Sync UI/theme preferences (`errl_ui_prefs_v1`) |
| `GET /api/public/pulse` | Live Forum activity pulse displayed on Portal pages |
| `GET/POST /api/account/portal-state` | D1 backup/restore of Errl Phone state (`0080_portal_state.sql`) |
| `GET/POST/DELETE /api/portal/presets` | Saved Portal scene presets in D1 (`0084_portal_presets.sql`), plus admin-only Global Site Default (`kind: 'site_default'`, slug `__site_default__`, 32 KB cap, returned as `siteDefault` on `GET`) |
| `POST /api/account/avatar` | Two-way Errl Designer ↔ Forum Avatar SVG sync |

See also: [PROJECT_STATUS.md](../PROJECT_STATUS.md), [FORUM_MAP.md](../FORUM_MAP.md).
