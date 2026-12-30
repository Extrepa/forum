# Errl Forum — Route & Component Map (`FORUM_MAP.md`)

**Last updated:** 2026-12-29
Jump directly to the exact page, component, API, and helper files for any Forum surface.

---

## 1. Shell, Header, Browse & Backdrop

| Surface | Pages / Components | Lib / Styles |
|---------|--------------------|--------------|
| **Root Layout & Providers** | `src/app/layout.js`, `src/components/UiPrefsProvider.js`, `src/components/BoomboxPrefsProvider.js` | `src/app/globals.css`, `src/lib/stylePreviewBus.js` |
| **Site Header, Browse & User Mini-Menu** | `src/components/SiteHeader.js`, `src/components/StylePopout.js`, `src/components/SpotABugTool.js`, `src/components/NavLinks.js`, `src/components/ForumBrowsePulse.js`, `src/components/HeaderAccountButton.js` | `src/lib/anchoredPopover.js` |
| **Backdrop & Rising Bubbles** | `src/components/PortalBackdrop.js` | `src/lib/backdropFxPrefs.js`, `src/lib/bubbleLabConfig.js`, `src/lib/bubbleLabRenderer.js`, `src/lib/moodThemes.js` |
| **Border FX & Header Bubble Snake** | `src/components/ForumBorderFxHost.js`, `src/components/CompactFxControls.js`, `src/components/MobileSliderGuard.js` | `src/lib/fxIntensityPresets.js`, `public/icons/errl-face-2.svg` |
| **Errl Boombox** | `src/components/boombox/*` | `src/components/boombox/storage.js` |
| **Shared Dates & Formatting** | `src/components/FormattedDate.js`, `src/components/PostHeader.js`, `src/components/PostMetaBar.js` | `src/lib/dates.js` (responsive full-text `<time>` ladder + relative hover tooltips) |

---

## 2. Home, Feed, Search & Community Rooms

| Surface | Routes (`src/app/...`) | Key Components / Lib |
|---------|------------------------|----------------------|
| **Home & Welcome Hero** | `src/app/page.js` | `HomeWelcomeHero.js` (swipeable Welcome/Stats carousel + inline Mood/Status editor + custom role badges), Latest Posts mini-feed (`src/lib/homeLatestPosts.js`, Feed-style section watermarks), `HomeSectionCard.js`, `HomeSectionsList.js`, `HomeRecentFeed.js`, `HomeStats.js` |
| **Feed & Search** | `src/app/feed/page.js`, `src/app/search/page.js` | `FeedLimitMenu.js`, `FeedSortMenu.js`, `Pagination.js`, `src/app/api/search/route.js` |
| **Core Rooms** | `announcements/`, `timeline/`, `forum/`, `lobby/`, `events/`, `music/`, `projects/`, `devlog/` | `SectionIntroCard.js`, `SectionListBar.js`, `NewPostModalButton.js`, `GenericPostForm.js`, `PostForm.js`, `ProjectForm.js`, `DevLogForm.js`, `MusicPostForm.js`, `EventRSVP.js`, `ThreadedCommentsSection.js` |
| **Culture & Niche Rooms** | `art/`, `nostalgia/`, `art-nostalgia/`, `lore/`, `memories/`, `lore-memories/`, `bugs/`, `rant/`, `bugs-rant/`, `shitposts/`, `nomads/` | `SectionIntroCard.js`, `SectionListBar.js`, `NomadContentComposer.js`, `src/lib/contentTypes.js`, `src/lib/visibility.js` |
| **Composer, Media & Trash** | `src/app/api/media/**`, `src/app/api/markdown/**` | `ComposerBody.js`, `MarkdownUploader.js`, `PostImageLightbox.js`, `src/lib/markdown.js`, `src/lib/inlineImages.js`, `src/lib/postDrafts.js`, `src/lib/uploads.js`, `src/lib/trash.js` |

---

## 3. Messaging, Notifications & Section Bells

