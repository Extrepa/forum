# Purpose

**Errl Forum** ([https://forum.errl.wtf/](https://forum.errl.wtf/)) is the community hub and backend service for **Errl** — hosting member accounts, 16 community rooms, direct/group messaging, notifications, Avatar Studio, Theme & Account Studio, and D1 cloud sync.

## 1-to-1 Ecosystem Connection

Errl Forum pairs 1-to-1 with **[Errl Portal](https://github.com/Extrepa/errl-portal)** ([https://errl.wtf/](https://errl.wtf/)):

- **Errl Forum (`forum.errl.wtf`)** handles accounts/SSO, community discussions, messaging, notifications, Avatar/Theme Studio, moderation, and D1 cloud state/preset sync.
- **Errl Portal (`errl.wtf`)** handles the interactive landing scene, Errl Phone visual control panel, Errl Designer, Gallery, Element Vault, Studio toys, and Errl lore archive.

## What's in the Forum

- **16 Community Rooms + Feed & Search** — Announcements, Timeline, Forum, Lobby, Events, Music, Projects, Devlog, Art, Nostalgia, Lore, Memories, Bugs, Rant, Shitposts, and Drip Nomads
- **Accounts, SSO & Roles** — claim-once + password, Google OAuth, password reset, `.errl.wtf` cross-subdomain cookies, and role-gated access
- **Messaging, Notifications & Section Bells** — split-pane DMs/group chats, separate header Messages & Notifications controls, and per-section alert bells
- **Theme & Account Studio, Border FX & Boombox** — draft-first live preview with unsaved-changes guard, Saved Styles, mood themes, Forum-isolated backdrop FX, opt-in Border FX, and Boombox audio wave widget
- **Avatar Studio & Portal Sync** — layered SVG avatar editor with Split/Fullscreen modes and two-way sync to Errl Designer & Errl Phone
- **Admin Console & Moderation** — dashboard, moderation queue, user delete/restore, backups, audit logs, and telemetry

## Architecture in one line

A Next.js 15 App Router application (React 18) deployed to Cloudflare Workers via OpenNext (`@opennextjs/cloudflare`), backed by Cloudflare D1 (SQLite) and R2 object storage.

## Rights & Permissions

Original artwork, the Errl character, avatar designs, lore, UI copy, and custom source code are **All Rights Reserved** — © Extrepa (Chriss). Please ask permission before copying, reusing, or redistributing any original material. See [LICENSE](LICENSE).

For current routes, status, and docs, see [docs/PROJECT_STATUS.md](docs/PROJECT_STATUS.md) and the [README](README.md).
