# Errl Portal Forum — Development Update #12: Errl Portal Overhaul, Studio, Lore Archive & Experiments We Rolled Back

Hey everyone! Following Update #11's Forum & Ecosystem catch-up, this post covers everything that changed on **Errl Portal (`errl.wtf`)** between spring and December 2026—including the redesigned **Errl Phone**, **Errl Studio** and **Bubble Blitz**, the new **About & Lore Archive**, the **Browse** mega-drawer, and an honest look at **experiments we tried, wrestled with, and ultimately rolled back or archived**.

---

## 1. The Redesigned Errl Phone (Compact, Stretchable & Play/Advanced)

The Errl Phone went through several iterations this year—from an expanded 10-tab wall to an app-icon experiment—before landing on what feels right: a **compact, unobtrusive default footprint** that still keeps 100% of the creative controls one click away.

- **Unified Play / Advanced neon switcher:** A compact Forum-matched bottom pill switcher with a gliding neon indicator and hover-glide color morphing:
  - **Play:** `Home | Errl | Bubbles | Scene | Pin | Adv ▴`
  - **Advanced (expands cleanly up to ~2× height):** `HUD | BG | Hue | Nav | GL | Dev`
  - Every tab label stays softly color-coded in its own neon accent so you can scan tabs at a glance, with `↶ Undo` / `Redo ↷` pinned right above the switcher.
- **Friendly default `Home` tab + `?` quick guide:** Opens straight to plain-English controls for **Bubble Mode** (`Ambient`, `Fling`, `Pop`), **Portal Vibe** (`Atmospheric`, `Portal`), **Errl Size**, **Bubble Flow**, **Zen Mode**, **Bubble Burst**, **Reset Vibe**, and spectrum-coded jump cards—plus a collapsible `?` guide if you want a quick tour.
- **Drag-to-move & drag-to-stretch:**
  - Drag the top rainbow vibe bar to move the Phone freely anywhere on screen (double-click to dock back).
  - Pull the top-left stretch handle (`↖↘`) to resize the Phone smoothly to any width or height (saved automatically, with `Compact` / `Default` / `Large` / `Custom` presets in `HUD`).
- **Real-site mini preview windows:** Each visual tab (`Errl`, `Bubbles`, `Scene`, `BG`, `Hue`, `Nav`, `GL`) includes a compact live-cropped preview strip showing the exact layer you're adjusting.
- **Per-tab glowing sliders & tighter bounds:** Restored glowing white slider thumbs on per-tab gradient tracks and audited every slider's min/max bounds so nothing can clip or blow out the viewport.
- **Bulletproof tab resets & working orb skins:** Fixed per-tab and full resets back to the Atmospheric defaults, replaced broken legacy orb-skin paths with procedural iridescent SVG skins, and rebuilt **Undo/Redo** across sliders, presets, GL moods, and Zen Mode.
- **Mini Errl Designer (`Pin`) & Account tray:** Full-width account strip with Google Sign-In, cloud backup/restore (`☁↑` / `☁↓`), and two-way Errl ↔ Forum face sync, plus an unclipped Mini Errl Designer right inside the `Pin` tab.

---

## 2. Idle Auto Zen, Accessibility & Calm Atmospheric Defaults

- **Zen Mode (`?zen=1`) & Idle Auto Zen (`~60s`):** On the homepage, orbiting nav bubbles and corner chrome smoothly fade out after ~60 seconds of inactivity so Errl can just breathe. Any mouse move, touch, scroll, or keypress brings everything back (toggleable in Phone `HUD → Zen Mode`).
- **Comfort & Accessibility popover:** Added a subtle bottom-left accessibility button on `/` with reduced motion (`Alt+M`), contrast/mono/invert filters, OS `prefers-reduced-motion` auto-detection, and a fix for an old bug where pausing animations shifted Errl off-center.
- **Atmospheric default:** Unified the homepage around the calmer **Atmospheric** preset—keeping WebGL dormant on initial load for fast startup and smoother battery/GPU life.
- **Smarter nav orbit physics:** Upgraded bubble orbit physics with elastic pairwise separation and 4-axis Phone-panel avoidance so orbiting nav bubbles stay separated and clickable even on mobile.

---

## 3. Errl Studio, Bubble Blitz & Unified Errl Designer

