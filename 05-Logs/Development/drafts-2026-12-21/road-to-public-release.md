# Road to Public Release — What's Left to Clean Up & Planned Ideas

Hey everyone! With the Portal and Forum finally connected under one roof—and most of the core features, performance fixes, and polish in place—we're getting genuinely close to opening **Errl Portal & Forum** up for a broader public release.

We're not quite flipping the switch yet, though. There's still some cleanup to finish before inviting a bigger crowd, plus a fun list of ideas we'd love to build once the foundation is rock-solid. Here's an open look at what's on the checklist before launch, and what's cooking for after.

---

## 1. Pre-Launch Cleanup & Polish (Before Public Release)

These are the practical items we want to tighten up so first-time visitors have a smooth, complete experience:

- **Real-world photos & lore assets on `/about/`:** Swapping out the two placeholder render slots on the new 7-band About page with real archival photography—actual Mayday Heyday / overhead projector photos for the Origin band, and a personal studio / handmade Errl artifact photo for the "Behind the Drips" band.
- **Cross-device & mobile QA pass:** Doing a thorough walkthrough of both `errl.wtf` and `forum.errl.wtf` across desktop, iOS Safari, Android, and narrow/zoomed viewports—especially around guest onboarding, Google Sign-In, password reset, Errl Phone dragging/resizing, DMs, and long threads.
- **Unfinished / legacy static page alignment:** Making sure any remaining older static Portal pages outside About/Gallery/Studio match the current header, Browse drawer, and theme polish—or are cleanly redirected/unlisted so nobody stumbles into a half-styled corner.
- **Moderation, onboarding & safety check:** Double-checking guest permissions, rate limits, notification defaults, welcome copy, and moderation/recovery tools so the community stays welcoming as new people join.
- **Automated test & deploy sanity:** Cleaning up remaining test quirks (like the Element Vault role-gate test and adding an automated test script to the Forum repo) so future updates ship with even higher confidence.

---

## 2. Planned Ideas & Features We're Cooking (Post-Launch / Next Phases)

These aren't blockers for public release, so we're keeping them on the roadmap for after launch (and would love to hear which ones you actually want most!):

### Forum & Community Ideas
- **Default landing page preference:** Let members choose whether logging in lands them on **Home** or straight into the **Feed**.
- **Enhanced Events & Calendar:** A real monthly/weekly calendar view, upcoming events widget, event reminders, and optional RSVP upgrades (like plus-ones, notes, or capacity limits).
- **Errl Boombox (Revisit or Retire):** Decide whether to graduate the opt-in Boombox music player into a polished, reliable feature—or retire the experiment cleanly if people prefer inline embeds.
- **Community Lore & Gallery Contributions:** Tighter loops between Gallery items, Forum threads, and Lore/Memories so sharing photos, art, and stories feels effortless.

### Portal & Studio Ideas
- **Rebuilding `/chat`:** The `/chat` route is currently an unlisted placeholder—we'd love to rebuild it into something genuinely fun and useful once the core launch settles.
- **Errl Designer & Studio upgrades:**
  - Real keyboard shortcuts (`Ctrl/Cmd+Z`, `Delete`, `Escape`, etc.) and better SVG path/stroke tools in the Designer workspace.
  - Automatic template thumbnails and richer community preset sharing/remixing back into the Forum.
- **New Studio toys & experiments (done right):** Now that we have a clean separation between public Studio tools and archived experiments, future interactive toys (like Bubble Blitz) can graduate into Studio once they're fast, mobile-friendly, and genuinely fun.
- **Background & shader lab (opt-in):** A clean, opt-in space for experimenting with new visual shaders and interactive scenes without ever slowing down the main landing page.

---

## 3. How You Can Help Before Public Release

If you're hanging out on the site right now, you're basically our pre-launch crew! Here's what helps the most:

1. **Try breaking things:** Test signing in/out across `errl.wtf` and `forum.errl.wtf`, try Google Sign-In or avatar syncing, drag and resize the Errl Phone on your phone, and browse long category pages.
2. **Tell us what felt confusing:** If a button, tab, or flow made you pause for even two seconds, let us know—fresh eyes catch what we've gone blind to.
3. **Vote on what you want next:** Reply below with which roadmap ideas excite you most (or anything you feel is missing before we open the doors!).

*Drop any bugs with the page URL and your device/viewport width, and we'll get them squashed.*

Keep it weird. Keep it drippy. Keep it Errl.
