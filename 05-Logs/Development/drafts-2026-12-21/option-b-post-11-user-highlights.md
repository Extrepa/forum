# Errl Portal & Forum — Development Update #11: Major Features & What's New Across the Ecosystem

Hey everyone! It's been a minute since Development Update #10 back in February, and a *lot* has landed across both **Errl Portal (`errl.wtf`)** and **Errl Forum (`forum.errl.wtf`)**.

To keep this readable, I've split the catch-up into two posts:
- **Update #11 (this post):** All the **major user-facing features & highlights** you can use right now across both sites.
- **Update #12 (next post):** The **under-the-hood deep dive**—performance & database architecture, security, migrations, and the honest story of **experiments we tried and rolled back** (like Metaball nav and the archived labs).

Here's the highlight reel of everything new!

---

## 1. One Connected Errl Ecosystem (`errl.wtf` ↔ `forum.errl.wtf`)

![Sign in once across errl.wtf and forum.errl.wtf with Continue with Google and the expanded Play + Advanced switcher](/api/media/inline/dev-update-2026-12-21/02-portal-phone-advanced-desktop.png)
*Sign in once across `errl.wtf` and `forum.errl.wtf` (including Continue with Google right inside the Errl Phone), plus the expanded Play + Advanced switcher.*

- **One account, one login:** Your session now spans `.errl.wtf`. Sign in once and stay signed in everywhere—with your `@username` (in your Forum color), role badge, mood, avatar, and unread count following you onto the Portal.
- **Google Sign-In & self-serve password reset:** Sign in or sign up with **Continue with Google** (with a dedicated username picker for new accounts), or reset a forgotten password anytime via email.
- **Two-way Errl ↔ Forum avatar sync:** Push your custom Errl face from Portal tools straight to your Forum avatar, or pull your Forum avatar face onto your homepage Errl without losing your body colors.
- **Errl Phone cloud backup & restore:** Save your Errl Phone settings and Rising Bubbles scores to your Forum account (`☁↑` / `☁↓`) and restore them on any device.
- **Synced site style & rich Forum link cards:** Your **Rainbow / Mono / Custom Neon** style (now with a custom hex color picker) and Rising Bubbles settings sync across both sites. Pasting `https://errl.wtf/...` links into Forum posts automatically renders rich preview cards (including remixable Errl colorways).

---

## 2. What's New on Errl Forum (`forum.errl.wtf`)

![Refreshed signed-out Forum homepage with Explore dropdown, Continue with Google, and live community activity vitals](/api/media/inline/dev-update-2026-12-21/07-forum-guest-home-desktop.png)
*Refreshed signed-out Forum homepage with `Home` / `Explore ▾` / `Portal ↗`, Continue with Google, and live community activity vitals.*

- **Private Messaging (DMs):** Full 1-on-1 and group conversations with subject names, role-based messaging rules, admin broadcasts, markdown formatting, optional email/SMS alerts, and a clean single-pane mobile view.
- **Threaded replies everywhere & `@`-mentions:** Nested replies with visual connector lines now work across Events, Announcements, Music, and all section comments—and you can type `@` to mention people across compose forms and DMs.
- **Single-URL media embeds & inline drag-and-drop images:** Paste a **YouTube**, **YouTube Music**, **SoundCloud**, or **Spotify** link (tracks, albums, playlists, artists, episodes, shows) and the provider is detected automatically. You can also **drag-and-drop or paste images directly into any post, reply, or DM editor**—they upload automatically and insert right where your cursor is, just like email!
- **Compact, scrollable category previews:** Long posts in category listings now sit inside a neat, self-scrollable preview window with proportional images so you can scan threads quickly without endless scrolling.

![Compact, self-scrollable category previews in action on /devlog](/api/media/inline/dev-update-2026-12-21/08-forum-devlog-previews-desktop.png)
*Compact, self-scrollable category previews in action on `/devlog` (no more endless scrolling through long posts).*

- **Smarter Search & Notification Controls:** `/search` now has category filter buckets + Relevance/Newest sorting. Notifications now offer per-section thread toggles, Nomad activity alerts, DM/conversation toggles, and automatic cleanup when posts/likes/RSVPs are removed.
- **Cleaner Guest & Signed-In Home:** Unified guest header with **Explore ▾** and a Portal-matched mobile Browse drawer, a global **New Post** button, and a refreshed signed-in Welcome Hero with a **Mood** shortcut, **`+ Start a Post`** prompt, and a clean 4-tile stats grid (with accurate Active Time and self-view protection!).

