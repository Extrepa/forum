# Community Rooms & Content Systems

**Last updated:** 2026-12-25

Errl Forum organizes discussions, media, projects, and lore across 16 community rooms plus unified Feed and Search views.

---

## Community rooms

### Core rooms
| Room | Route | Purpose |
|------|-------|---------|
| **Announcements** | `/announcements` | Site-wide announcements and release updates |
| **Timeline** | `/timeline` | Chronological milestones and history posts (threaded comments) |
| **Forum** | `/forum` | General discussion threads |
| **Lobby** | `/lobby` | Casual hangout threads |
| **Events** | `/events` | Event listings with RSVP and threaded comments |
| **Music** | `/music` | Music sharing with YouTube/SoundCloud embeds and threaded comments |
| **Projects** | `/projects` | Project showcases with updates and replies |
| **Devlog** | `/devlog` | Development logs and behind-the-scenes posts |

### Creative, culture & role-gated rooms
| Room | Route | Paired Route | Purpose |
|------|-------|--------------|---------|
| **Art** | `/art` | `/art-nostalgia` | Artwork and visual posts |
| **Nostalgia** | `/nostalgia` | `/art-nostalgia` | Throwbacks and memories |
| **Lore** | `/lore` | `/lore-memories` | Canonical and community Errl lore |
| **Memories** | `/memories` | `/lore-memories` | Personal stories and event memories |
| **Bugs** | `/bugs` | `/bugs-rant` | Bug reports and issues |
| **Rant** | `/rant` | `/bugs-rant` | Open venting and opinions |
| **Shitposts** | `/shitposts` | — | Memes and low-stakes posts |
| **Drip Nomads** | `/nomads` | — | Role-gated room for Drip Nomads and Admins |

### Unified views
- **Home (`/`)** — Side-by-side swipeable Welcome/Stats Hero (`HomeWelcomeHero.js`, with canonical custom role badges from `src/lib/roles.js`, inline clickable Mood & Status editor, and streamlined `More` menu) + dedicated Latest Posts mini-feed card (`src/lib/homeLatestPosts.js`) featuring Feed-style faded section watermarks (`.list-item-watermark` / `.home-latest-feed__watermark`) behind each item, followed by Explore Sections cards.
- **Feed (`/feed`)** — Unified cross-section activity feed with sorting (`FeedSortMenu.js`).
- **Search (`/search`)** — Site-wide search backed by `/api/search`.

---

## Content features

- **Safe Markdown rendering:** Posts and comments use `marked` + `sanitize-html` (`src/lib/markdown.js`).
- **Uploads & inline images:** Images upload to Cloudflare R2 (`errl-forum-uploads`, gated by `IMAGE_UPLOAD_ALLOWLIST`) with inline placement and zoom via `PostImageLightbox.js` and `src/lib/inlineImages.js`.
- **Markdown file upload:** `MarkdownUploader.js` imports `.md` files directly into post composers.
- **Drafts:** Client/server draft support via `src/lib/postDrafts.js`.
- **Engagement:** Likes (`/api/likes`), threaded comments/replies (`ThreadedCommentsSection.js`), `@mentions` (`src/lib/mentions.js`), and view counts (`docs/VIEW-COUNT-SYSTEM.md`).
- **30-day Trash retention:** Soft-deleted posts and DMs follow 30-day retention (`migrations/0083_trash_retention_and_dm_soft_delete.sql`, `src/lib/trash.js`) with Admin restore/purge support.
- **Section alert bells:** Compact per-section bell toggles (`SectionNotifyBell.js`) notify subscribers when new content is posted (strictly gating `nomads` alerts to Drip Nomads and Admins).
- **Responsive full-text dates:** Shared `<FormattedDate />` (`src/components/FormattedDate.js`, `src/lib/dates.js`) renders semantic `<time dateTime>` elements in `America/Los_Angeles` with full text on desktop (`December 25, 2026 at 3:56 PM`), compact on tablet (`Dec 25, 2026, 3:56 PM`), and short on mobile (`Dec 25, 3:56 PM`), plus container-query tightening in narrow drawers and full-text hover tooltips on relative timestamps (`3 days ago`).

See also: [FORUM_MAP.md](../FORUM_MAP.md), [MESSAGING_NOTIFICATIONS_AND_HEADER_UPDATE.md](./MESSAGING_NOTIFICATIONS_AND_HEADER_UPDATE.md).
