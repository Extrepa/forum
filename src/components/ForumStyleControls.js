'use client';

import { useState, useEffect, useCallback } from 'react';
import { useUiPrefs } from './UiPrefsProvider';
import {
  BORDER_FX_EVENT,
  DEFAULT_BORDER_FX_OPTS,
  DIFFRACTION_PALETTES,
  FORUM_BORDER_FX_KEY,
  FORUM_HEADER_SNAKE_KEY,
  JUMPER_PALETTE_COLORS,
  readBorderFxOpts,
  readHeaderSnakeEnabled,
  saveBorderFxOpts,
} from './ForumBorderFxHost';
import AvatarImage from './AvatarImage';
import ErrlFaceSvg from './ErrlFaceSvg';
import Username from './Username';
import { getAvatarUrl } from '../lib/media';
import { getUsernameColorIndex } from '../lib/usernameColor';
import { FX_INTENSITY_KEY } from '../lib/fxIntensityPresets';
import {
  DEFAULT_BACKDROP_FX,
  readBackdropFxPrefs,
  resetForumBackdropFxPrefs,
  saveBackdropFxPrefs,
} from '../lib/backdropFxPrefs';
import {
  STUDIO_PRESETS_EVENT,
  deleteStudioPreset,
  readStudioPresets,
  saveStudioPreset,
} from '../lib/studioPresets';
import {
  AvatarFramePicker,
  BorderFxChips,
  DefaultDot,
  PaletteChips,
  SegmentedPills,
  StudioAccordion,
  StudioStepSlider,
  StudioToggleRow,
  ThemeSwatches,
} from './CompactFxControls';

export const BORDER_FX_MODE_OPTIONS = [
  { value: 'off', label: 'Off' },
  { value: 'diffraction', label: 'Diffraction' },
  { value: 'jumper', label: 'Jumper' },
  { value: 'static', label: 'Static' },
  { value: 'snake-css', label: 'Neon Snake' },
];

export const BORDER_FX_LABELS = {
  off: 'Border Off',
  diffraction: 'Diffraction',
  jumper: 'Jumper',
  static: 'Static',
  'snake-css': 'Neon Snake',
};

const DIFFRACTION_PALETTE_OPTIONS = DIFFRACTION_PALETTES.map((palette) => ({
  value: palette.id,
  label: palette.name,
  stops: palette.stops,
}));

const JUMPER_PALETTE_OPTIONS = [
  { value: 'rainbow', label: 'Rainbow', stops: JUMPER_PALETTE_COLORS.rainbow },
  { value: 'cool', label: 'Cool', stops: JUMPER_PALETTE_COLORS.cool },
  { value: 'warm', label: 'Warm', stops: JUMPER_PALETTE_COLORS.warm },
  { value: 'cyber', label: 'Cyber', stops: JUMPER_PALETTE_COLORS.cyber },
];

const SNAKE_GROWTH_OPTIONS = [
  { value: 'session60m', label: '60m Fill', title: 'Fills full header over 60 active minutes' },
  { value: 'siteTime', label: 'Site Time', title: 'Grows with cumulative time spent on the Forum' },
  { value: 'timeOfDay', label: '24h Clock', title: 'Mirrors progress through the day' },
  { value: 'hyper60s', label: '60s Demo', title: 'Fast 60-second demo cycle' },
  { value: 'manual', label: 'Manual', title: 'Set a fixed tail length percentage' },
];

const SNAKE_GROWTH_LABELS = {
  session60m: '60m Fill',
  siteTime: 'Site Time',
  timeOfDay: '24h Clock',
  hyper60s: '60s Demo',
  manual: 'Manual',
};

/**
 * Reusable, modal-ready Forum UI & FX controls.
 * Used in full mode inside Account Settings (`/account`) and quick mode inside
 * the Browse drawer (and future bottom-left paintbrush modal).
 */
