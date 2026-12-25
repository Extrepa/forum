# Forum Notes — 2026-12-25 (Account Studio Simplification & New Defaults)

Follow-up to the 2026-12-24 Theme & UI Studio overhaul. Simplified the Studio UI to compact swatches, pills, chips, toggle switches, and native sliders; removed Lore mode from Account Settings; and changed unset defaults to **Rainbow + Ambient + Diffraction Border On + Glow avatar frame**.

## Defaults

- **Avatar frame:** `UiPrefsProvider` now defaults `errl_avatar_frame_mode_v1` to `'glow'` (context default, initial state, and invalid-value fallback). Existing saved ring/minimal preferences still win.
- **Border FX:** `ForumBorderFxHost` (`readBorderFx` + initial state), `AccountSettings` state/sync, and `fxIntensityPresets` now treat unset `errl_forum_border_fx` as `'diffraction'`. Explicit `'off'` still persists.
- **Intensity tiers:** `Ambient` = backdrop + bubbles + header orbit + `diffraction`; `Pulse` = `jumper`; `Overdrive` = `snake-css`. `detectCurrentIntensityTier()` and Studio `activeTier` match the same mapping.
- **Color mode / backdrop:** Rainbow (`0`) and default Backdrop FX remain unchanged.
- **Reset:** Restores Rainbow, Glow avatar frame, default backdrop/border opts, and applies the Ambient tier (Border On).

## UI Simplification (`AccountSettings.js`, `CompactFxControls.js`, `globals.css`)

- **Lore mode removed** from Account Settings UI and UI-prefs save payload. Provider/API/layout lore support remains intact (`/api/auth/ui-prefs` preserves `ui_lore_enabled` when the field is omitted).
- **Theme presets:** replaced dropdown with `ThemePresetPicker` swatch example tiles (6 presets after removing the duplicate `Inverted Light`; `Custom preset` pill shown when custom).
- **Color mode / landing / bubble interaction / static target / header orbit head:** replaced selects with `SegmentedPills` (wrapping pills; full labels via tooltips/aria-label where shortened).
- **Header orbit head:** configured once inside the first advanced accordion alongside all other orbit controls (no duplicate in Basic controls).
- **Palettes:** Diffraction and Gradient Jumper palettes now use `PaletteChips` with visible gradient swatches.
- **Border effect:** mode select replaced with visual border-preview tiles (`BorderFxChips`: Off, Diffraction, Jumper, Static, Neon Snake).
- **Boombox:** Wave Style uses `PaletteChips`; Shape/Band use `SegmentedPills`.
- **Knobs removed:** deleted `StudioKnob` component/CSS and replaced every rotary control with native `StudioStepSlider` (wave gain/freq/width, backdrop hue/saturation, diffraction width/speed, jumper width/speed, static density/width/brightness, neon snake width/speed, header trail/speed/rail). 3-control groups use `.errl-studio-slider-grid--3` and collapse to one column on mobile.
- **Toggle switches:** `StudioCheckbox` now renders an accessible pill switch (`role="switch"`, animated thumb) styled across the Studio and Boombox cards.
- **Responsive:** `.errl-studio-bar` wraps; theme preset tiles go 3 columns desktop / 2 columns mobile; slider grids collapse on <=640px.

## Verification

- `npx eslint` on all touched JS files
- `npm run build` (57/57 pages)
- `git diff --check`

## Follow-up polish

- **Visual intensity slider removed:** Studio now uses the visual `FxTierPicker` buttons (`Still`, `Ambient`, `Pulse`, `Overdrive`) in a compact 4-up row; `StudioStepSlider` no longer carries detent-stop UI.
- **Inverted Light preset removed:** Invert colors remains a dedicated toggle; `THEME_STUDIO_PRESETS` now has 6 presets.
- **Major changer previews:** `BorderFxChips` render mini animated border previews for every effect; intensity buttons already preview bubbles/rainbow/neon effects.
- **Compact sliders:** smaller tracks/thumbs and tighter grids; standalone sliders (`Jump timer`, `Anim speed`) share a half-width two-column grid.
- **Advanced reorder + orbit dedupe:** `Header Orbit & Bubble Snake` first (includes `Header Errl / Avatar` toggle, Play/Pause, orbit-head pills, sliders, toggles), then `Experimental Border FX`, then `Backdrop & Bubbles Studio`.
- **Smaller footprints:** Avatar frame tiles are compact single-row cards (28px preview, label + username); Boombox card uses tighter padding, smaller icon/title, inline label+control field rows, and compact chips/pills/switches.

## Files

- `src/app/account/AccountSettings.js`
- `src/components/CompactFxControls.js`
- `src/lib/backdropFxPrefs.js`
- `src/components/ForumBorderFxHost.js`
- `src/components/UiPrefsProvider.js`
- `src/lib/fxIntensityPresets.js`
- `src/app/globals.css`
- `docs/03-Features/Border-FX-Experiments.md`
- `05-Logs/Daily/2026-12-24-account-ui-studio-overhaul.md` (follow-up banner)
