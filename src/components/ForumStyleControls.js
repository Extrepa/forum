'use client';

import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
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
import { roleColorVar, roleDisplayLabel } from '../lib/roles';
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
import { clearStylePreview, setStylePreview } from '../lib/stylePreviewBus';
import {
  BorderFxChips,
  DefaultDot,
  PaletteChips,
  SegmentedPills,
  StudioAccordion,
  StudioStepSlider,
  StudioToggleRow,
  ThemeSwatches,
} from './CompactFxControls';
import { MobileSliderLockGroup, useMobileSliderLockPref } from './MobileSliderGuard';
import DeleteConfirmModal from './DeleteConfirmModal';

const STUDIO_PREVIEW_KEYS = [
  'uiColorMode',
  'uiBorderColor',
  'uiInvertColors',
  'portalFxEnabled',
  'borderFxMode',
  'headerSnakeEnabled',
  'borderFxOpts',
  'backdropFx',
];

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

function shallowEqualObj(a, b) {
  if (a === b) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
  const keysA = Object.keys(a);
  const keysB = Object.keys(b);
  if (keysA.length !== keysB.length) return false;
  for (let i = 0; i < keysA.length; i += 1) {
    const k = keysA[i];
    if (a[k] !== b[k]) return false;
  }
  return true;
}

function normalizeHexColor(val) {
  return typeof val === 'string' && /^#[0-9A-Fa-f]{6}$/.test(val) ? val : '#34e1ff';
}

function buildSnapshot({
  uiColorMode,
  uiBorderColor,
  uiInvertColors,
}) {
  let portalFxEnabled = true;
  let borderFxMode = 'off';
  let headerSnakeEnabled = false;
  let borderFxOpts = { ...DEFAULT_BORDER_FX_OPTS };
  let backdropFx = { ...DEFAULT_BACKDROP_FX };

  if (typeof window !== 'undefined') {
    try {
      portalFxEnabled = window.localStorage.getItem('errl_forum_portal_fx') !== '0';
      borderFxMode = window.localStorage.getItem(FORUM_BORDER_FX_KEY) || 'off';
      headerSnakeEnabled = readHeaderSnakeEnabled();
      borderFxOpts = readBorderFxOpts();
      backdropFx = readBackdropFxPrefs();
    } catch {
      // ignore storage errors
    }
  }

  return {
    colorMode: Number(uiColorMode ?? 0),
    borderColor: normalizeHexColor(uiBorderColor),
    invertColors: Boolean(uiInvertColors),
    portalFxEnabled,
    borderFxMode,
    headerSnakeEnabled,
    borderFxOpts,
    backdropFx,
  };
}

function getDirtyKeys(draft, saved) {
  const keys = [];
  if (draft.colorMode !== saved.colorMode) keys.push('colorMode');
  if (normalizeHexColor(draft.borderColor) !== normalizeHexColor(saved.borderColor)) keys.push('borderColor');
  if (Boolean(draft.invertColors) !== Boolean(saved.invertColors)) keys.push('invertColors');
  if (Boolean(draft.portalFxEnabled) !== Boolean(saved.portalFxEnabled)) keys.push('portalFxEnabled');
  if (draft.borderFxMode !== saved.borderFxMode) keys.push('borderFxMode');
  if (Boolean(draft.headerSnakeEnabled) !== Boolean(saved.headerSnakeEnabled)) keys.push('headerSnakeEnabled');
  if (!shallowEqualObj(draft.borderFxOpts, saved.borderFxOpts)) keys.push('borderFxOpts');
  if (!shallowEqualObj(draft.backdropFx, saved.backdropFx)) keys.push('backdropFx');
  return keys;
}

function isAmbientDefault(snap) {
  return (
    Number(snap.colorMode) === 0 &&
    normalizeHexColor(snap.borderColor) === '#34e1ff' &&
    !snap.invertColors &&
    Boolean(snap.portalFxEnabled) &&
    snap.borderFxMode === 'off' &&
    !snap.headerSnakeEnabled &&
    shallowEqualObj(snap.borderFxOpts, DEFAULT_BORDER_FX_OPTS) &&
    shallowEqualObj(snap.backdropFx, DEFAULT_BACKDROP_FX)
  );
}

/**
 * Reusable, modal-ready Forum UI & FX controls (draft-first).
 * Edits preview live in memory via stylePreviewBus and are NEVER saved to
 * localStorage or the server until the user explicitly clicks Save.
 */