export default function ForumStyleControls({
  user = null,
  mode = 'full',
  onLandingSaved = null,
}) {
  const isFull = mode === 'full';
  const {
    uiColorMode,
    setUiColorMode,
    uiBorderColor,
    setUiBorderColor,
    uiInvertColors,
    setUiInvertColors,
    avatarFrameMode,
    setAvatarFrameMode,
  } = useUiPrefs();

  const [customNeonHexInput, setCustomNeonHexInput] = useState(uiBorderColor || '#34e1ff');
  const [portalFxEnabled, setPortalFxEnabled] = useState(true);
  const [borderFxMode, setBorderFxMode] = useState('off');
  const [headerSnakeEnabled, setHeaderSnakeEnabled] = useState(true);
  const [borderFxOpts, setBorderFxOpts] = useState(DEFAULT_BORDER_FX_OPTS);
  const [backdropFx, setBackdropFx] = useState(DEFAULT_BACKDROP_FX);
  const [savedPresets, setSavedPresets] = useState([]);
  const [selectedPresetId, setSelectedPresetId] = useState('');
  const [saveFormOpen, setSaveFormOpen] = useState(false);
  const [presetNameInput, setPresetNameInput] = useState('');
  const [status, setStatus] = useState({ type: 'idle', message: null });

  const defaultLandingPage = user?.defaultLandingPage || user?.default_landing_page || 'feed';

  useEffect(() => {
    const syncFxPrefs = () => {
      try {
        setPortalFxEnabled(window.localStorage.getItem('errl_forum_portal_fx') !== '0');
        setBorderFxMode(window.localStorage.getItem(FORUM_BORDER_FX_KEY) || 'off');
        setHeaderSnakeEnabled(readHeaderSnakeEnabled());
        setBorderFxOpts(readBorderFxOpts());
        setBackdropFx(readBackdropFxPrefs());
      } catch {
        // ignore
      }
    };
    const syncPresets = () => setSavedPresets(readStudioPresets());

    syncFxPrefs();
    syncPresets();
    window.addEventListener(BORDER_FX_EVENT, syncFxPrefs);
    window.addEventListener('errl:fx-changed', syncFxPrefs);
    window.addEventListener(STUDIO_PRESETS_EVENT, syncPresets);
    window.addEventListener('storage', syncFxPrefs);
    window.addEventListener('storage', syncPresets);
    return () => {
      window.removeEventListener(BORDER_FX_EVENT, syncFxPrefs);
      window.removeEventListener('errl:fx-changed', syncFxPrefs);
      window.removeEventListener(STUDIO_PRESETS_EVENT, syncPresets);
      window.removeEventListener('storage', syncFxPrefs);
      window.removeEventListener('storage', syncPresets);
    };
  }, []);

  useEffect(() => {
    const resolved = uiBorderColor && /^#[0-9A-Fa-f]{6}$/.test(uiBorderColor) ? uiBorderColor : '#34e1ff';
    setCustomNeonHexInput(resolved);
  }, [uiColorMode, uiBorderColor]);

  const showNotice = useCallback((type, message) => {
    setStatus({ type, message });
  }, []);

  const persistUiPrefs = useCallback(
    async (patch) => {
      const nextColorMode = patch.colorTheme !== undefined ? patch.colorTheme : uiColorMode;
      const nextBorderColor = patch.borderColor !== undefined ? patch.borderColor : (uiBorderColor || '#34e1ff');
      const nextInvert = patch.invertColors !== undefined ? Boolean(patch.invertColors) : Boolean(uiInvertColors);

      if (patch.colorTheme !== undefined) setUiColorMode(nextColorMode);
      if (patch.borderColor !== undefined) setUiBorderColor(nextBorderColor);
      if (patch.invertColors !== undefined) setUiInvertColors(nextInvert);

      try {
        const res = await fetch('/api/auth/ui-prefs', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            colorMode: nextColorMode,
            borderColor: nextBorderColor,
            invertColors: nextInvert,
          }),
        });
        if (!res.ok) {
          throw new Error('Could not save display settings.');
        }
        showNotice('success', 'Display settings saved.');
      } catch (err) {
        showNotice('error', err.message || 'Could not save display settings.');
      }
    },
    [setUiBorderColor, setUiColorMode, setUiInvertColors, showNotice, uiBorderColor, uiColorMode, uiInvertColors],
  );

  const handleLandingChange = async (nextLanding) => {
    try {
      const res = await fetch('/api/auth/landing-pref', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ landingPage: nextLanding }),
      });
      if (!res.ok) throw new Error('Could not save landing page.');
      if (typeof onLandingSaved === 'function') await onLandingSaved();
      showNotice('success', 'Landing page preference saved.');
    } catch (err) {
      showNotice('error', err.message || 'Could not save landing page.');
    }
  };

  const patchBorderFxOpts = (patch) => {
    setSelectedPresetId('');
    setBorderFxOpts((prev) => {
      const next = { ...prev, ...patch };
      saveBorderFxOpts(next);
      return next;
    });
  };

  const patchBackdropFx = (patch) => {
    setSelectedPresetId('');
    setBackdropFx((prev) => {
      const next = { ...prev, ...patch };
      saveBackdropFxPrefs(next);
      return next;
    });
  };

  const handleColorTheme = (nextMode) => {
    setSelectedPresetId('');
    const payload = { colorTheme: nextMode };
    if (nextMode === 2 && !(uiBorderColor && /^#[0-9A-Fa-f]{6}$/.test(uiBorderColor))) {
      payload.borderColor = '#34e1ff';
    }
    persistUiPrefs(payload);
  };

  const handleNeonColor = (hex) => {
    setSelectedPresetId('');
    setCustomNeonHexInput(hex);
    persistUiPrefs({ borderColor: hex });
  };

  const handleNeonHexBlur = () => {
    const v = customNeonHexInput.trim();
    const withHash = v.startsWith('#') ? v : v ? `#${v}` : '';
    const fallback = uiBorderColor && /^#[0-9A-Fa-f]{6}$/.test(uiBorderColor) ? uiBorderColor : '#34e1ff';
    const normalized = /^#[0-9A-Fa-f]{6}$/.test(withHash) ? withHash : fallback;
    setCustomNeonHexInput(normalized);
    if (normalized !== (uiBorderColor || '#34e1ff')) {
      setSelectedPresetId('');
      persistUiPrefs({ borderColor: normalized });
    }
  };

  const handlePortalFx = (next) => {
    setSelectedPresetId('');
    setPortalFxEnabled(next);
    try {
      window.localStorage.setItem('errl_forum_portal_fx', next ? '1' : '0');
      window.dispatchEvent(new Event('errl:fx-changed'));
    } catch {
      // ignore
    }
  };

  const handleBorderFxMode = (next) => {
    setSelectedPresetId('');
    setBorderFxMode(next);
    try {
      window.localStorage.setItem(FORUM_BORDER_FX_KEY, next);
      window.dispatchEvent(new Event(BORDER_FX_EVENT));
    } catch {
      // ignore
    }
  };

  const handleHeaderSnake = (next) => {
    setSelectedPresetId('');
    setHeaderSnakeEnabled(next);
    try {
      window.localStorage.setItem(FORUM_HEADER_SNAKE_KEY, next ? '1' : '0');
      window.dispatchEvent(new Event(BORDER_FX_EVENT));
    } catch {
      // ignore
    }
  };

  const handleHeaderHeadSelect = (nextHead) => {
    patchBorderFxOpts({ snakeHead: nextHead });
    if (!headerSnakeEnabled) {
      handleHeaderSnake(true);
    }
  };

  const handleApplyPreset = (presetId) => {
    setSelectedPresetId(presetId);
    if (!presetId) return;
    const found = savedPresets.find((p) => p.id === presetId);
    if (!found) return;
    const snap = found.snapshot || {};
    const nextColorMode = Number(snap.colorMode ?? 0);
    const nextBorderColor = typeof snap.borderColor === 'string' ? snap.borderColor : '#34e1ff';
    const nextInvert = Boolean(snap.invertColors);
    const nextAvatarFrame = snap.avatarFrameMode || 'glow';
    const nextBorderFx = snap.borderFxMode || 'off';
    const nextBorderOpts = { ...DEFAULT_BORDER_FX_OPTS, ...(snap.borderFxOpts || {}) };
    const nextSnake = snap.headerSnakeEnabled !== false;
    const nextPortalFx = snap.portalFxEnabled !== false;
    const nextBackdrop = { ...DEFAULT_BACKDROP_FX, ...(snap.backdropFx || {}) };

    setCustomNeonHexInput(nextBorderColor);
    persistUiPrefs({ colorTheme: nextColorMode, borderColor: nextBorderColor, invertColors: nextInvert });
    setAvatarFrameMode(nextAvatarFrame);
    setBorderFxMode(nextBorderFx);
    setBorderFxOpts(nextBorderOpts);
    saveBorderFxOpts(nextBorderOpts);
    setHeaderSnakeEnabled(nextSnake);
    setPortalFxEnabled(nextPortalFx);
    setBackdropFx(nextBackdrop);
    saveBackdropFxPrefs(nextBackdrop);

    try {
      window.localStorage.setItem(FORUM_BORDER_FX_KEY, nextBorderFx);
      window.localStorage.setItem(FORUM_HEADER_SNAKE_KEY, nextSnake ? '1' : '0');
      window.localStorage.setItem('errl_forum_portal_fx', nextPortalFx ? '1' : '0');
      window.dispatchEvent(new Event(BORDER_FX_EVENT));
      window.dispatchEvent(new Event('errl:fx-changed'));
    } catch {
      // ignore
    }
    showNotice('success', `Applied "${found.name}".`);
  };

  const handleSavePresetSubmit = (e) => {
    e.preventDefault();
    const res = saveStudioPreset(presetNameInput, {
      colorMode: uiColorMode,
      borderColor: uiBorderColor || '#34e1ff',
      invertColors: uiInvertColors,
      avatarFrameMode: avatarFrameMode || 'glow',
      borderFxMode,
      borderFxOpts,
      headerSnakeEnabled,
      portalFxEnabled,
      backdropFx,
    });
    if (!res.ok) {
      showNotice('error', res.error || 'Could not save preset.');
      return;
    }
    setSavedPresets(res.presets);
    setSelectedPresetId(res.preset.id);
    setPresetNameInput('');
    setSaveFormOpen(false);
    showNotice('success', `Saved "${res.preset.name}".`);
  };

  const handleDeletePreset = () => {
    if (!selectedPresetId) return;
    const found = savedPresets.find((p) => p.id === selectedPresetId);
    const next = deleteStudioPreset(selectedPresetId);
    setSavedPresets(next);
    setSelectedPresetId('');
    if (found) showNotice('success', `Deleted "${found.name}".`);
  };

  const handleReset = () => {
    setSelectedPresetId('');
    setSaveFormOpen(false);
    setCustomNeonHexInput('#34e1ff');
    persistUiPrefs({ colorTheme: 0, borderColor: '#34e1ff', invertColors: false });
    setAvatarFrameMode('glow');
    setPortalFxEnabled(true);
    setBackdropFx({ ...DEFAULT_BACKDROP_FX });
    resetForumBackdropFxPrefs();
    setBorderFxMode('off');
    setHeaderSnakeEnabled(true);
    setBorderFxOpts({ ...DEFAULT_BORDER_FX_OPTS });
    saveBorderFxOpts({ ...DEFAULT_BORDER_FX_OPTS });

    try {
      window.localStorage.setItem(FX_INTENSITY_KEY, 'ambient');
      window.localStorage.setItem('errl_forum_portal_fx', '1');
      window.localStorage.setItem(FORUM_BORDER_FX_KEY, 'off');
      window.localStorage.setItem(FORUM_HEADER_SNAKE_KEY, '1');
      document.documentElement.dataset.fxIntensity = 'ambient';
      window.dispatchEvent(new Event('errl:fx-changed'));
      window.dispatchEvent(new Event(BORDER_FX_EVENT));
    } catch {
      // ignore
    }
    showNotice('success', 'Reset to Ambient with no border FX.');
  };

  const activeBorderPaused =
    borderFxMode === 'diffraction'
      ? Boolean(borderFxOpts.diffPaused)
      : borderFxMode === 'jumper'
        ? Boolean(borderFxOpts.jumpPaused)
        : borderFxMode === 'static'
          ? !borderFxOpts.staticAnimated
          : borderFxMode === 'snake-css'
            ? Boolean(borderFxOpts.cssSnakePaused)
            : false;

  const toggleActiveBorderPause = () => {
    if (borderFxMode === 'diffraction') patchBorderFxOpts({ diffPaused: !borderFxOpts.diffPaused });
    else if (borderFxMode === 'jumper') patchBorderFxOpts({ jumpPaused: !borderFxOpts.jumpPaused });
    else if (borderFxMode === 'static') patchBorderFxOpts({ staticAnimated: !borderFxOpts.staticAnimated });
    else if (borderFxMode === 'snake-css') patchBorderFxOpts({ cssSnakePaused: !borderFxOpts.cssSnakePaused });
  };

  const colorModeLabel = uiColorMode === 1 ? 'Mono' : uiColorMode === 2 ? 'Neon' : 'Rainbow';
  const activeBorderLabel = BORDER_FX_LABELS[borderFxMode] || 'Border Off';
  const studioAccent =
    uiColorMode === 1
      ? '#e5eef7'
      : (uiBorderColor && /^#[0-9A-Fa-f]{6}$/.test(uiBorderColor) ? uiBorderColor : '#34e1ff');
  const previewBackdropFilter = backdropFx.hueEnabled
    ? `hue-rotate(${backdropFx.hueDeg}deg) saturate(${backdropFx.satPct}%)`
    : undefined;

  const growthMode = borderFxOpts.snakeGrowthMode || 'session60m';
  const snakeStatusBadge = !headerSnakeEnabled
    ? 'Off'
    : borderFxOpts.snakePaused
      ? 'Paused'
      : (SNAKE_GROWTH_LABELS[growthMode] || '60m Fill');
  const backdropStatusBadge = !portalFxEnabled
    ? 'Off'
    : backdropFx.rbEnabled
      ? `Bubbles · ${backdropFx.rbMode}`
      : 'Calm';

  const avatarSrc = user?.avatarUrl || (user?.avatar_key ? getAvatarUrl(user.avatar_key) : null);
  const preferredColorIndex = user?.preferredUsernameColorIndex ?? user?.preferred_username_color_index ?? null;
  const colorIndex = user?.username ? getUsernameColorIndex(user.username, { preferredColorIndex }) : undefined;
  const moodText = user?.profileMoodText ?? user?.profile_mood_text ?? '';
  const moodEmoji = user?.profileMoodEmoji ?? user?.profile_mood_emoji ?? '';
  const headline = user?.profileHeadline ?? user?.profile_headline ?? '';
  const roleLabel =
    user?.role === 'admin'
      ? 'Drip Warden'
      : user?.role === 'mod'
        ? 'Drip Guardian'
        : user?.role === 'drip_nomad'
          ? 'Drip Nomad'
          : 'Driplet';
  const roleColor =
    user?.role === 'admin'
      ? 'var(--role-admin)'
      : user?.role === 'mod'
        ? 'var(--role-mod)'
        : user?.role === 'drip_nomad'
          ? '#00f5a0'
          : 'var(--role-user)';

  const idPrefix = isFull ? 'studio' : 'quick-studio';

  return (
    <div className={`errl-studio-controls${isFull ? '' : ' errl-studio-quick'}`}>
      {isFull ? (
        <div className="errl-studio-head">
          <div className="errl-studio-head__titles">
            <h3 className="section-title errl-studio-title">Theme &amp; UI Studio</h3>
            <span className="errl-studio-badge">
              {colorModeLabel} · {activeBorderLabel}
            </span>
          </div>
          <div className="errl-studio-head__actions">
            <span className="errl-studio-default-legend">
              <DefaultDot label="Default setting" />
              <span>Default</span>
            </span>
            <button
              type="button"
              className="errl-studio-reset-btn"
              onClick={handleReset}
              title="Reset to Ambient with no border FX"
            >
              Reset
            </button>
          </div>
        </div>
      ) : null}

      {/* LIVE IDENTITY & THEME PREVIEW STRIP (full mode only) */}
      {isFull && user?.username ? (
        <div
          className="errl-studio-preview"
          data-preview-mode={String(uiColorMode)}
          style={{ '--studio-preview-accent': studioAccent }}
        >
          <div
            className="errl-studio-preview__bg"
            aria-hidden="true"
            style={previewBackdropFilter ? { filter: previewBackdropFilter } : undefined}
          >
            {portalFxEnabled && backdropFx.stars ? <span className="errl-studio-preview__stars" /> : null}
            {portalFxEnabled && backdropFx.rbEnabled ? (
              <span className="errl-studio-preview__bubbles">
                <i className="b1" />
                <i className="b2" />
                <i className="b3" />
              </span>
            ) : null}
            {portalFxEnabled && backdropFx.vignette ? <span className="errl-studio-preview__vignette" /> : null}
          </div>

          <div className="errl-studio-preview__content">
            <div className={`errl-studio-preview__avatar is-${avatarFrameMode || 'glow'}`}>
              {avatarSrc ? (
                <AvatarImage
                  src={avatarSrc}
                  alt={`${user.username} avatar preview`}
                  width={42}
                  height={42}
                  className="errl-studio-preview__avatar-img"
                />
              ) : (
                <ErrlFaceSvg className="errl-studio-preview__avatar-svg" strokeWidth={1.6} />
              )}
            </div>

            <div className="errl-studio-preview__identity">
              <div className="errl-studio-preview__name-row">
                <Username name={user.username} colorIndex={colorIndex} href={false} />
                <span className="errl-studio-preview__role" style={{ color: roleColor }}>{roleLabel}</span>
              </div>
              {(moodText || moodEmoji || headline) ? (
                <div className="errl-studio-preview__sub">
                  {(moodEmoji || moodText) ? <span>{moodEmoji ? `${moodEmoji} ` : ''}{moodText}</span> : null}
                  {headline ? <span className="errl-studio-preview__headline">{headline}</span> : null}
                </div>
              ) : (
                <div className="errl-studio-preview__sub">Live preview of your avatar, handle color &amp; FX</div>
              )}
            </div>

            <div className="errl-studio-preview__chips" aria-label="Active FX summary">
              <span className="errl-studio-chip">
                {uiColorMode === 2 ? `Neon ${studioAccent.toUpperCase()}` : colorModeLabel}
              </span>
              <span className="errl-studio-chip">
                {activeBorderLabel}
              </span>
              <span className="errl-studio-chip">
                Snake: {snakeStatusBadge}
              </span>
            </div>
          </div>
        </div>
      ) : null}

      <div className="errl-studio-section">
        {/* SAVED STYLES BAR (single compact row, available in both full & quick) */}
        <div className="errl-studio-presets-bar">
          <select
            className="errl-studio-select"
            aria-label="Saved styles"
            value={selectedPresetId}
            onChange={(e) => handleApplyPreset(e.target.value)}
          >
            <option value="">
              {savedPresets.length > 0 ? 'Saved styles…' : 'No saved styles yet'}
            </option>
            {savedPresets.map((preset) => (
              <option key={preset.id} value={preset.id}>{preset.name}</option>
            ))}
          </select>
          <button
            type="button"
            className="errl-studio-reset-btn"
            onClick={() => {
              setSaveFormOpen((v) => !v);
              setPresetNameInput('');
            }}
          >
            Save
          </button>
          {selectedPresetId ? (
            <button
              type="button"
              className="errl-studio-reset-btn errl-studio-reset-btn--danger"
              onClick={handleDeletePreset}
              title="Delete selected preset"
            >
              Delete
            </button>
          ) : null}
          {!isFull ? (
            <button
              type="button"
              className="errl-studio-reset-btn"
              onClick={handleReset}
              title="Reset to Ambient with no border FX"
            >
              Reset
            </button>
          ) : null}
        </div>

        {saveFormOpen ? (
          <form className="errl-studio-preset-save-form" onSubmit={handleSavePresetSubmit}>
            <input
              type="text"
              className="errl-studio-select errl-studio-preset-input"
              maxLength={32}
              value={presetNameInput}
              onChange={(e) => setPresetNameInput(e.target.value)}
              placeholder="Name this style…"
              aria-label="Style preset name"
              autoFocus
            />
            <button type="submit" className="errl-fx-play-btn is-playing">
              Save
            </button>
            <button
              type="button"
              className="errl-studio-reset-btn"
              onClick={() => setSaveFormOpen(false)}
            >
              Cancel
            </button>
          </form>
        ) : null}

        {/* COLOR MODE */}
        <div className="errl-studio-field">
          <span>Color mode</span>
          <ThemeSwatches value={uiColorMode} defaultValue={0} onSelect={handleColorTheme} />
        </div>

        {uiColorMode === 2 ? (
          <div className="errl-studio-neon-bar">
            <span className="errl-studio-neon-bar__label">Neon accent</span>
            <input
              type="color"
              className="errl-neon-picker__color"
              value={uiBorderColor && /^#[0-9A-Fa-f]{6}$/.test(uiBorderColor) ? uiBorderColor : '#34e1ff'}
              onChange={(e) => handleNeonColor(e.target.value)}
              title="Pick neon accent color"
            />
            <input
              type="text"
              className="errl-neon-picker__hex"
              value={customNeonHexInput}
              onChange={(e) => setCustomNeonHexInput(e.target.value)}
              onBlur={handleNeonHexBlur}
              placeholder="#34e1ff"
              aria-label="Neon accent hex color"
            />
          </div>
        ) : null}

        {/* BORDER FX (PROMOTED UP FRONT) */}
        <div className="errl-studio-field">
          <div className="errl-studio-section__label-row">
            <span className="errl-studio-field__title">Border FX</span>
            {borderFxMode !== 'off' ? (
              <button
                type="button"
                className={`errl-fx-play-btn${activeBorderPaused ? ' is-paused' : ' is-playing'}`}
                aria-pressed={activeBorderPaused}
                onClick={toggleActiveBorderPause}
              >
                <span aria-hidden="true">{activeBorderPaused ? '▶' : '⏸'}</span>
                <span>{activeBorderPaused ? 'Play' : 'Pause'}</span>
              </button>
            ) : null}
          </div>
          <BorderFxChips
            value={borderFxMode}
            defaultValue="off"
            options={BORDER_FX_MODE_OPTIONS}
            onSelect={handleBorderFxMode}
            ariaLabel="Border FX options"
          />
        </div>

        {isFull && borderFxMode !== 'off' ? (
          <StudioAccordion summary={`Customize ${activeBorderLabel}`} badge={activeBorderPaused ? 'Paused' : 'Playing'}>
            <div className="errl-studio-stack">
              {borderFxMode === 'diffraction' ? (
                <>
                  <div className="errl-studio-field">
                    <span>Palette</span>
                    <PaletteChips
                      options={DIFFRACTION_PALETTE_OPTIONS}
                      value={borderFxOpts.diffPalette}
                      onSelect={(v) => patchBorderFxOpts({ diffPalette: Number(v) })}
                      ariaLabel="Diffraction palette"
                    />
                  </div>
                  <div className="errl-studio-slider-grid">
                    <StudioStepSlider
                      id={`${idPrefix}-diff-width`}
                      label="Width"
                      value={borderFxOpts.diffWidth}
                      min={1}
                      max={8}
                      step={0.5}
                      formatValue={(v) => `${v}px`}
                      accentColor={studioAccent}
                      onChange={(v) => patchBorderFxOpts({ diffWidth: v })}
                    />
                    <StudioStepSlider
                      id={`${idPrefix}-diff-speed`}
                      label="Speed"
                      value={borderFxOpts.diffSpeed}
                      min={0.5}
                      max={10}
                      step={0.5}
                      formatValue={(v) => `${v}×`}
                      accentColor="#e879f9"
                      onChange={(v) => patchBorderFxOpts({ diffSpeed: v })}
                    />
                  </div>
                  <div className="errl-studio-list">
                    <StudioToggleRow id={`${idPrefix}-diff-mirror`} label="Mirror stops" checked={borderFxOpts.diffMirror} onChange={(c) => patchBorderFxOpts({ diffMirror: c })} />
                    <StudioToggleRow id={`${idPrefix}-diff-contrast`} label="Diffract contrast" checked={borderFxOpts.diffDiffract} onChange={(c) => patchBorderFxOpts({ diffDiffract: c })} />
                    <StudioToggleRow id={`${idPrefix}-diff-rev`} label="Reverse spin" checked={borderFxOpts.diffReverse} onChange={(c) => patchBorderFxOpts({ diffReverse: c })} />
                  </div>
                </>
              ) : null}

              {borderFxMode === 'jumper' ? (
                <>
                  <div className="errl-studio-field">
                    <span>Palette</span>
                    <PaletteChips
                      options={JUMPER_PALETTE_OPTIONS}
                      value={borderFxOpts.jumpPalette}
                      onSelect={(v) => patchBorderFxOpts({ jumpPalette: v })}
                      ariaLabel="Gradient jumper palette"
                    />
                  </div>
                  <div className="errl-studio-slider-grid">
                    <StudioStepSlider
                      id={`${idPrefix}-jump-width`}
                      label="Width"
                      value={borderFxOpts.jumpWidth}
                      min={1}
                      max={8}
                      step={0.5}
                      formatValue={(v) => `${v}px`}
                      accentColor={studioAccent}
                      onChange={(v) => patchBorderFxOpts({ jumpWidth: v })}
                    />
                    <StudioStepSlider
                      id={`${idPrefix}-jump-speed`}
                      label="Speed"
                      value={borderFxOpts.jumpSpeed}
                      min={0.5}
                      max={10}
                      step={0.5}
                      formatValue={(v) => `${v}×`}
                      accentColor="#e879f9"
                      onChange={(v) => patchBorderFxOpts({ jumpSpeed: v })}
                    />
                  </div>
                  <div className="errl-studio-list">
                    <StudioToggleRow id={`${idPrefix}-jump-enabled`} label="Quantum Jump" checked={borderFxOpts.jumpEnabled} onChange={(c) => patchBorderFxOpts({ jumpEnabled: c })} />
                    <StudioToggleRow id={`${idPrefix}-jump-mirror`} label="Mirror stops" checked={borderFxOpts.jumpMirror} onChange={(c) => patchBorderFxOpts({ jumpMirror: c })} />
                    <StudioToggleRow id={`${idPrefix}-jump-repeat`} label="Repeating conic" checked={borderFxOpts.jumpDiffract} onChange={(c) => patchBorderFxOpts({ jumpDiffract: c })} />
                    <StudioToggleRow id={`${idPrefix}-jump-rev`} label="Reverse spin" checked={Boolean(borderFxOpts.jumpReverse)} onChange={(c) => patchBorderFxOpts({ jumpReverse: c })} />
                  </div>
                  {borderFxOpts.jumpEnabled ? (
                    <StudioStepSlider
                      id={`${idPrefix}-jump-timer`}
                      label="Jump timer"
                      min={1}
                      max={20}
                      step={0.5}
                      value={borderFxOpts.jumpIntervalSec}
                      formatValue={(v) => `${v}s`}
                      accentColor={studioAccent}
                      onChange={(v) => patchBorderFxOpts({ jumpIntervalSec: v })}
                    />
                  ) : null}
                </>
              ) : null}

              {borderFxMode === 'static' ? (
                <>
                  <label className="errl-studio-field">
                    <span>Target</span>
                    <select
                      className="errl-studio-select"
                      value={borderFxOpts.staticTarget || 'border'}
                      onChange={(e) => patchBorderFxOpts({ staticTarget: e.target.value })}
                    >
                      <option value="border">Border only</option>
                      <option value="header">Header only</option>
                      <option value="border-crt">Border + Subtle CRT</option>
                    </select>
                  </label>
                  <div className="errl-studio-slider-grid errl-studio-slider-grid--3">
                    <StudioStepSlider
                      id={`${idPrefix}-static-density`}
                      label="Density"
                      value={borderFxOpts.staticFreq}
                      min={0.15}
                      max={0.95}
                      step={0.05}
                      formatValue={(v) => v.toFixed(2)}
                      accentColor={studioAccent}
                      onChange={(v) => patchBorderFxOpts({ staticFreq: v })}
                    />
                    <StudioStepSlider
                      id={`${idPrefix}-static-width`}
                      label="Width"
                      value={borderFxOpts.staticWidth}
                      min={1}
                      max={6}
                      step={1}
                      formatValue={(v) => `${v}px`}
                      accentColor="#e879f9"
                      onChange={(v) => patchBorderFxOpts({ staticWidth: v })}
                    />
                    <StudioStepSlider
                      id={`${idPrefix}-static-bright`}
                      label="Bright"
                      value={borderFxOpts.staticBrightness}
                      min={0.5}
                      max={2.2}
                      step={0.1}
                      formatValue={(v) => v.toFixed(1)}
                      accentColor="#00f5a0"
                      onChange={(v) => patchBorderFxOpts({ staticBrightness: v })}
                    />
                  </div>
                  <div className="errl-studio-list">
                    <StudioToggleRow id={`${idPrefix}-static-mono`} label="Monochrome grain" checked={borderFxOpts.staticMono} onChange={(c) => patchBorderFxOpts({ staticMono: c })} />
                  </div>
                  {!borderFxOpts.staticMono ? (
                    <label className="errl-studio-inline-color">
                      <span>Tint color</span>
                      <input
                        type="color"
                        className="errl-fx-tune__color"
                        value={borderFxOpts.staticColor}
                        onChange={(e) => patchBorderFxOpts({ staticColor: e.target.value })}
                      />
                    </label>
                  ) : null}
                  {borderFxOpts.staticAnimated ? (
                    <StudioStepSlider
                      id={`${idPrefix}-static-speed`}
                      label="Anim speed"
                      min={0}
                      max={100}
                      step={5}
                      value={borderFxOpts.staticAnimSpeed}
                      formatValue={(v) => `${v}`}
                      accentColor={studioAccent}
                      onChange={(v) => patchBorderFxOpts({ staticAnimSpeed: v })}
                    />
                  ) : null}
                </>
              ) : null}

              {borderFxMode === 'snake-css' ? (
                <>
                  <div className="errl-studio-slider-grid">
                    <StudioStepSlider
                      id={`${idPrefix}-css-snake-width`}
                      label="Width"
                      value={borderFxOpts.cssSnakeWidth}
                      min={1}
                      max={8}
                      step={0.5}
                      formatValue={(v) => `${v}px`}
                      accentColor={studioAccent}
                      onChange={(v) => patchBorderFxOpts({ cssSnakeWidth: v })}
                    />
                    <StudioStepSlider
                      id={`${idPrefix}-css-snake-speed`}
                      label="Speed"
                      value={borderFxOpts.cssSnakeSpeed}
                      min={0.5}
                      max={8}
                      step={0.5}
                      formatValue={(v) => `${v}×`}
                      accentColor="#e879f9"
                      onChange={(v) => patchBorderFxOpts({ cssSnakeSpeed: v })}
                    />
                  </div>
                  <div className="errl-studio-list">
                    <StudioToggleRow id={`${idPrefix}-css-snake-rev`} label="Reverse direction" checked={borderFxOpts.cssSnakeReverse} onChange={(c) => patchBorderFxOpts({ cssSnakeReverse: c })} />
                  </div>
                </>
              ) : null}
            </div>
          </StudioAccordion>
        ) : null}

        {/* AVATAR BORDER (full mode only) */}
        {isFull && user?.username ? (
          <div className="errl-studio-field">
            <span>Avatar border &amp; username preview</span>
            <AvatarFramePicker
              value={avatarFrameMode || 'glow'}
              defaultValue="glow"
              onSelect={setAvatarFrameMode}
              avatarSrc={avatarSrc}
              username={user.username}
              usernameColorIndex={colorIndex}
            />
          </div>
        ) : null}

        {/* FLAT TOGGLE LIST */}
        <div className="errl-studio-list">
          <StudioToggleRow
            id={`${idPrefix}-invert-colors`}
            label="Invert colors (Light)"
            checked={uiInvertColors}
            onChange={(checked) => persistUiPrefs({ invertColors: checked })}
          />
          <StudioToggleRow
            id={`${idPrefix}-portal-fx`}
            label="Forum backdrop & bubbles"
            isDefault={true}
            checked={portalFxEnabled}
            onChange={handlePortalFx}
          />
          <StudioToggleRow
            id={`${idPrefix}-header-orbit`}
            label="Header Bubble Snake"
            isDefault={true}
            checked={headerSnakeEnabled}
            onChange={handleHeaderSnake}
          />
        </div>

        {/* BASIC DROPDOWN (full mode only) */}
        {isFull && user ? (
          <label className="errl-studio-field">
            <span>Default landing page</span>
            <select
              className="errl-studio-select"
              value={defaultLandingPage}
              onChange={(e) => handleLandingChange(e.target.value)}
            >
              <option value="feed">Feed (Default)</option>
              <option value="home">Home</option>
            </select>
          </label>
        ) : null}
      </div>

      {/* ADVANCED ACCORDIONS (full mode only — closed by default) */}
      {isFull ? (
        <>
          <div className="errl-studio-divider" />
          <div className="errl-studio-accordions">
            <h4 className="errl-settings-label" style={{ margin: '0 0 2px' }}>Advanced Controls</h4>

            {/* ACCORDION 1: Header Bubble Snake */}
            <StudioAccordion summary="Header Bubble Snake" badge={snakeStatusBadge}>
              <div className="errl-studio-stack">
                <div className="errl-studio-bar">
                  <label className="errl-studio-field" style={{ flex: 1 }}>
                    <span>Orbit head</span>
                    <select
                      className="errl-studio-select"
                      value={borderFxOpts.snakeHead || 'auto'}
                      onChange={(e) => handleHeaderHeadSelect(e.target.value)}
                    >
                      <option value="auto">Auto (Avatar / Errl) — Default</option>
                      <option value="avatar">My Avatar</option>
                      <option value="errl">Errl SVG</option>
                      <option value="both">Errl + Avatar</option>
                      <option value="bubbles">Bubbles only</option>
                    </select>
                  </label>
                  {headerSnakeEnabled ? (
                    <button
                      type="button"
                      className={`errl-fx-play-btn${borderFxOpts.snakePaused ? ' is-paused' : ' is-playing'}`}
                      aria-pressed={Boolean(borderFxOpts.snakePaused)}
                      onClick={() => patchBorderFxOpts({ snakePaused: !borderFxOpts.snakePaused })}
                    >
                      <span aria-hidden="true">{borderFxOpts.snakePaused ? '▶' : '⏸'}</span>
                      <span>{borderFxOpts.snakePaused ? 'Play' : 'Pause'}</span>
                    </button>
                  ) : null}
                </div>

                <div className="errl-studio-field">
                  <span>Growth / fill mode</span>
                  <SegmentedPills
                    options={SNAKE_GROWTH_OPTIONS}
                    defaultValue="session60m"
                    value={growthMode}
                    disabled={!headerSnakeEnabled}
                    onSelect={(v) => patchBorderFxOpts({ snakeGrowthMode: v })}
                    ariaLabel="Header snake growth mode"
                  />
                </div>

                <div className="errl-studio-slider-grid errl-studio-slider-grid--3">
                  <StudioStepSlider
                    id={`${idPrefix}-snake-speed`}
                    label="Speed"
                    value={borderFxOpts.snakeSpeed}
                    min={0.05}
                    max={5.0}
                    step={0.05}
                    formatValue={(v) => `${v.toFixed(2)}×`}
                    accentColor="#e879f9"
                    disabled={!headerSnakeEnabled}
                    onChange={(v) => patchBorderFxOpts({ snakeSpeed: v })}
                  />
                  <StudioStepSlider
                    id={`${idPrefix}-snake-rail`}
                    label="Rail"
                    value={borderFxOpts.snakeRailWidth}
                    min={0}
                    max={8}
                    step={1}
                    formatValue={(v) => (v === 0 ? 'Off' : `${v}px`)}
                    accentColor="#00f5a0"
                    disabled={!headerSnakeEnabled}
                    onChange={(v) => patchBorderFxOpts({ snakeRailWidth: v })}
                  />
                  <StudioStepSlider
                    id={`${idPrefix}-snake-trail`}
                    label="Manual fill"
                    value={borderFxOpts.snakeCount}
                    min={0}
                    max={100}
                    step={1}
                    formatValue={(v) => (growthMode !== 'manual' ? 'Auto' : (v === 0 ? 'Solo' : `${v}%`))}
                    accentColor={studioAccent}
                    disabled={!headerSnakeEnabled || growthMode !== 'manual'}
                    onChange={(v) => patchBorderFxOpts({ snakeCount: v })}
                  />
                </div>
              </div>
            </StudioAccordion>

            {/* ACCORDION 2: Forum Backdrop & Bubbles */}
            <StudioAccordion summary="Forum Backdrop & Bubbles" badge={backdropStatusBadge}>
              <div className="errl-studio-stack">
                <p className="errl-studio-note">
                  Forum backdrop only — won&apos;t overwrite your errl.wtf Portal settings.
                </p>

                <div className="errl-studio-list">
                  <StudioToggleRow
                    id={`${idPrefix}-bg-hue-enabled`}
                    label="Hue filter"
                    checked={backdropFx.hueEnabled}
                    onChange={(checked) => patchBackdropFx({ hueEnabled: checked })}
                  />
                  <StudioToggleRow
                    id={`${idPrefix}-bg-stars`}
                    label="Starfield"
                    isDefault={true}
                    checked={backdropFx.stars}
                    onChange={(checked) => patchBackdropFx({ stars: checked })}
                  />
                  <StudioToggleRow
                    id={`${idPrefix}-bg-vignette`}
                    label="Cosmic vignette"
                    isDefault={true}
                    checked={backdropFx.vignette}
                    onChange={(checked) => patchBackdropFx({ vignette: checked })}
                  />
                  <StudioToggleRow
                    id={`${idPrefix}-bg-bubbles`}
                    label="Rising bubbles"
                    isDefault={true}
                    checked={backdropFx.rbEnabled}
                    onChange={(checked) => patchBackdropFx({ rbEnabled: checked })}
                  />
                </div>

                <label className="errl-studio-field">
                  <span>Bubble interaction</span>
                  <select
                    className="errl-studio-select"
                    value={backdropFx.rbMode}
                    disabled={!backdropFx.rbEnabled}
                    onChange={(e) => patchBackdropFx({ rbMode: e.target.value })}
                  >
                    <option value="ambient">Ambient Drift (Default)</option>
                    <option value="classic">Drag &amp; Fling</option>
                    <option value="pop">Pop Bubbles</option>
                  </select>
                </label>

                <div className="errl-studio-slider-grid">
                  <StudioStepSlider
                    id={`${idPrefix}-bg-hue`}
                    label="Hue"
                    value={backdropFx.hueDeg}
                    min={0}
                    max={360}
                    step={5}
                    formatValue={(v) => `${Math.round(v)}°`}
                    accentColor={studioAccent}
                    onChange={(v) => patchBackdropFx({ hueDeg: v, hueEnabled: true })}
                  />
                  <StudioStepSlider
                    id={`${idPrefix}-bg-sat`}
                    label="Saturation"
                    value={backdropFx.satPct}
                    min={0}
                    max={200}
                    step={5}
                    formatValue={(v) => `${Math.round(v)}%`}
                    accentColor="#e879f9"
                    onChange={(v) => patchBackdropFx({ satPct: v, hueEnabled: true })}
                  />
                </div>

                <div className="errl-studio-slider-grid">
                  <StudioStepSlider
                    id={`${idPrefix}-bg-density`}
                    label="Bubble density"
                    min={0.3}
                    max={2.0}
                    step={0.1}
                    value={backdropFx.rbDensity}
                    disabled={!backdropFx.rbEnabled}
                    formatValue={(v) => `${v.toFixed(1)}×`}
                    accentColor={studioAccent}
                    onChange={(v) => patchBackdropFx({ rbDensity: v })}
                  />
                  <StudioStepSlider
                    id={`${idPrefix}-bg-speed`}
                    label="Rise speed"
                    min={0.25}
                    max={2.5}
                    step={0.05}
                    value={backdropFx.rbSpeed}
                    disabled={!backdropFx.rbEnabled}
                    formatValue={(v) => `${v.toFixed(2)}×`}
                    accentColor={studioAccent}
                    onChange={(v) => patchBackdropFx({ rbSpeed: v })}
                  />
                </div>
              </div>
            </StudioAccordion>
          </div>
        </>
      ) : null}

      {status.message ? (
        <div
          className={`errl-studio-notice${status.type === 'error' ? ' is-error' : ''}`}
          role="status"
          aria-live="polite"
        >
          {status.message}
        </div>
      ) : null}
    </div>
  );
}
