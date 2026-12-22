# Development Update Drafts — Comparison Guide (2026-12-21)

All drafts in this folder cover everything shipped **after Development Update #10** (Feb 15, 2026 → Dec 21, 2026) across both `errl-portal` (`errl.wtf`) and `errl-portal-forum-docs` (`forum.errl.wtf`).

Your older unpublished drafts (`#11`–`#16`) in the parent folder were left untouched; these new drafts consolidate and update everything through Dec 21 (including the latest Errl Phone redesign, 7-band About/lore archive, and experimental rollbacks).

---

## Option A — Split by Surface (Forum & Ecosystem vs. Portal & Experiments) *(Recommended)*

Best if you want each post to feel cohesive by *where* the changes live:

1. **[option-a-post-11-forum-and-ecosystem.md](./option-a-post-11-forum-and-ecosystem.md)**
   - **Focus:** Everything on `forum.errl.wtf` + how Portal & Forum now connect + the big D1/Worker performance overhaul.
   - **Covers:** Shared `.errl.wtf` login, two-way avatar sync, Phone cloud sync, Google Sign-In, self-serve password reset, guest UX, scrollable category previews, DMs, threaded replies, `@`-mentions, single-URL embeds, notification controls/cleanup, Search buckets, Admin soft-delete recovery, Smart Placement & D1 batching, Feed stability, Active Time & self-view fixes.
2. **[option-a-post-12-portal-studio-and-experiments.md](./option-a-post-12-portal-studio-and-experiments.md)**
   - **Focus:** Everything on `errl.wtf` + candid "Experiments We Tried & Rolled Back" section.
   - **Covers:** Compact stretchable Errl Phone (Play/Advanced switcher, hover-glide, rainbow-bar drag, mini previews, glowing sliders, tighter bounds, tab resets, working orb skins), Idle Auto Zen & Accessibility, Bubble Blitz in Studio, unified Errl Designer, frosted-glass Browse drawer & Theme Lab, Gallery deep-linking, 7-band About page & college paper archive, **plus** Metaball/3D goo nav rollback, Arrival gate, archived Math Lab/Shape Madness, WebGL opt-in, and Boombox status.

---

## Option B — Split by Audience (User-Facing Highlights vs. Under the Hood & Experiments)

Best if you want one punchy showcase post for casual readers and one deeper technical/behind-the-scenes post for people who love devlogs:

1. **[option-b-post-11-user-highlights.md](./option-b-post-11-user-highlights.md)**
   - **Focus:** Everything members & visitors can see, click, and play with across *both* Portal and Forum today. Short, punchy, zero jargon.
2. **[option-b-post-12-under-the-hood-and-experiments.md](./option-b-post-12-under-the-hood-and-experiments.md)**
   - **Focus:** The deep dive—Metaball/Arrival/lab rollbacks with "what we tried / why / where it landed", D1 & Smart Placement performance architecture, cross-subdomain auth & security headers, stats integrity & compatibility hardening, and the full list of D1 migrations (`0067`–`0081`).

---

## Standalone Follow-Up Posts (Ready for Later)

- **[road-to-public-release.md](./road-to-public-release.md)**
  - **Focus:** Pre-launch cleanup checklist (including the two real-photo slots on `/about/`, mobile QA, legacy static pages, moderation/test sanity), post-launch roadmap ideas (landing page preference, enhanced calendar, Boombox decision, `/chat` rebuild, Designer upgrades), and a call for community pre-launch testing/feedback.
- **[announcement-visual-showcase.md](./announcement-visual-showcase.md)**
  - **Focus:** Short, visual-first **Announcements** tour showing off the new screenshots with direct links to `errl.wtf`, Studio, Bubble Blitz, About, and Forum for readers who skip long devlogs.
- **[screenshots/INDEX.md](./screenshots/INDEX.md)**
  - **Focus:** Full map of all 10 live 2× Retina screenshots captured on 2026-12-21.

---

## Quick Decision Tip
- Pick **Option A** if you want readers to clearly see *"Here's what changed on the Forum + Ecosystem"* followed by *"Here's what changed on the Portal + what we rolled back."*
- Pick **Option B** if you want **Update #11** to be the exciting, scannable "look at everything cool you can try right now" post, and **Update #12** to be the transparent builder's deep-dive.
- You can also mix-and-match sections between them before posting!
