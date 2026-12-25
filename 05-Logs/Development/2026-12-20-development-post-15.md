# Errl Portal Forum - Development Update #15 (Signed-Out Flow, Google Sign-In, Self-Serve Reset, Compact Previews & Stats Fixes)

Hey everyone. Following Update #14's Portal ↔ Forum ecosystem launch, this update focuses on making **Errl Forum (`forum.errl.wtf`)** smoother to browse, easier to sign into, and cleaner to read on every screen size—whether you're signed in or just visiting.

Here's everything that's live on the Forum now.

---

## 1. Modernized Signed-Out Experience & Account Access

### Unified Guest Header & Mobile Browse Drawer
- **Consistent navigation for guests**: Replaced the old locked `Home`/`Feed` guest pills with a real **Home** + **Explore ▾** dropdown (linking directly to public Forum rooms, Errl Portal, and sign-in), plus clean **Portal ↗** and **Sign in / Create account** actions.
- **Mobile Browse drawer**: Signed-out visitors on mobile now get the same Portal-matched slide-out Browse drawer with a quick guest welcome card, Portal shortcuts (including Studio & Bubble Blitz), public rooms, and Changelog.

### Google Sign-In & Self-Serve Password Reset
- **Continue with Google**: You can now sign in or create a Forum account with Google (OAuth 2.0 + PKCE). New Google signups get a dedicated **"Pick your Errl username"** step with live availability checks, and you can optionally set a backup local password anytime in Account settings.
- **Self-serve password reset**: Forgot your password? Use the new **Forgot password?** link on the sign-in form (enter your username or email) to receive a 30-minute single-use reset link by email.
- **Cleaner Auth Card**: Added segmented **Sign in / Create account** tabs, **Show/Hide password** toggles, better mobile stacking (form first), and preserved `?next=` redirects so signing in from a thread or from `errl.wtf` brings you right back where you were.

---

## 2. Compact, Scrollable Category Previews & Mobile Viewport Fixes

### No More Endless Scrolling on Category Pages
- **Scrollable mini-previews**: Long posts in **Development**, **Announcements**, **Art & Nostalgia**, **Events**, **Lore & Memories**, **Music**, **Projects**, **Bugs & Rants**, and **Nomads** now display inside a compact, self-scrollable preview window (`clamp(180px, 34vh, 280px)` on desktop, `clamp(150px, 30vh, 220px)` on mobile) with subtle recessed framing, thin styled scrollbars, and soft edge-fade hints.
- **Proportional preview images**: Large images inside category list cards are capped so you can scan multiple posts at a glance without one tall image eating the whole screen—click any post title to open and read the full thread.
- **Accurate preview read tracking**: Scrolling inside a compact preview only counts as a read if you actually scroll through the preview body, rather than triggering prematurely while scrolling the category page.

### Mobile & Markdown Containment
- Fixed horizontal overflow issues where wide markdown blocks, long code lines, or tables in **Development** posts could push outside the viewport on mobile or narrower screens (covered for both signed-in and signed-out views).

---

## 3. Accurate Stats & Self-View Protection

### Fixed Active Time Overcounting
- **No more offline time inflation**: Previously, returning to a tab after hours or days away could add huge offline gaps to your `Active time` stat. The tracker now anchors sessions on load and tab-return, enforces a 5-minute idle cutoff on real user interaction, drops stale gaps over 6 minutes, and caps each ping cleanly.
- **Clean slate for inflated totals**: Reset the handful of old inflated `time_spent_minutes` records in the database so active time starts tracking accurately from here.

### Self-View Guard Across Profiles & Posts
- **Viewing your own profile or posts no longer inflates your counts**: Fixed the own-profile check so refreshing your own profile never bumps `profile_views`, and hardened all 7 content view endpoints (`/api/{devlog,events,forum,music,posts,projects,timeline}/[id]/view`) to fail closed so authors never accidentally increment their own views.

---

## 4. Refreshed Signed-In Welcome Hero
- **No duplicate `Feed` button**: Removed the redundant `Feed` shortcut from the Welcome card (since `Feed` is already in the top bar) and replaced it with a direct **Mood** shortcut alongside **Profile** and **Avatar**.
- **Inviting "Jump in" prompt**: Added a quick **`+ Start a Post`** prompt right inside the welcome hero so jumping into a new post takes one click.
- **Cleaner 4-tile stats grid**: Replaced the cramped inline stat strip with a clean 4-tile grid (**Posts**, **Replies**, **Profile views**, **Active time**) that adapts to a 2×2 layout on mobile.

---

Next up in **Development Update #16**: **Errl's Bubble Blitz** moving into Errl Studio, the **Studio Hub** cleanup, and the full **Errl Phone** rainbow & navigation rework on `errl.wtf`.