![Portal-matched slide-out Browse drawer on mobile Forum](/api/media/inline/dev-update-2026-12-21/10-forum-guest-drawer-mobile.png)
*The Portal-matched slide-out Browse drawer on mobile Forum.*

---

## 3. What's New on Errl Portal (`errl.wtf`)

![Redesigned compact Errl Phone Home tab with rainbow drag bar, stretch handle, and glowing gradient sliders](/api/media/inline/dev-update-2026-12-21/01-portal-phone-home-desktop.png)
*The redesigned compact Errl Phone `Home` tab with rainbow drag bar, stretch handle, glowing gradient sliders, and always-colored neon Play tabs.*

- **Redesigned Errl Phone:** Back to a compact, unobtrusive default footprint with a Forum-matched **Play / Advanced** neon switcher (`Home | Errl | Bubbles | Scene | Pin | Adv ▴` + expandable `HUD | BG | Hue | Nav | GL | Dev`), hover-glide indicator, drag-to-move rainbow bar, drag-to-stretch corner handle, real-site mini preview windows inside visual tabs, glowing per-tab sliders, working procedural orb skins, `Undo`/`Redo`, and a friendly `Home` tab with a `?` quick guide.
- **Idle Auto Zen & Accessibility:** Orbiting nav bubbles and chrome gently fade out after ~60s of inactivity so Errl can breathe (any input wakes them right back up), plus a bottom-left **Comfort & Accessibility** popover (`Alt+M` reduced motion, contrast/mono/invert filters).
- **Errl's Bubble Blitz in Studio (`errl.wtf/studio/bubble-blitz/`):** The former signed-out header Easter egg now has a permanent Studio home with the official Errl Face SVG, live Forum avatar sync, and **Slingshot**, **Bubble Cannon**, and **Gravity Foam** modes.

![Errl's Bubble Blitz in its new permanent Studio home](/api/media/inline/dev-update-2026-12-21/05-portal-bubble-blitz-desktop.png)
*Errl's Bubble Blitz in its new permanent Studio home.*

- **Unified Errl Designer & Cleaner Studio Hub:** Live previews, Library, Undo/Redo, Fullscreen mode, 2× Retina Studio cards, and consistent `◀ Back to Studio` navigation across tools.
- **Frosted-Glass Browse Mega-Drawer & Theme Lab:** Simplified subpage headers (`← Portal` + rainbow-bordered `☰ Browse` + `Account` popout), smoked-glass Browse drawer with live Forum pulse, inline Alerts/Messages, **Theme Lab**, and an in-app **Changelog** modal with Markdown export.

![Frosted-glass Browse mega-drawer with rainbow edge border, live Forum pulse, and quick Changelog access](/api/media/inline/dev-update-2026-12-21/04-portal-browse-drawer-desktop.png)
*The new frosted-glass Browse mega-drawer with rainbow edge border, live Forum pulse, and quick Changelog access.*

- **7-Band About Page & College Paper Archive (`/about/`):** Rebuilt around Errl's real May 1, 2015 Mayday Heyday origin story, the **E**ffervescent **R**emnant of **R**adical **L**iminality acronym, community milestones, and Extrepa's intro—plus verbatim archive pages for *Between the Glow and the Gathering* (`/about/between-the-glow/`) and *Meaningful Object Revision* (`/about/meaningful-object/`).

![Rebuilt 7-band About page hero and Errl origin archive](/api/media/inline/dev-update-2026-12-21/06-portal-about-lore-desktop.png)
*The rebuilt 7-band About page hero & Errl origin archive.*

- **Gallery upgrades:** Cross-collection search, `?album=&item=` deep-linking, and `Copy link` / `Discuss on Forum` lightbox buttons.

---

Want the technical breakdown—including the D1/Worker performance overhaul, migrations, security headers, and the full story of **experiments we tried and rolled back** (Metaball nav, Arrival gate, archived labs)? Check out **Development Update #12** next!

If you notice anything off on desktop or mobile, drop a note with the page and viewport width so we can track it down fast.
