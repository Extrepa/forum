# Errl Portal Forum — Development Update #11: Forum Upgrades, Unified Ecosystem & Performance Overhaul

Hey everyone! It's been a while since Development Update #10 back in February, and a *ton* has happened behind the scenes between then and now—including a spring feature push, a brief mid-year wrap-up pause, and a massive December overhaul that finally ties **Errl Portal (`errl.wtf`)** and **Errl Forum (`forum.errl.wtf`)** together into one connected space.

Rather than burying everything in one giant wall of text, I'm splitting this catch-up into two posts:
- **Update #11 (this post):** Everything new on **Errl Forum**, how **Portal & Forum are now connected**, and the **performance overhaul** under the hood.
- **Update #12 (next post):** Everything new on **Errl Portal** (the redesigned Errl Phone, Studio & Bubble Blitz, About/Lore archive, Browse drawer) plus an honest look at **experiments we tried and rolled back** (like Metaball nav and the archived labs).

Here's everything that's now live on the Forum and across the Errl ecosystem.

---

## 1. Errl Portal & Errl Forum Are Now Connected

Up until recently, `errl.wtf` and `forum.errl.wtf` lived side by side as two mostly separate sites. They now share one identity, one visual language, and live cross-site syncing:

- **One account, one login:** Your session lives on a shared `.errl.wtf` cookie. Sign in on the Forum and you're signed in on the Portal (and vice versa). You can also sign in directly from the Portal's header Account popout or the Errl Phone, and `?next=` redirects bring you right back where you started.
- **Your Forum identity follows you:** Your `@username` (in your chosen Forum username color), role badge, mood, custom avatar, and unread notification count now appear across `errl.wtf`.
- **Two-way Errl ↔ Forum avatar & face sync:** Design your Errl on the Portal and push its face straight to your Forum avatar—or pull your Forum avatar face onto your homepage Errl **without** overwriting your body colors. Works across the Errl Phone, Pin Designer, Face Designer, and Errl Designer.
- **Errl Phone cloud backup & restore:** Signed-in members can back up and restore their Errl Phone visual settings and Rising Bubbles scores to their Forum account (`☁↑` / `☁↓` in the Phone tray) so your setup travels across browsers and devices.
- **Synced display style & rising bubbles:** Your site style (**Rainbow**, **Mono**, or **Custom Neon** with a full color picker + hex input) and Rising Bubbles physics settings sync across both sites, backed by the same calm cosmic backdrop and slowed ambient glow drift.
- **Two-way navigation & rich Portal cards:**
  - The Forum's **Library** menu is now a two-column dropdown (**Forum** on the left, **Errl Portal** on the right), with full-width mobile anchoring.
  - Pasting a standalone `https://errl.wtf/...` link into a Forum post automatically renders a styled preview card (including saved Errl colorways with an `Open & Remix →` button, Gallery items, and Designer links).

---

## 2. Easier Sign-In, Better Guest Experience & Cleaner Reading

### Google Sign-In & Self-Serve Password Reset
- **Continue with Google:** Sign in or create an account with Google (OAuth 2.0 + PKCE). New Google signups get a dedicated **"Pick your Errl username"** step with live availability checks, and you can connect/disconnect Google or set a backup password anytime in Account settings.
- **Self-serve password reset:** Use **Forgot password?** on the sign-in form (username or email) to receive a single-use 30-minute reset link by email.
- **Cleaner auth card:** Segmented **Sign in / Create account** tabs, **Show/Hide password** toggles, and cleaner mobile stacking.

### Unified Signed-Out Experience
- Replaced the old locked guest buttons with a real **Home** + **Explore ▾** dropdown, direct **Portal ↗** link, and a Portal-matched **mobile Browse drawer** with live activity vitals and public room shortcuts.

### Compact, Scrollable Category Previews
- **No more endless scrolling on category pages:** Long posts in Development, Announcements, Art & Nostalgia, Events, Lore & Memories, Music, Projects, Bugs & Rants, and Nomads now display inside a compact, self-scrollable preview window with thin styled scrollbars, edge-fade hints, and proportional preview images. Click any title to read the full thread.
- **Mobile markdown containment:** Fixed horizontal overflow where wide markdown blocks, long code lines, or tables could push past the viewport on smaller screens.

### Refreshed Welcome Hero & Global New Post
- Added a global **New Post** flow, replaced the redundant `Feed` button in the signed-in Welcome card with a **Mood** shortcut + **`+ Start a Post`** prompt, and reorganized your personal stats into a clean 4-tile grid (**Posts**, **Replies**, **Profile views**, **Active time**).