| Surface | Routes / Pages | Components / Lib |
|---------|----------------|------------------|
| **Direct & Group Messages** | `src/app/messages/page.js`, `src/app/api/messages/**` | `MessagesClient.js`, `UserPopover.js` |
| **Notifications Menu** | `src/app/api/notifications/**` | `NotificationsBell.js`, `NotificationsMenu.js`, `NotificationsLogoTrigger.js`, `src/lib/siteNotifications.js`, `src/lib/outboundNotifications.js`, `src/lib/notificationCleanup.js` |
| **Per-Section Alert Bells** | `src/app/api/notifications/section-subscribe/route.js` | `SectionNotifyBell.js`, `src/lib/notificationSections.js` |

---

## 4. Accounts, Profiles, Theme Studio & Avatar Studio

| Surface | Routes / Pages | Components / Lib |
|---------|----------------|------------------|
| **Auth, OAuth & Reset** | `src/app/api/auth/**`, `src/app/api/claim/**` | `ClaimUsernameForm.js`, `src/lib/auth.js`, `src/lib/session.js`, `src/lib/passwords.js`, `src/lib/authTokens.js`, `src/lib/cors.js`, `src/lib/roles.js` (single source of truth for `Driplet`, `Drip Nomad`, `Drip Guardian`, `Drip Warden` labels and role colors) |
| **Account Tabs & Settings** | `src/app/account/page.js`, `src/app/account/AccountTabsClient.js`, `src/app/account/AccountSettings.js`, `src/app/api/account/posted-media/route.js` | `src/components/ForumStyleControls.js`, `src/components/ErrlSelect.js`, `src/components/AccountMediaLibraryModal.js`, `src/components/DeleteConfirmModal.js`, `src/lib/mediaLimits.js`, `src/lib/studioPresets.js`, `src/lib/stylePreviewBus.js` |
| **Avatar Studio** | `src/app/account/page.js`, `src/app/api/account/avatar/route.js`, `src/app/api/account/errl-designs/**`, `src/app/api/media/**` | `AvatarCustomizer.js`, `AvatarCustomizer.css`, `AvatarImage.js`, `ErrlFaceSvg.js`, `ProfileAvatarHero.js`, `src/lib/media.js` |
| **Public Profile** | `src/app/profile/[username]/page.js` | `ProfileTabsClient.js`, `ProfileMoodSongBlock.js`, `ProfileSongPlayer.js`, `Username.js`, `src/lib/usernameColor.js` |

---

## 5. Admin, Telemetry & Portal Bridge

| Surface | Routes / Pages | Components / Lib |
|---------|----------------|------------------|
| **Post Admin Controls** | All 14 detail routes (`/[room]/[id]/page.js`) | `PageTopRow.js`, `PostActionMenu.js`, `HidePostButton.js`, `PinPostButton.js`, `LockPostButton.js`, `DeletePostButton.js` |
| **Admin Console** | `src/app/admin/page.js`, `src/app/admin/moderation/page.js`, `src/app/admin/backups/page.js`, `src/app/api/admin/**` | `AdminConsole.js`, `AdminControlsBar.js`, `AdminStatCard.js`, `src/lib/admin.js`, `src/lib/adminNotifications.js`, `src/lib/audit.js` |
| **Telemetry & Stats** | `src/app/api/telemetry/**`, `src/app/api/public/pulse/route.js` | `ActiveTimeTracker.js`, `ClickTracker.js`, `ViewTracker.js`, `ThreadViewTracker.js`, `src/lib/stats.js` |
| **Portal Cloud Sync** | `src/app/api/account/portal-state/route.js`, `src/app/api/account/errl-designs/**`, `src/app/api/portal/presets/route.js` | `src/lib/cors.js`, `src/lib/session.js`, `src/lib/db.js`, `src/lib/mediaLimits.js` |

---

## Related Docs

- [PROJECT_STATUS.md](./PROJECT_STATUS.md)
- [04-Migrations/MIGRATION_ORDER.md](./04-Migrations/MIGRATION_ORDER.md)
- [Guide.md](./Guide.md)
