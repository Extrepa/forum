# Admin Console, Moderation & Telemetry

**Last updated:** 2026-12-25

Administrative and operational tools live under `/admin` and `/api/admin/**`, restricted to Admin role accounts (with `ADMIN_RESET_TOKEN` protecting destructive reset operations).

---

## Pages & UI

| Route | Source | Purpose |
|-------|--------|---------|
| `/admin` | `src/app/admin/page.js`, `src/components/AdminConsole.js` | Dashboard overview, stats (`AdminStatCard.js`), settings, notifications |
| `/admin/moderation` | `src/app/admin/moderation/page.js` | Post/user moderation queue, pin/hide/move/restore actions |
| `/admin/backups` | `src/app/admin/backups/page.js` | Backup management UI |

Shared admin action bars (`AdminControlsBar.js`) appear inline on content for authorized admins.

---

## API capabilities (`src/app/api/admin/**`)

- **Users:** role updates (`/users/[id]/role`), soft-delete (`/users/[id]/delete`), restore (`/users/[id]/restore`), bootstrap accounts (`/bootstrap-accounts`), token-gated reset (`/reset-users`).
- **Posts & Trash:** list/create/edit/pin/restore (`/posts/**`), move posts across sections (`/move`), trash restore/purge (`/trash/restore`, `/trash/purge`).
- **Settings & Notifications:** image upload toggle/settings (`/settings/image-upload`), broadcast notifications (`/notifications/broadcast`), test notifications (`/test-notification`).
- **Audit & admin alerts:** `src/lib/audit.js`, `src/lib/adminNotifications.js`, `src/lib/adminNotificationEvents.js`.

---

## Telemetry & stats

- **Active time tracking:** `ActiveTimeTracker.js` → `/api/account/active-time` (feeds `time_spent_minutes`, also used by the Header Bubble Snake `Site Time` mode).
- **Click & visitor telemetry:** `ClickTracker.js` → `/api/telemetry/**`, backed by `0064_add_click_events.sql` and `0081_performance_indexes_and_visitor_telemetry.sql`.
- **View tracking:** `ViewTracker.js` and `ThreadViewTracker.js` — see [VIEW-COUNT-SYSTEM.md](../VIEW-COUNT-SYSTEM.md).
- **Recent user activity log:** backed by `0078_user_activity_log.sql` — see [RECENT_ACTIVITY_DISPLAY_AND_LOGGING.md](./RECENT_ACTIVITY_DISPLAY_AND_LOGGING.md).