---

## 3. Core Forum Features Shipped Since Update #10

### Private Messaging (DMs)
- Full **Messages** page supporting 1-on-1 DMs, group conversations (with subject/group names and participant counts), role-based messaging rules, admin role broadcasts, in-app + optional email/SMS notifications, markdown formatting toolbar, and a single-pane mobile inbox/thread view.

### Threaded Replies Everywhere & `@`-Mentions
- **Nested replies** with visual connector lines now work across Events, Announcements (Timeline), Music, and all section comments (Lore, Memories, Art, Bugs, Rant, Nostalgia, Nomads).
- **`@`-mentions in compose:** Type `@` across posts, thread edits, comments, replies, DMs, and music/project/devlog forms to mention members.

### Single-URL Media Embeds
- Music posts and profile songs now use a single URL field that auto-detects **YouTube**, **YouTube Music**, **SoundCloud**, and **Spotify** (tracks, albums, playlists, artists, episodes, and shows with proper embed heights).

### Granular Notification Controls & Cleanup
- Choose per-section notifications for new forum threads, opt into Nomad activity, configure DM/conversation alerts, and (for admins) pick specific moderation events.
- **Clean notification lifecycle:** Unliking, un-RSVPing, or deleting posts/comments/replies now cleans up the corresponding notifications so you aren't left with dead links.

### Upgraded Search
- `/search` now includes category filter buckets (**All**, **Posts**, **Events**, **Music**, **Projects**, **Dev Logs**, **Replies**, **Users**) with result counts and **Relevance / Newest** sorting.

### Admin & Moderation Recovery
- Admins can now **restore soft-deleted users and soft-deleted content** from the Admin Console, with audit logging, a `user_restored` notification option, accurate active-user counts, and clearer error reporting when DB operations fail.
- Added a **Recent Visitors (Portal & Forum)** panel in the Admin System Log using lightweight, batched cross-site navigation telemetry.

---

## 4. Major Performance, Stability & Accuracy Overhaul

### Database & Worker Speedups
- **Cloudflare Smart Placement enabled** so the Worker runs closer to D1 and cuts round-trip latency on every request.
- **Batched D1 queries (`db.batch()`):** Cut Home stats from ~29 queries down to 1, collapsed ~30 sequential Profile/Account queries into a single batch, parallelized Lobby + Notifications queries, and added missing `created_at` / author composite indexes across content and reply tables.
- **Less background churn:** Memoized per-request session lookups, cached theme lookups, throttled `last_seen` writes, paused background polling when your tab is hidden, and capped AvatarCustomizer canvas/SVG filter work.

### Feed, Scroll & Stats Fixes
- **Fixed `/feed` freezes & visual tearing:** Disabled aggressive prefetching on dynamic feed links, removed heavy `backdrop-filter` blur on list cards that caused mobile/Safari tearing, and replaced 20 simultaneous animated borders with calm staggered neon borders.
- **Unified scroll ownership:** Simplified layout overflow so the main page scrolls as one smooth surface without nested-scroll fights.
- **Accurate Active Time & Self-View protection:** Fixed offline-gap overcounting in `Active time` (5-minute idle cutoff + reset old inflated totals) and hardened profile + all 7 content view endpoints so viewing your own profile or posts never inflates your view counts.
- **Safari & mobile compatibility:** Added media-query and modal-viewport fallbacks for older iOS/Safari, fixed missing post photos on detail pages, fixed stale duplicate session cookie collisions, and clamped Notifications/Library popovers across zoom levels.

---

## Technical Summary (For the Curious)
- **D1 Migrations shipped since #10:** `0067`–`0081` covering notification preferences, threaded replies (`reply_to_id`), notification `target_sub_id` cleanup, DM tables, `user_activity_log`, `user_portal_state` cloud sync, performance indexes, and batched visitor telemetry.
- **Cross-Subdomain Bridge:** Centralized CORS + CSRF origin guards across `errl.wtf`, `www.errl.wtf`, and `forum.errl.wtf`.

---

Next up in **Development Update #12**: the full **Errl Portal** overhaul (Errl Phone redesign, Bubble Blitz in Studio, unified Errl Designer, Browse drawer, 7-band About & lore archive) plus a candid breakdown of **experiments we tried and rolled back**.

As always, if you spot anything weird—especially with cross-site login, Google sign-in, avatar sync, or mobile layout—drop a note with the page and your device/viewport width!