- **Errl's Bubble Blitz moves permanently to Studio (`errl.wtf/studio/bubble-blitz/`):** The hidden Easter egg that used to live in the signed-out Forum header now has its own permanent home with the official Errl Face SVG, automatic Forum avatar sync (`Ball: My Avatar` / `Ball: Errl Face`), **Slingshot**, **Bubble Cannon**, and **Gravity Foam** modes, and a live stage preview on the Studio Hub.
- **Unified Errl Designer:** Brought live preview, Library, Undo/Redo, Fullscreen mode, mobile layout improvements, and direct Portal/Forum face sync together in one cohesive workspace.
- **Cleaner Studio Hub & easy back-navigation:** Replaced text-heavy cards with 2× Retina live preview screenshots, stripped redundant badges and duplicate headings, and added consistent `◀ Back to Studio` links across LimeWire Simulator, Errl Designer, and Element Vault.
- **Role-gated Element Vault (`/assets/`):** Consolidated reusable site elements (loaders, Head Coin v4, Errl UI components, CSS primitives) into `/assets/`, gated to Admin/Nomad accounts.

---

## 4. Frosted-Glass Browse Drawer, Theme Lab, Gallery & Lore Archive

- **Simplified headers & frosted-glass Browse mega-drawer:** Every Portal subpage now uses a clean header (`← [Errl Face] Portal` on the left, rainbow-bordered `☰ Browse` + `Account` popout on the right). Opening Browse gives you a smoked-glass drawer with a left-edge RGB peek tab, live Forum pulse & mini profile popups, inline Alerts/Messages, Studio sub-tray, **Theme Lab** (for live UI/FX styling), and a **Changelog** modal with Markdown export.
- **Gallery upgrades:** Pruned 30 dead image entries from `manifest.json`, added cross-collection search, `?album=&item=` deep-linking, and `Copy link` / `Discuss on Forum` actions right inside the lightbox.
- **7-band About Page & Primary-Source Paper Archive (`/about/`):** Completely rebuilt `/about/` around Errl's real origin story—May 1, 2015 at Mayday Heyday outside Bend, Oregon, the Nomads, Geoff's overhead projector oil-and-water discovery, the **E**ffervescent **R**emnant of **R**adical **L**iminality acronym, community milestones, and Extrepa's intro—plus two dedicated, readable archive pages preserving the original college papers verbatim:
  - `/about/between-the-glow/` (*Between the Glow and the Gathering*)
  - `/about/meaningful-object/` (*Meaningful Object Revision*)

---

## 5. Honest Behind-the-Scenes: Experiments We Tried & Rolled Back

Not everything we built this year made the final cut—and I want to be open about the detours, because each one taught us something important about keeping `errl.wtf` fast and enjoyable:

- **Metaball / 3D Goo Nav & Metaball Lab (Tried in June → Reverted & Archived in December):** We spent a big push building an iridescent WebGL/Three.js metaball nav where the orbiting bubbles merged like liquid goo, plus a standalone `/fx/metaball-lab/`. It looked awesome in isolation, but in real-world use it added ~1.1 MB of heavy 3D overhead on first paint, fought with mobile hit-testing and label readability, and made the landing page feel sluggish on older phones. In December we reverted the homepage back to the crisp, fast **classic DOM orbiting bubble nav**, archived the Metaball code, and set `/fx/metaball-lab/*` to cleanly redirect to `/studio/`.
- **Cinematic Arrival (`ENTER`) Gate (Made Optional):** We tried gating the homepage behind a full-screen cinematic Arrival overlay, but it got in the way when you just wanted to jump straight in. Now the homepage loads immediately by default, and the Arrival intro is an optional preview (`/?intro=1` or via Phone → `Scene`).
- **Psychedelic Math Lab & Shape Madness (Archived from Public Nav):** Both were fun sandboxes (100+ math toys and CSS experiments), but having half-finished labs next to polished tools made `/studio/` feel cluttered and uneven. We moved reusable UI elements into Element Vault, archived both labs with clean redirects to `/studio/`, and focused the public Studio Hub on finished tools and playable toys.
- **PixiJS WebGL Layers (Changed to Strictly Opt-In):** Previously, WebGL layers booted automatically and occasionally leaked stray ovals/bubbles or caused Retina filter alignment glitches. PixiJS is now self-hosted and strictly opt-in (dormant until you turn it on in Phone `GL`), keeping initial page loads fast and clean.
- **Errl Boombox (Still an Early Opt-In Experiment):** The draggable music player on the Forum is still tucked under Account Settings → Additional Features while we figure out if and how we want to build it out properly.

---

Hard-refresh `errl.wtf` once if you had an older cached layout, try out the new **Errl Phone** and **Bubble Blitz**, and let me know what you think!

Coming up next: a separate **Road to Public Release** post outlining what's still left to clean up and the ideas we're planning before (and after) opening the doors wider.
