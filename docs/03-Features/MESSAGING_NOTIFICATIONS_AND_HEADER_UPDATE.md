# Messaging, Notifications, Section Bells & Header Update

Summary of the combined changes shipped on `feat/messaging-notifications-overhaul` and merged to `main`.

## 1. Header Browse Preview & User Mini Menu
- **Files:** `src/app/layout.js`, `src/components/SiteHeader.js`, `src/app/globals.css`
- Added desktop hover Browse preview panel covering Forum Rooms + Errl Portal links, inline search toggle with instant results, and full-panel drawer trigger.
- Replaced the legacy kebab menu with an Account Overview mini-menu displaying avatar, colored handle, role badge, mood/headline (`profile_headline` passed from `layout.js`), quick action chips (`Profile`, `Messages`, `Edit Avatar`, `Edit Errl`), FX & Style summary, and Admin/Vault links.

## 2. Messaging System Overhaul
- **Files:** `src/app/messages/page.js`, `src/components/MessagesClient.js`, `src/app/api/messages/**`, `src/lib/roles.js`, `src/components/UserPopover.js`, `src/app/profile/[username]/page.js`, `src/app/globals.css`
- Opened member-to-member messaging across all active roles (`canMessageByRole`).
- Replaced the 2-character search wall with a browseable **Member Directory Picker** (`GET /api/messages/users?list=all`) grouped into **Recent** and **All members**, showing avatars, role pills, active/last-seen presence dots, instant 0+ char filtering, and multi-select chips for group chats.
- Rebuilt `/messages` into a responsive split-pane inbox with search, `All` / `Unread` filter tabs, per-conversation unread counters (`dm_participants.last_read_at`), separate `replyBody` vs. `composeBody` draft states, `Ctrl/⌘ + Enter` send shortcut, `Load older messages` pagination, and visibility-aware 12s polling.
- Added message editing & soft deletion (`PATCH`/`DELETE /api/messages/conversations/[id]/messages/[messageId]`), group renaming & adding members (`PATCH /api/messages/conversations/[id]`), and direct **Message** entry points on `UserPopover` and profile pages (`/messages?to=<username>`).
- Fixed `GET /api/messages/preview` to query real DM conversations instead of guestbook entries.

## 3. Notifications & Settings Overhaul
- **Files:** `migrations/0085_messaging_and_notification_overhaul.sql`, `docs/04-Migrations/MIGRATION_ORDER.md`, `src/lib/auth.js`, `src/app/api/auth/**`, `src/app/api/notifications/route.js`, `src/components/NotificationsMenu.js`, `src/app/account/AccountSettings.js`, `src/components/SiteHeader.js`
- Migration `0085` adds `dm_participants.last_read_at`, `dm_messages.edited_at`, `users.notify_event_invite_enabled`, supporting indexes, and normalizes existing accounts to v2 defaults:
  - **ON by default:** Private messages, Replies, Comments, @Mentions, Event invites.
  - **OFF by default:** Likes, Event RSVPs, Project updates, Conversation left/deleted, Section new-post alerts, Email/SMS outbound delivery, Admin alerts.
- Enforced strict `Number(...) === 1` checks for opt-in triggers (`likes`, `rsvp`, `project updates`, `conversation updates`) and `!== 0` for default-ON triggers (`private_message`, `event_invite`).
- Removed the stale `navigation_tip` insert from signup.
- Unblocked `AccountSettings` so in-site notification preferences can be saved without enabling Email delivery; reorganized into **Direct & important**, **Activity & social**, **Section alerts** (with `Mute all`), **Delivery channels**, and **Admin notifications**.
- Split the site header into independent **Messages** (speech bubble + `dmUnreadCount` badge) and **Notifications** (bell + `generalUnreadCount` badge) controls synced via `errl:messages-updated` and `errl:notifications-updated` events.
- Preserved `unreadCount` and `items` on `GET /api/notifications` for `errl.wtf` cross-site compatibility.

## 4. Compact Section Notification Bells
- **Files:** `src/components/SectionNotifyBell.js`, `src/app/api/notifications/section-subscribe/route.js`, `src/lib/notificationSections.js`, `src/lib/siteNotifications.js`, `src/lib/outboundNotifications.js`, all 16 section client components, `src/components/HomeSectionCard.js`, `src/components/HomeSectionsList.js`, `src/app/page.js`, and all post-creation API routes (`timeline`, `events`, `music/posts`, `projects`, `devlog`, `posts`, `threads`, `shitposts`)
- Added a compact Like-button-styled bell toggle (`SectionNotifyBell`) backed by a shared single-request client store and `errl:section-subs-updated` event.
- Placed the bell on every section header (`.section-intro__title-row`) and on Home section cards (as a sibling element, never nested inside `<button>` or `<a>`).
- Wired `notifyUsersOfNewContent` across every content-creation route, strictly gating `nomads` notifications to Drip Nomads and Admins.