export default function ForumStyleControls({
  user = null,
  mode = 'full',
  controllerRef = null,
  onDirtyChange = null,
  hideSaveBar = false,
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
  } = useUiPrefs();

  const [savedSnapshot, setSavedSnapshot] = useState(() =>
    buildSnapshot({
      uiColorMode,
      uiBorderColor,
      uiInvertColors,
    }),
  );
  const [draft, setDraft] = useState(() =>
    buildSnapshot({
      uiColorMode,
      uiBorderColor,
      uiInvertColors,
    }),
  );
  const [customNeonHexInput, setCustomNeonHexInput] = useState(normalizeHexColor(uiBorderColor));
  const [savedPresets, setSavedPresets] = useState([]);
  const [selectedPresetId, setSelectedPresetId] = useState('');
  const [saveFormOpen, setSaveFormOpen] = useState(false);
  const [presetNameInput, setPresetNameInput] = useState('');
  const [pendingPresetDelete, setPendingPresetDelete] = useState(null);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState({ type: 'idle', message: null });
  const noticeTimerRef = useRef(null);

  const dirtyKeys = useMemo(() => getDirtyKeys(draft, savedSnapshot), [draft, savedSnapshot]);
  const isDirty = dirtyKeys.length > 0;
  const isDirtyRef = useRef(isDirty);
  isDirtyRef.current = isDirty;

  // Hydrate saved snapshot & presets on mount; refresh on external storage changes ONLY when clean
  useEffect(() => {
    const syncFromStorage = () => {
      if (isDirtyRef.current) return;
      const next = buildSnapshot({
        uiColorMode,
        uiBorderColor,
        uiInvertColors,
      });
      setSavedSnapshot(next);
      setDraft(next);
      setCustomNeonHexInput(normalizeHexColor(next.borderColor));
    };
    const syncPresets = () => setSavedPresets(readStudioPresets());

    syncFromStorage();
    syncPresets();
    window.addEventListener(BORDER_FX_EVENT, syncFromStorage);
    window.addEventListener('errl:fx-changed', syncFromStorage);
    window.addEventListener(STUDIO_PRESETS_EVENT, syncPresets);
    window.addEventListener('storage', syncFromStorage);
    window.addEventListener('storage', syncPresets);
    return () => {
      window.removeEventListener(BORDER_FX_EVENT, syncFromStorage);
      window.removeEventListener('errl:fx-changed', syncFromStorage);
      window.removeEventListener(STUDIO_PRESETS_EVENT, syncPresets);
      window.removeEventListener('storage', syncFromStorage);
      window.removeEventListener('storage', syncPresets);
    };
  }, [uiColorMode, uiBorderColor, uiInvertColors]);

  // Clear in-memory preview overrides and pending notice timers on unmount
  useEffect(() => () => {
    if (noticeTimerRef.current) {
      window.clearTimeout(noticeTimerRef.current);
      noticeTimerRef.current = null;
    }
    clearStylePreview(STUDIO_PREVIEW_KEYS);
  }, []);

  // Notify parent container (AccountSettings / SiteHeader) of dirty state changes
  useEffect(() => {
    if (typeof onDirtyChange === 'function') {
      onDirtyChange({ dirty: isDirty, count: dirtyKeys.length, saving });
    }
  }, [isDirty, dirtyKeys.length, saving, onDirtyChange]);

  const showNotice = useCallback((type, message, { autoClearMs = 0 } = {}) => {
    if (noticeTimerRef.current) {
      window.clearTimeout(noticeTimerRef.current);
      noticeTimerRef.current = null;
    }
    setStatus({ type, message });
    if (autoClearMs > 0 && message) {
      noticeTimerRef.current = window.setTimeout(() => {
        noticeTimerRef.current = null;
        setStatus({ type: 'idle', message: null });
      }, autoClearMs);
    }
  }, []);

  const clearNotice = useCallback(() => {
    if (noticeTimerRef.current) {
      window.clearTimeout(noticeTimerRef.current);
      noticeTimerRef.current = null;
    }
    setStatus({ type: 'idle', message: null });
  }, []);

  const pushPreview = useCallback((nextDraft) => {
    setStylePreview({
      uiColorMode: nextDraft.colorMode,
      uiBorderColor: nextDraft.borderColor,
      uiInvertColors: nextDraft.invertColors,
      portalFxEnabled: nextDraft.portalFxEnabled,
      borderFxMode: nextDraft.borderFxMode,
      headerSnakeEnabled: nextDraft.headerSnakeEnabled,
      borderFxOpts: nextDraft.borderFxOpts,
      backdropFx: nextDraft.backdropFx,
    });
  }, []);

  const updateDraft = useCallback(
    (updater, { preview = true } = {}) => {
      setSelectedPresetId('');
      setDraft((prev) => {
        const next = typeof updater === 'function' ? updater(prev) : { ...prev, ...updater };
        if (preview) pushPreview(next);
        return next;
      });
    },
    [pushPreview],
  );

  const patchBorderFxOpts = (patch) => {
    updateDraft((prev) => ({
      ...prev,
      borderFxOpts: { ...prev.borderFxOpts, ...patch },
    }));
  };

  const patchBackdropFx = (patch) => {
    updateDraft((prev) => ({
      ...prev,
      backdropFx: { ...prev.backdropFx, ...patch },
    }));
  };

  const handleColorTheme = (nextMode) => {
    updateDraft((prev) => {
      const nextBorder = nextMode === 2 ? normalizeHexColor(prev.borderColor) : prev.borderColor;
      if (nextMode === 2) setCustomNeonHexInput(nextBorder);
      return {
        ...prev,
        colorMode: nextMode,
        borderColor: nextBorder,
      };
    });
  };

  const handleNeonColor = (hex) => {
    const normalized = normalizeHexColor(hex);
    setCustomNeonHexInput(normalized);
    updateDraft({ borderColor: normalized });
  };

  const handleNeonHexBlur = () => {
    const v = customNeonHexInput.trim();
    const withHash = v.startsWith('#') ? v : v ? `#${v}` : '';
    const normalized = /^#[0-9A-Fa-f]{6}$/.test(withHash)
      ? withHash
      : normalizeHexColor(draft.borderColor);
    setCustomNeonHexInput(normalized);
    if (normalized !== draft.borderColor) {
      updateDraft({ borderColor: normalized });
    }
  };

  const handlePortalFx = (next) => {
    updateDraft({ portalFxEnabled: next });
  };

  const handleBorderFxMode = (next) => {
    updateDraft({ borderFxMode: next });
  };

  const handleHeaderSnake = (next) => {
    updateDraft({ headerSnakeEnabled: next });
  };

  const handleHeaderHeadSelect = (nextHead) => {
    updateDraft((prev) => ({
      ...prev,
      headerSnakeEnabled: true,
      borderFxOpts: { ...prev.borderFxOpts, snakeHead: nextHead },
    }));
  };

  const handleApplyPreset = (presetId) => {
    setSelectedPresetId(presetId);
    if (!presetId) return;
    const found = savedPresets.find((p) => p.id === presetId);
    if (!found) return;
    const snap = found.snapshot || {};
    const nextBorderColor = normalizeHexColor(snap.borderColor);
    setCustomNeonHexInput(nextBorderColor);
    setDraft((prev) => {
      const next = {
        ...prev,
        colorMode: Number(snap.colorMode ?? 0),
        borderColor: nextBorderColor,
        invertColors: Boolean(snap.invertColors),
        borderFxMode: snap.borderFxMode || 'off',
        borderFxOpts: { ...DEFAULT_BORDER_FX_OPTS, ...(snap.borderFxOpts || {}) },
        headerSnakeEnabled: Boolean(snap.headerSnakeEnabled),
        portalFxEnabled: snap.portalFxEnabled !== false,
        backdropFx: { ...DEFAULT_BACKDROP_FX, ...(snap.backdropFx || {}) },
      };
      pushPreview(next);
      return next;
    });
    showNotice('info', `Previewing "${found.name}" — click Save changes to keep.`);
  };

  const handleSavePresetSubmit = (e) => {
    e.preventDefault();
    const res = saveStudioPreset(presetNameInput, {
      colorMode: draft.colorMode,
      borderColor: draft.borderColor,
      invertColors: draft.invertColors,
      borderFxMode: draft.borderFxMode,
      borderFxOpts: draft.borderFxOpts,
      headerSnakeEnabled: draft.headerSnakeEnabled,
      portalFxEnabled: draft.portalFxEnabled,
      backdropFx: draft.backdropFx,
    });
    if (!res.ok) {
      showNotice('error', res.error || 'Could not save preset.');
      return;
    }
    setSavedPresets(res.presets);
    setSelectedPresetId(res.preset.id);
    setPresetNameInput('');
    setSaveFormOpen(false);
    showNotice(
      'success',
      `Saved preset "${res.preset.name}".${isDirty ? ' Click Save changes to apply permanently.' : ''}`,
    );
  };

  const handleDeletePreset = () => {
    if (!selectedPresetId) return;
    const found = savedPresets.find((p) => p.id === selectedPresetId);
    if (!found) return;
    setPendingPresetDelete(found);
  };

  const confirmDeletePreset = () => {
    if (!pendingPresetDelete) return;
    const target = pendingPresetDelete;
    const next = deleteStudioPreset(target.id);
    setSavedPresets(next);
    setSelectedPresetId('');
    setPendingPresetDelete(null);
    showNotice('success', `Deleted preset "${target.name}".`);
  };

  const handleReset = () => {
    setSelectedPresetId('');
    setSaveFormOpen(false);
    setCustomNeonHexInput('#34e1ff');
    const next = {
      ...draft,
      colorMode: 0,
      borderColor: '#34e1ff',
      invertColors: false,
      portalFxEnabled: true,
      backdropFx: { ...DEFAULT_BACKDROP_FX },
      borderFxMode: 'off',
      headerSnakeEnabled: false,
      borderFxOpts: { ...DEFAULT_BORDER_FX_OPTS },
    };
    setDraft(next);
    pushPreview(next);
    showNotice('info', 'Reset previewed — click Save changes to keep or Discard.');
  };

  const saveChanges = useCallback(async () => {
    if (!isDirtyRef.current) {
      clearStylePreview(STUDIO_PREVIEW_KEYS);
      clearNotice();
      return { ok: true };
    }
    setSaving(true);
    try {
      const uiPrefsChanged =
        draft.colorMode !== savedSnapshot.colorMode ||
        normalizeHexColor(draft.borderColor) !== normalizeHexColor(savedSnapshot.borderColor) ||
        Boolean(draft.invertColors) !== Boolean(savedSnapshot.invertColors);

      if (uiPrefsChanged) {
        const res = await fetch('/api/auth/ui-prefs', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            colorMode: draft.colorMode,
            borderColor: normalizeHexColor(draft.borderColor),
            invertColors: Boolean(draft.invertColors),
          }),
        });
        if (!res.ok) {
          throw new Error('Could not save display settings.');
        }
        setUiColorMode(draft.colorMode);
        setUiBorderColor(normalizeHexColor(draft.borderColor));
        setUiInvertColors(Boolean(draft.invertColors));
      }

      const fxChanged =
        Boolean(draft.portalFxEnabled) !== Boolean(savedSnapshot.portalFxEnabled) ||
        !shallowEqualObj(draft.backdropFx, savedSnapshot.backdropFx);
      const borderChanged =
        draft.borderFxMode !== savedSnapshot.borderFxMode ||
        Boolean(draft.headerSnakeEnabled) !== Boolean(savedSnapshot.headerSnakeEnabled) ||
        !shallowEqualObj(draft.borderFxOpts, savedSnapshot.borderFxOpts);

      if (draft.backdropFx !== savedSnapshot.backdropFx && !shallowEqualObj(draft.backdropFx, savedSnapshot.backdropFx)) {
        if (shallowEqualObj(draft.backdropFx, DEFAULT_BACKDROP_FX)) {
          resetForumBackdropFxPrefs();
        } else {
          saveBackdropFxPrefs(draft.backdropFx);
        }
      }

      try {
        if (Boolean(draft.portalFxEnabled) !== Boolean(savedSnapshot.portalFxEnabled)) {
          window.localStorage.setItem('errl_forum_portal_fx', draft.portalFxEnabled ? '1' : '0');
        }
        if (draft.borderFxMode !== savedSnapshot.borderFxMode) {
          window.localStorage.setItem(FORUM_BORDER_FX_KEY, draft.borderFxMode);
        }
        if (Boolean(draft.headerSnakeEnabled) !== Boolean(savedSnapshot.headerSnakeEnabled)) {
          window.localStorage.setItem(FORUM_HEADER_SNAKE_KEY, draft.headerSnakeEnabled ? '1' : '0');
        }
        if (!shallowEqualObj(draft.borderFxOpts, savedSnapshot.borderFxOpts)) {
          saveBorderFxOpts(draft.borderFxOpts);
        }
        if (isAmbientDefault(draft)) {
          window.localStorage.setItem(FX_INTENSITY_KEY, 'ambient');
          document.documentElement.dataset.fxIntensity = 'ambient';
        }
      } catch {
        // ignore storage errors
      }

      clearStylePreview(STUDIO_PREVIEW_KEYS);
      setSavedSnapshot({ ...draft });

      if (fxChanged) {
        window.dispatchEvent(new Event('errl:fx-changed'));
      }
      if (borderChanged) {
        window.dispatchEvent(new Event(BORDER_FX_EVENT));
      }

      if (hideSaveBar) {
        clearNotice();
      } else {
        showNotice('success', 'Settings saved.', { autoClearMs: 3500 });
      }
      return { ok: true };
    } catch (err) {
      const msg = err.message || 'Could not save settings.';
      if (hideSaveBar) {
        clearNotice();
      } else {
        showNotice('error', msg);
      }
      return { ok: false, error: msg };
    } finally {
      setSaving(false);
    }
  }, [
    clearNotice,
    draft,
    hideSaveBar,
    savedSnapshot,
    setUiBorderColor,
    setUiColorMode,
    setUiInvertColors,
    showNotice,
  ]);

  const discardChanges = useCallback(() => {
    setSelectedPresetId('');
    setSaveFormOpen(false);
    setDraft({ ...savedSnapshot });
    setCustomNeonHexInput(normalizeHexColor(savedSnapshot.borderColor));
    clearStylePreview(STUDIO_PREVIEW_KEYS);
    if (hideSaveBar) {
      clearNotice();
    } else {
      showNotice('info', 'Unsaved changes discarded.', { autoClearMs: 3500 });
    }
  }, [clearNotice, hideSaveBar, savedSnapshot, showNotice]);

  useEffect(() => {
    if (!controllerRef) return;
    controllerRef.current = {
      save: saveChanges,
      discard: discardChanges,
    };
  }, [controllerRef, saveChanges, discardChanges]);

  const {
    colorMode: draftColorMode,
    borderColor: draftBorderColor,
    invertColors: draftInvertColors,
    portalFxEnabled: draftPortalFxEnabled,
    borderFxMode: draftBorderFxMode,
    headerSnakeEnabled: draftHeaderSnakeEnabled,
    borderFxOpts: draftBorderFxOpts,
    backdropFx: draftBackdropFx,
  } = draft;
  const { enabled: mobileSliderLockEnabled, setEnabled: setMobileSliderLockEnabled } = useMobileSliderLockPref();

  const activeBorderPaused =
    draftBorderFxMode === 'diffraction'
      ? Boolean(draftBorderFxOpts.diffPaused)
      : draftBorderFxMode === 'jumper'
        ? Boolean(draftBorderFxOpts.jumpPaused)
        : draftBorderFxMode === 'static'
          ? !draftBorderFxOpts.staticAnimated
          : draftBorderFxMode === 'snake-css'
            ? Boolean(draftBorderFxOpts.cssSnakePaused)
            : false;

  const toggleActiveBorderPause = () => {
    if (draftBorderFxMode === 'diffraction') patchBorderFxOpts({ diffPaused: !draftBorderFxOpts.diffPaused });
    else if (draftBorderFxMode === 'jumper') patchBorderFxOpts({ jumpPaused: !draftBorderFxOpts.jumpPaused });
    else if (draftBorderFxMode === 'static') patchBorderFxOpts({ staticAnimated: !draftBorderFxOpts.staticAnimated });
    else if (draftBorderFxMode === 'snake-css') patchBorderFxOpts({ cssSnakePaused: !draftBorderFxOpts.cssSnakePaused });
  };

  const colorModeLabel = draftColorMode === 1 ? 'Mono' : draftColorMode === 2 ? 'Neon' : 'Rainbow';
  const activeBorderLabel = BORDER_FX_LABELS[draftBorderFxMode] || 'Border Off';
  const studioAccent = draftColorMode === 1 ? '#e5eef7' : normalizeHexColor(draftBorderColor);
  const previewBackdropFilter = draftBackdropFx.hueEnabled
    ? `hue-rotate(${draftBackdropFx.hueDeg}deg) saturate(${draftBackdropFx.satPct}%)`
    : undefined;

  const growthMode = draftBorderFxOpts.snakeGrowthMode || 'session60m';
  const snakeStatusBadge = !draftHeaderSnakeEnabled
    ? 'Off'
    : draftBorderFxOpts.snakePaused
      ? 'Paused'
      : (SNAKE_GROWTH_LABELS[growthMode] || '60m Fill');
  const backdropStatusBadge = !draftPortalFxEnabled
    ? 'Off'
    : draftBackdropFx.rbEnabled
      ? `Bubbles · ${draftBackdropFx.rbMode}`
      : 'Calm';

  const avatarSrc = user?.avatarUrl || (user?.avatar_key ? getAvatarUrl(user.avatar_key) : null);
  const preferredColorIndex = user?.preferredUsernameColorIndex ?? user?.preferred_username_color_index ?? null;
  const colorIndex = user?.username ? getUsernameColorIndex(user.username, { preferredColorIndex }) : undefined;
  const moodText = user?.profileMoodText ?? user?.profile_mood_text ?? '';
  const moodEmoji = user?.profileMoodEmoji ?? user?.profile_mood_emoji ?? '';
  const headline = user?.profileHeadline ?? user?.profile_headline ?? '';
  const roleLabel = roleDisplayLabel(user?.role);
  const roleColor = roleColorVar(user?.role);

  const idPrefix = isFull ? 'studio' : 'quick-studio';

  const presetsControls = (
    <>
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
          + Preset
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
            title="Preview Ambient with no border FX"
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
            placeholder="Name this style preset…"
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
    </>
  );

  return (
    <div className={`errl-studio-controls${isFull ? '' : ' errl-studio-quick'}`}>
      {isFull ? (
        <div className="errl-studio-head">
          <div className="errl-studio-head__titles">
            <h3 className="section-title errl-studio-title">Themes &amp; UI</h3>
            {isDirty ? (
              <span className="errl-studio-custom-pill">Unsaved</span>
            ) : null}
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
              title="Preview Ambient with no border FX (click Save changes to keep)"
            >
              Reset
            </button>
          </div>
        </div>
      ) : null}

      {/* LIVE IDENTITY & THEME PREVIEW STRIP (full mode only) */}
      {isFull && user?.username ? (() => {
        const diffPalette = DIFFRACTION_PALETTES[Number(draftBorderFxOpts.diffPalette) || 0] || DIFFRACTION_PALETTES[0];
        const jumpStops = JUMPER_PALETTE_COLORS[draftBorderFxOpts.jumpPalette] || JUMPER_PALETTE_COLORS.rainbow;
        const previewDiffStops = diffPalette.stops.join(', ');
        const previewJumpStops = jumpStops
          .map((c, idx) => {
            const start = Math.round((idx / jumpStops.length) * 100);
            const end = Math.round(((idx + 1) / jumpStops.length) * 100);
            return `${c} ${start}% ${end}%`;
          })
          .join(', ');
        const rawPreviewW = draftBorderFxMode === 'diffraction'
          ? draftBorderFxOpts.diffWidth
          : draftBorderFxMode === 'jumper'
            ? draftBorderFxOpts.jumpWidth
            : draftBorderFxMode === 'static'
              ? draftBorderFxOpts.staticWidth
              : draftBorderFxMode === 'snake-css'
                ? draftBorderFxOpts.cssSnakeWidth
                : 2;
        const previewBorderW = `${Math.max(2, Math.min(5, Number(rawPreviewW) || 2))}px`;
        const previewStaticColor = draftBorderFxOpts.staticMono ? '#e2e8f0' : (draftBorderFxOpts.staticColor || '#34e1ff');
        const previewCrt = draftBorderFxMode === 'static' && draftBorderFxOpts.staticTarget === 'border-crt';
        return (
        <div
          className="errl-studio-preview"
          data-preview-mode={String(draftColorMode)}
          data-preview-border={draftBorderFxMode}
          data-preview-invert={draftInvertColors ? '1' : '0'}
          data-preview-snake={draftHeaderSnakeEnabled ? '1' : '0'}
          data-preview-crt={previewCrt ? '1' : '0'}
          style={{
            '--studio-preview-accent': studioAccent,
            '--preview-diff-stops': previewDiffStops,
            '--preview-jumper-stops': previewJumpStops,
            '--preview-static-color': previewStaticColor,
            '--preview-border-w': previewBorderW,
          }}
        >
          <div
            className="errl-studio-preview__bg"
            aria-hidden="true"
            style={previewBackdropFilter ? { filter: previewBackdropFilter } : undefined}
          >
            {draftPortalFxEnabled && draftBackdropFx.stars ? <span className="errl-studio-preview__stars" /> : null}
            {draftPortalFxEnabled && draftBackdropFx.rbEnabled ? (
              <span className="errl-studio-preview__bubbles">
                <i className="b1" />
                <i className="b2" />
                <i className="b3" />
              </span>
            ) : null}
            {draftPortalFxEnabled && draftBackdropFx.vignette ? <span className="errl-studio-preview__vignette" /> : null}
            {previewCrt ? <span className="errl-studio-preview__crt" /> : null}
          </div>
          {draftHeaderSnakeEnabled ? <span className="errl-studio-preview__snake-dot" aria-hidden="true" /> : null}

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
                <div className="errl-studio-preview__sub">Live preview — changes aren&apos;t saved until you click Save</div>
              )}
            </div>

            <div className="errl-studio-preview__chips" aria-label="Active FX summary">
              <span className="errl-studio-chip">
                {draftColorMode === 2 ? `Neon ${studioAccent.toUpperCase()}` : colorModeLabel}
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
        );
      })() : null}

      {(() => {
        const studioMainSection = (
        <div className="errl-studio-section">
          {/* COLOR MODE */}
        <div className="errl-studio-field">
          <span>Color mode</span>
          <ThemeSwatches value={draftColorMode} defaultValue={0} neonColor={normalizeHexColor(draftBorderColor)} onSelect={handleColorTheme} />
        </div>

        {draftColorMode === 2 ? (
          <div className="errl-studio-neon-bar">
            <span className="errl-studio-neon-bar__label">Neon accent</span>
            <input
              type="color"
              className="errl-neon-picker__color"
              value={normalizeHexColor(draftBorderColor)}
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
            {draftBorderFxMode !== 'off' ? (
              <button
                type="button"
                className={`errl-fx-play-btn${activeBorderPaused ? ' is-paused' : ' is-playing'}`}
                onClick={toggleActiveBorderPause}
              >
                <span aria-hidden="true">{activeBorderPaused ? '▶' : '⏸'}</span>
                <span>{activeBorderPaused ? 'Play' : 'Pause'}</span>
              </button>
            ) : null}
          </div>
          <BorderFxChips
            value={draftBorderFxMode}
            defaultValue="off"
            options={BORDER_FX_MODE_OPTIONS}
            onSelect={handleBorderFxMode}
            ariaLabel="Border FX options"
          />
        </div>

        {isFull && draftBorderFxMode !== 'off' ? (
          <StudioAccordion summary={`Customize ${activeBorderLabel}`} badge={activeBorderPaused ? 'Paused' : 'Playing'}>
            <MobileSliderLockGroup label="Border FX sliders">
            <div className="errl-studio-stack">
              {draftBorderFxMode === 'diffraction' ? (
                <>
                  <div className="errl-studio-field">
                    <span>Palette</span>
                    <PaletteChips
                      options={DIFFRACTION_PALETTE_OPTIONS}
                      value={draftBorderFxOpts.diffPalette}
                      onSelect={(v) => patchBorderFxOpts({ diffPalette: Number(v) })}
                      ariaLabel="Diffraction palette"
                    />
                  </div>
                  <div className="errl-studio-slider-grid">
                    <StudioStepSlider
                      id={`${idPrefix}-diff-width`}
                      label="Width"
                      value={draftBorderFxOpts.diffWidth}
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
                      value={draftBorderFxOpts.diffSpeed}
                      min={0.5}
                      max={10}
                      step={0.5}
                      formatValue={(v) => `${v}×`}
                      accentColor="#e879f9"
                      onChange={(v) => patchBorderFxOpts({ diffSpeed: v })}
                    />
                  </div>
                  <div className="errl-studio-list">
                    <StudioToggleRow id={`${idPrefix}-diff-mirror`} label="Mirror stops" checked={draftBorderFxOpts.diffMirror} onChange={(c) => patchBorderFxOpts({ diffMirror: c })} />
                    <StudioToggleRow id={`${idPrefix}-diff-contrast`} label="Diffract contrast" checked={draftBorderFxOpts.diffDiffract} onChange={(c) => patchBorderFxOpts({ diffDiffract: c })} />
                    <StudioToggleRow id={`${idPrefix}-diff-rev`} label="Reverse spin" checked={draftBorderFxOpts.diffReverse} onChange={(c) => patchBorderFxOpts({ diffReverse: c })} />
                  </div>
                </>
              ) : null}

              {draftBorderFxMode === 'jumper' ? (
                <>
                  <div className="errl-studio-field">
                    <span>Palette</span>
                    <PaletteChips
                      options={JUMPER_PALETTE_OPTIONS}
                      value={draftBorderFxOpts.jumpPalette}
                      onSelect={(v) => patchBorderFxOpts({ jumpPalette: v })}
                      ariaLabel="Gradient jumper palette"
                    />
                  </div>
                  <div className="errl-studio-slider-grid">
                    <StudioStepSlider
                      id={`${idPrefix}-jump-width`}
                      label="Width"
                      value={draftBorderFxOpts.jumpWidth}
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
                      value={draftBorderFxOpts.jumpSpeed}
                      min={0.5}
                      max={10}
                      step={0.5}
                      formatValue={(v) => `${v}×`}
                      accentColor="#e879f9"
                      onChange={(v) => patchBorderFxOpts({ jumpSpeed: v })}
                    />
                  </div>
                  <div className="errl-studio-list">
                    <StudioToggleRow id={`${idPrefix}-jump-enabled`} label="Quantum Jump" checked={draftBorderFxOpts.jumpEnabled} onChange={(c) => patchBorderFxOpts({ jumpEnabled: c })} />
                    <StudioToggleRow id={`${idPrefix}-jump-mirror`} label="Mirror stops" checked={draftBorderFxOpts.jumpMirror} onChange={(c) => patchBorderFxOpts({ jumpMirror: c })} />
                    <StudioToggleRow id={`${idPrefix}-jump-repeat`} label="Repeating conic" checked={draftBorderFxOpts.jumpDiffract} onChange={(c) => patchBorderFxOpts({ jumpDiffract: c })} />
                    <StudioToggleRow id={`${idPrefix}-jump-rev`} label="Reverse spin" checked={Boolean(draftBorderFxOpts.jumpReverse)} onChange={(c) => patchBorderFxOpts({ jumpReverse: c })} />
                  </div>
                  {draftBorderFxOpts.jumpEnabled ? (
                    <StudioStepSlider
                      id={`${idPrefix}-jump-timer`}
                      label="Jump timer"
                      min={1}
                      max={20}
                      step={0.5}
                      value={draftBorderFxOpts.jumpIntervalSec}
                      formatValue={(v) => `${v}s`}
                      accentColor={studioAccent}
                      onChange={(v) => patchBorderFxOpts({ jumpIntervalSec: v })}
                    />
                  ) : null}
                </>
              ) : null}

              {draftBorderFxMode === 'static' ? (
                <>
                  <label className="errl-studio-field">
                    <span>Target</span>
                    <select
                      className="errl-studio-select"
                      value={draftBorderFxOpts.staticTarget || 'border'}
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
                      value={draftBorderFxOpts.staticFreq}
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
                      value={draftBorderFxOpts.staticWidth}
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
                      value={draftBorderFxOpts.staticBrightness}
                      min={0.5}
                      max={2.2}
                      step={0.1}
                      formatValue={(v) => v.toFixed(1)}
                      accentColor="#00f5a0"
                      onChange={(v) => patchBorderFxOpts({ staticBrightness: v })}
                    />
                  </div>
                  <div className="errl-studio-list">
                    <StudioToggleRow id={`${idPrefix}-static-mono`} label="Monochrome grain" checked={draftBorderFxOpts.staticMono} onChange={(c) => patchBorderFxOpts({ staticMono: c })} />
                  </div>
                  {!draftBorderFxOpts.staticMono ? (
                    <label className="errl-studio-inline-color">
                      <span>Tint color</span>
                      <input
                        type="color"
                        className="errl-fx-tune__color"
                        value={draftBorderFxOpts.staticColor}
                        onChange={(e) => patchBorderFxOpts({ staticColor: e.target.value })}
                      />
                    </label>
                  ) : null}
                  {draftBorderFxOpts.staticAnimated ? (
                    <StudioStepSlider
                      id={`${idPrefix}-static-speed`}
                      label="Anim speed"
                      min={0}
                      max={100}
                      step={5}
                      value={draftBorderFxOpts.staticAnimSpeed}
                      formatValue={(v) => `${v}`}
                      accentColor={studioAccent}
                      onChange={(v) => patchBorderFxOpts({ staticAnimSpeed: v })}
                    />
                  ) : null}
                </>
              ) : null}

              {draftBorderFxMode === 'snake-css' ? (
                <>
                  <div className="errl-studio-slider-grid">
                    <StudioStepSlider
                      id={`${idPrefix}-css-snake-width`}
                      label="Width"
                      value={draftBorderFxOpts.cssSnakeWidth}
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
                      value={draftBorderFxOpts.cssSnakeSpeed}
                      min={0.5}
                      max={8}
                      step={0.5}
                      formatValue={(v) => `${v}×`}
                      accentColor="#e879f9"
                      onChange={(v) => patchBorderFxOpts({ cssSnakeSpeed: v })}
                    />
                  </div>
                  <div className="errl-studio-list">
                    <StudioToggleRow id={`${idPrefix}-css-snake-rev`} label="Reverse direction" checked={draftBorderFxOpts.cssSnakeReverse} onChange={(c) => patchBorderFxOpts({ cssSnakeReverse: c })} />
                  </div>
                </>
              ) : null}
            </div>
            </MobileSliderLockGroup>
          </StudioAccordion>
        ) : null}

        {/* FLAT TOGGLE LIST */}
        <div className="errl-studio-list">
          <StudioToggleRow
            id={`${idPrefix}-invert-colors`}
            label="Invert colors (Light)"
            checked={draftInvertColors}
            onChange={(checked) => updateDraft({ invertColors: checked })}
          />
          <StudioToggleRow
            id={`${idPrefix}-portal-fx`}
            label="Forum backdrop & bubbles"
            isDefault={true}
            checked={draftPortalFxEnabled}
            onChange={handlePortalFx}
          />
          <StudioToggleRow
            id={`${idPrefix}-header-orbit`}
            label="Header Bubble Snake"
            checked={draftHeaderSnakeEnabled}
            onChange={handleHeaderSnake}
          />
          {isFull ? (
            <div className="errl-mobile-only-pref">
              <StudioToggleRow
                id={`${idPrefix}-mobile-slider-lock`}
                label="Lock controls while scrolling"
                checked={mobileSliderLockEnabled}
                onChange={setMobileSliderLockEnabled}
              />
              <p className="errl-studio-pref-help">
                Prevents accidental taps or drags while scrolling on touch screens. Tap Edit or tap a card to unlock.
              </p>
            </div>
          ) : null}
        </div>

        {/* SAVED STYLES BAR (quick mode bottom) */}
        {!isFull ? presetsControls : null}
      </div>
        );
        return !isFull ? (
          <MobileSliderLockGroup label="Style controls" compact={true} lockControls={true}>
            {studioMainSection}
          </MobileSliderLockGroup>
        ) : studioMainSection;
      })()}

      {/* ADVANCED ACCORDIONS (full mode only — closed by default) */}
      {isFull ? (
        <>
          <div className="errl-studio-divider" />
          <div className="errl-studio-accordions">
            <h4 className="errl-settings-label" style={{ margin: '0 0 2px' }}>Advanced Controls</h4>

            {!draftHeaderSnakeEnabled && !draftPortalFxEnabled ? (
              <p className="errl-studio-note" style={{ margin: '2px 0 4px' }}>
                Turn on Header Bubble Snake or Forum backdrop &amp; bubbles above to tune advanced options.
              </p>
            ) : null}

            {/* ACCORDION 1: Header Bubble Snake (hidden when off) */}
            {draftHeaderSnakeEnabled ? (
            <StudioAccordion summary="Header Bubble Snake" badge={snakeStatusBadge}>
              <div className="errl-studio-stack">
                <div className="errl-studio-bar">
                  <label className="errl-studio-field" style={{ flex: 1 }}>
                    <span>Orbit head</span>
                    <select
                      className="errl-studio-select"
                      value={draftBorderFxOpts.snakeHead || 'auto'}
                      onChange={(e) => handleHeaderHeadSelect(e.target.value)}
                    >
                      <option value="auto">Auto (Avatar / Errl) — Default</option>
                      <option value="avatar">My Avatar</option>
                      <option value="errl">Errl SVG</option>
                      <option value="both">Errl + Avatar</option>
                      <option value="bubbles">Bubbles only</option>
                    </select>
                  </label>
                  {draftHeaderSnakeEnabled ? (
                    <button
                      type="button"
                      className={`errl-fx-play-btn${draftBorderFxOpts.snakePaused ? ' is-paused' : ' is-playing'}`}
                      onClick={() => patchBorderFxOpts({ snakePaused: !draftBorderFxOpts.snakePaused })}
                    >
                      <span aria-hidden="true">{draftBorderFxOpts.snakePaused ? '▶' : '⏸'}</span>
                      <span>{draftBorderFxOpts.snakePaused ? 'Play' : 'Pause'}</span>
                    </button>
                  ) : null}
                </div>

                <div className="errl-studio-field">
                  <span>Growth / fill mode</span>
                  <SegmentedPills
                    options={SNAKE_GROWTH_OPTIONS}
                    defaultValue="session60m"
                    value={growthMode}
                    disabled={!draftHeaderSnakeEnabled}
                    onSelect={(v) => patchBorderFxOpts({ snakeGrowthMode: v })}
                    ariaLabel="Header snake growth mode"
                  />
                </div>

                <MobileSliderLockGroup label="Snake sliders">
                <div className="errl-studio-slider-grid errl-studio-slider-grid--3">
                  <StudioStepSlider
                    id={`${idPrefix}-snake-speed`}
                    label="Speed"
                    value={draftBorderFxOpts.snakeSpeed}
                    min={0.05}
                    max={5.0}
                    step={0.05}
                    formatValue={(v) => `${v.toFixed(2)}×`}
                    accentColor="#e879f9"
                    disabled={!draftHeaderSnakeEnabled}
                    onChange={(v) => patchBorderFxOpts({ snakeSpeed: v })}
                  />
                  <StudioStepSlider
                    id={`${idPrefix}-snake-rail`}
                    label="Rail"
                    value={draftBorderFxOpts.snakeRailWidth}
                    min={0}
                    max={8}
                    step={1}
                    formatValue={(v) => (v === 0 ? 'Off' : `${v}px`)}
                    accentColor="#00f5a0"
                    disabled={!draftHeaderSnakeEnabled}
                    onChange={(v) => patchBorderFxOpts({ snakeRailWidth: v })}
                  />
                  <StudioStepSlider
                    id={`${idPrefix}-snake-trail`}
                    label="Manual fill"
                    value={draftBorderFxOpts.snakeCount}
                    min={0}
                    max={100}
                    step={1}
                    formatValue={(v) => (growthMode !== 'manual' ? 'Auto' : (v === 0 ? 'Solo' : `${v}%`))}
                    accentColor={studioAccent}
                    disabled={!draftHeaderSnakeEnabled || growthMode !== 'manual'}
                    onChange={(v) => patchBorderFxOpts({ snakeCount: v })}
                  />
                </div>
                </MobileSliderLockGroup>
              </div>
            </StudioAccordion>
            ) : null}

            {/* ACCORDION 2: Forum Backdrop & Bubbles (hidden when off) */}
            {draftPortalFxEnabled ? (
            <StudioAccordion summary="Forum Backdrop & Bubbles" badge={backdropStatusBadge}>
              <div className="errl-studio-stack">
                <p className="errl-studio-note">
                  Forum backdrop only — won&apos;t overwrite your errl.wtf Portal settings.
                </p>

                <div className="errl-studio-list">
                  <StudioToggleRow
                    id={`${idPrefix}-bg-hue-enabled`}
                    label="Hue filter"
                    checked={draftBackdropFx.hueEnabled}
                    onChange={(checked) => patchBackdropFx({ hueEnabled: checked })}
                  />
                  <StudioToggleRow
                    id={`${idPrefix}-bg-stars`}
                    label="Starfield"
                    isDefault={true}
                    checked={draftBackdropFx.stars}
                    onChange={(checked) => patchBackdropFx({ stars: checked })}
                  />
                  <StudioToggleRow
                    id={`${idPrefix}-bg-vignette`}
                    label="Cosmic vignette"
                    isDefault={true}
                    checked={draftBackdropFx.vignette}
                    onChange={(checked) => patchBackdropFx({ vignette: checked })}
                  />
                  <StudioToggleRow
                    id={`${idPrefix}-bg-bubbles`}
                    label="Rising bubbles"
                    isDefault={true}
                    checked={draftBackdropFx.rbEnabled}
                    onChange={(checked) => patchBackdropFx({ rbEnabled: checked })}
                  />
                </div>

                <label className="errl-studio-field">
                  <span>Bubble interaction</span>
                  <select
                    className="errl-studio-select"
                    value={draftBackdropFx.rbMode}
                    disabled={!draftBackdropFx.rbEnabled}
                    onChange={(e) => patchBackdropFx({ rbMode: e.target.value })}
                  >
                    <option value="ambient">Ambient Drift (Default)</option>
                    <option value="classic">Drag &amp; Fling</option>
                    <option value="pop">Pop Bubbles</option>
                  </select>
                </label>

                <MobileSliderLockGroup label="Backdrop sliders">
                <div className="errl-studio-slider-grid">
                  <StudioStepSlider
                    id={`${idPrefix}-bg-hue`}
                    label="Hue"
                    value={draftBackdropFx.hueDeg}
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
                    value={draftBackdropFx.satPct}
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
                    value={draftBackdropFx.rbDensity}
                    disabled={!draftBackdropFx.rbEnabled}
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
                    value={draftBackdropFx.rbSpeed}
                    disabled={!draftBackdropFx.rbEnabled}
                    formatValue={(v) => `${v.toFixed(2)}×`}
                    accentColor={studioAccent}
                    onChange={(v) => patchBackdropFx({ rbSpeed: v })}
                  />
                </div>
                </MobileSliderLockGroup>
              </div>
            </StudioAccordion>
            ) : null}
          </div>

          <div className="errl-studio-divider" />
          <div className="errl-studio-field">
            <span>Saved styles</span>
            {presetsControls}
          </div>
        </>
      ) : null}

      {!hideSaveBar && isDirty ? (
        <div className="errl-studio-quick-savebar" role="region" aria-label="Unsaved style changes">
          <span className="errl-studio-quick-savebar__label">
            <span className="errl-studio-savebar__dot" aria-hidden="true" />
            <span>Unsaved ({dirtyKeys.length})</span>
          </span>
          <div className="errl-studio-quick-savebar__actions">
            <button
              type="button"
              className="errl-studio-reset-btn"
              onClick={discardChanges}
              disabled={saving}
            >
              Discard
            </button>
            <button
              type="button"
              className="errl-studio-save-btn errl-studio-save-btn--sm"
              onClick={() => saveChanges()}
              disabled={saving}
            >
              {saving ? 'Saving…' : 'Save'}
            </button>
          </div>
        </div>
      ) : null}

      {status.message ? (
        <div
          className={`errl-studio-notice${status.type === 'error' ? ' is-error' : status.type === 'info' ? ' is-info' : ''}`}
          role="status"
          aria-live="polite"
        >
          {status.message}
        </div>
      ) : null}

      <DeleteConfirmModal
        isOpen={Boolean(pendingPresetDelete)}
        onClose={() => setPendingPresetDelete(null)}
        onConfirm={confirmDeletePreset}
        title="Delete saved preset?"
        message={pendingPresetDelete ? `Delete "${pendingPresetDelete.name}" from your saved style presets? This cannot be undone.` : ''}
        confirmLabel="Delete preset"
      />
    </div>
  );
}
