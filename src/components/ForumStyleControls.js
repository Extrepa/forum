'use client';

import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useUiPrefs } from './UiPrefsProvider';
import { useBoomboxPrefs } from './BoomboxPrefsProvider';
import {
  BORDER_FX_EVENT,
  BORDER_FX_MIC_STATUS_EVENT,
  BORDER_FX_MIC_TOGGLE_EVENT,
  DEFAULT_BORDER_FX_OPTS,
  DEFAULT_BORDER_FX_TARGETS,
  DEFAULT_SNAKE_TARGETS,
  DIFFRACTION_PALETTES,
  FORUM_BORDER_FX_KEY,
  FORUM_HEADER_SNAKE_KEY,
  JUMPER_PALETTE_COLORS,
  borderFxOptsEqual,
  normalizeBorderFxTargets,
  normalizeSnakeTargets,
  readBorderFxOpts,
  readHeaderSnakeEnabled,
  saveBorderFxOpts,
  writeBorderFxCookie,
} from './ForumBorderFxHost';
import ErrlSelect from './ErrlSelect';
import AvatarImage from './AvatarImage';
import ErrlFaceSvg from './ErrlFaceSvg';
import Username from './Username';
import { getAvatarUrl } from '../lib/media';
import { getUsernameColorIndex } from '../lib/usernameColor';
import { roleColorVar, roleDisplayLabel } from '../lib/roles';
import {
  DEFAULT_BACKDROP_FX,
  readBackdropFxPrefs,
  resetForumBackdropFxPrefs,
  saveBackdropFxPrefs,
} from '../lib/backdropFxPrefs';
import {
  BACKDROPS,
  BLEND_MODES,
  BUBBLE_FINISHES,
  BUBBLE_FORMS,
  DEFAULT_BUBBLE_LAB_CONFIG,
  FILL_STYLES,
  LAB_INTERACTION_MODES,
  PALETTES,
  PALETTE_IDS,
  bubbleLabEqual,
  normalizeBubbleLabConfig,
} from '../lib/bubbleLabConfig';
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
  { value: 'audio', label: 'Audio Wave' },
];

export const BORDER_FX_LABELS = {
  off: 'Border Off',
  diffraction: 'Diffraction',
  jumper: 'Jumper',
  static: 'Static',
  'snake-css': 'Neon Snake',
  audio: 'Audio Wave',
};

const BORDER_FX_TARGET_ITEMS = [
  { key: 'header', label: 'Header' },
  { key: 'cards', label: 'Cards' },
  { key: 'drawer', label: 'Drawer' },
  { key: 'divider', label: 'Divider' },
  { key: 'background', label: 'Screen Edge' },
  { key: 'boombox', label: 'Boombox' },
];

const SNAKE_TARGET_ITEMS = [
  { key: 'header', label: 'Header' },
  { key: 'cards', label: 'Cards' },
  { key: 'drawer', label: 'Drawer' },
  { key: 'background', label: 'Screen Edge' },
  { key: 'boombox', label: 'Boombox' },
];

const QUICK_THEME_PRESETS = [
  { id: 'rainbow', label: 'Errl Rainbow', colorMode: 0, borderColor: '#34e1ff', invertColors: false, bar: 'linear-gradient(90deg,#34e1ff,#ff34f5,#f5ffb7,#00f5a0)' },
  { id: 'mono', label: 'Calm Mono', colorMode: 1, borderColor: '#e5eef7', invertColors: false, bar: 'linear-gradient(90deg,#e5eef7,#9aa5b4,#e5eef7)' },
  { id: 'cyber-cyan', label: 'Cyber Cyan', colorMode: 2, borderColor: '#34e1ff', invertColors: false, bar: 'linear-gradient(90deg,#00d9ff,#34e1ff,#9bf3ff)' },
  { id: 'ultraviolet', label: 'Ultraviolet', colorMode: 2, borderColor: '#b76cff', invertColors: false, bar: 'linear-gradient(90deg,#7c3aed,#b76cff,#e879f9)' },
  { id: 'acid-lime', label: 'Acid Lime', colorMode: 2, borderColor: '#00f5a0', invertColors: false, bar: 'linear-gradient(90deg,#00f5a0,#a3e635,#34e1ff)' },
  { id: 'sunset-ember', label: 'Sunset Ember', colorMode: 2, borderColor: '#ff7a3d', invertColors: false, bar: 'linear-gradient(90deg,#ff4d4d,#ff7a3d,#fbbf24)' },
  { id: 'inverted-light', label: 'Inverted Light', colorMode: 0, borderColor: '#34e1ff', invertColors: true, bar: 'linear-gradient(90deg,#e2e8f0,#34e1ff,#ff34f5)' },
];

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
  { value: 'manual', label: 'Manual', title: 'Set length with the fill slider' },
  { value: 'perSecond', label: 'Every Sec', title: 'Grows +1 step every second, resets each minute' },
  { value: 'perMinute', label: 'Every Min', title: 'Grows +1 step every minute, resets each hour' },
  { value: 'timeOfDay', label: '24h Clock', title: 'Mirrors progress through the 24-hour day' },
  { value: 'hyper60s', label: '60s Cycle', title: 'Smooth 60-second grow & speed burst' },
];

const SNAKE_GROWTH_LABELS = {
  manual: 'Manual',
  perSecond: 'Every Sec',
  perMinute: 'Every Min',
  timeOfDay: '24h Clock',
  hyper60s: '60s Cycle',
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

function backdropFxEqual(a, b) {
  if (a === b) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const k of keys) {
    if (k === 'bubbleLab') {
      if (!bubbleLabEqual(a.bubbleLab, b.bubbleLab)) return false;
    } else if (a[k] !== b[k]) {
      return false;
    }
  }
  return true;
}

function getDirtyKeys(draft, saved) {
  const keys = [];
  if (draft.colorMode !== saved.colorMode) keys.push('colorMode');
  if (normalizeHexColor(draft.borderColor) !== normalizeHexColor(saved.borderColor)) keys.push('borderColor');
  if (Boolean(draft.invertColors) !== Boolean(saved.invertColors)) keys.push('invertColors');
  if (Boolean(draft.portalFxEnabled) !== Boolean(saved.portalFxEnabled)) keys.push('portalFxEnabled');
  if (draft.borderFxMode !== saved.borderFxMode) keys.push('borderFxMode');
  if (Boolean(draft.headerSnakeEnabled) !== Boolean(saved.headerSnakeEnabled)) keys.push('headerSnakeEnabled');
  if (!borderFxOptsEqual(draft.borderFxOpts, saved.borderFxOpts)) keys.push('borderFxOpts');
  if (!backdropFxEqual(draft.backdropFx, saved.backdropFx)) keys.push('backdropFx');
  return keys;
}

/**
 * Reusable, modal-ready Forum UI & FX controls (draft-first).
 * Edits preview live in memory via stylePreviewBus and are NEVER saved to
 * localStorage or the server until the user explicitly clicks Save.
 */
export default function ForumStyleControls({
  user = null,
  mode = 'full',
  hideBasicControls = false,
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
  const { boomboxEnabled } = useBoomboxPrefs();
  const visibleBorderFxTargets = useMemo(
    () => BORDER_FX_TARGET_ITEMS.filter((item) => item.key !== 'boombox' || boomboxEnabled),
    [boomboxEnabled],
  );
  const visibleSnakeTargets = useMemo(
    () => SNAKE_TARGET_ITEMS.filter((item) => item.key !== 'boombox' || boomboxEnabled),
    [boomboxEnabled],
  );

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
  const [micState, setMicState] = useState({ active: false, error: null });
  const noticeTimerRef = useRef(null);

  useEffect(() => {
    const onMicStatus = (ev) => {
      if (ev?.detail) {
        setMicState({ active: Boolean(ev.detail.active), error: ev.detail.error || null });
      }
    };
    window.addEventListener(BORDER_FX_MIC_STATUS_EVENT, onMicStatus);
    return () => window.removeEventListener(BORDER_FX_MIC_STATUS_EVENT, onMicStatus);
  }, []);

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

  const toggleBorderFxTarget = (targetKey) => {
    updateDraft((prev) => {
      const curTargets = normalizeBorderFxTargets(prev.borderFxOpts.targets, prev.borderFxOpts.staticTarget);
      const nextVal = !curTargets[targetKey];
      if (nextVal && (targetKey === 'drawer' || targetKey === 'divider') && typeof window !== 'undefined') {
        window.dispatchEvent(new Event('errl:open-browse-drawer-preview'));
      }
      return {
        ...prev,
        borderFxOpts: {
          ...prev.borderFxOpts,
          targets: { ...curTargets, [targetKey]: nextVal },
        },
      };
    });
  };

  const toggleSnakeTarget = (targetKey) => {
    updateDraft((prev) => {
      const curTargets = normalizeSnakeTargets(prev.borderFxOpts.snakeTargets);
      const nextVal = !curTargets[targetKey];
      if (nextVal && targetKey === 'drawer' && typeof window !== 'undefined') {
        window.dispatchEvent(new Event('errl:open-browse-drawer-preview'));
      }
      return {
        ...prev,
        borderFxOpts: {
          ...prev.borderFxOpts,
          snakeTargets: { ...curTargets, [targetKey]: nextVal },
        },
      };
    });
  };

  const patchBackdropFx = (patch) => {
    updateDraft((prev) => ({
      ...prev,
      backdropFx: { ...prev.backdropFx, ...patch },
    }));
  };

  const patchBubbleLab = (patch) => {
    updateDraft((prev) => {
      const curBl = prev.backdropFx.bubbleLab || DEFAULT_BUBBLE_LAB_CONFIG;
      const nextBl = normalizeBubbleLabConfig({ ...curBl, ...patch });
      return {
        ...prev,
        backdropFx: {
          ...prev.backdropFx,
          bubbleLab: nextBl,
          rbSpeed: Math.min(2.5, Math.max(0.25, nextBl.riseSpeed)),
          rbWobble: Math.min(2.5, Math.max(0, nextBl.wobble)),
          rbAttract: nextBl.attract,
          rbRipples: nextBl.ripples,
          rbMode: nextBl.interaction === 'fling' ? 'classic' : 'ambient',
        },
      };
    });
  };

  const toggleBubbleLabMulti = (listKey, singleKey, mixFlag, itemId) => {
    const curBl = draft.backdropFx.bubbleLab || DEFAULT_BUBBLE_LAB_CONFIG;
    if (!curBl[mixFlag]) {
      patchBubbleLab({ [singleKey]: itemId, [listKey]: [itemId] });
      return;
    }
    const existing = Array.isArray(curBl[listKey]) ? curBl[listKey] : [curBl[singleKey]];
    let nextList;
    if (existing.includes(itemId)) {
      nextList = existing.length > 1 ? existing.filter((x) => x !== itemId) : existing;
    } else {
      nextList = [...existing, itemId];
    }
    patchBubbleLab({ [listKey]: nextList, [singleKey]: nextList[0] });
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
        !backdropFxEqual(draft.backdropFx, savedSnapshot.backdropFx);
      const borderChanged =
        draft.borderFxMode !== savedSnapshot.borderFxMode ||
        Boolean(draft.headerSnakeEnabled) !== Boolean(savedSnapshot.headerSnakeEnabled) ||
        !borderFxOptsEqual(draft.borderFxOpts, savedSnapshot.borderFxOpts);

      if (draft.backdropFx !== savedSnapshot.backdropFx && !backdropFxEqual(draft.backdropFx, savedSnapshot.backdropFx)) {
        if (backdropFxEqual(draft.backdropFx, DEFAULT_BACKDROP_FX)) {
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
        if (!borderFxOptsEqual(draft.borderFxOpts, savedSnapshot.borderFxOpts)) {
          saveBorderFxOpts(draft.borderFxOpts);
        }
        if (borderChanged) {
          writeBorderFxCookie(draft.borderFxMode, draft.borderFxOpts, draft.headerSnakeEnabled);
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
  const [isTouchOrCompact, setIsTouchOrCompact] = useState(false);

  useEffect(() => {
    const mq = typeof window.matchMedia === 'function' ? window.matchMedia('(max-width: 640px), (pointer: coarse)') : null;
    const syncMq = () => setIsTouchOrCompact(mq ? mq.matches : window.innerWidth <= 640);
    syncMq();
    if (mq?.addEventListener) mq.addEventListener('change', syncMq);
    window.addEventListener('resize', syncMq, { passive: true });
    return () => {
      if (mq?.removeEventListener) mq.removeEventListener('change', syncMq);
      window.removeEventListener('resize', syncMq);
    };
  }, []);

  const pullFromErrlPhone = async () => {
    try {
      const parts = document.cookie ? document.cookie.split('; ') : [];
      const hit = parts.find((p) => p.startsWith('errl_fx_v1='));
      if (hit) {
        const obj = JSON.parse(decodeURIComponent(hit.slice('errl_fx_v1='.length)));
        if (obj && typeof obj === 'object') {
          const blRaw = obj.bl && typeof obj.bl === 'object' ? obj.bl : {};
          const nextCount = Math.max(8, Math.min(22, Number(blRaw.c ?? 14)));
          const nextSpeed = Math.max(0.1, Math.min(1.2, Number(blRaw.sp ?? 0.35)));
          const nextInteraction = blRaw.im || (obj.rbm === 'classic' ? 'fling' : bubbleLab.interaction);
          const nextAttract = blRaw.at !== undefined ? Boolean(blRaw.at) : (obj.rbat !== undefined ? obj.rbat !== 0 : bubbleLab.attract);
          const nextRipples = blRaw.rp !== undefined ? Boolean(blRaw.rp) : (obj.rbrip !== undefined ? obj.rbrip !== 0 : bubbleLab.ripples);
          patchBackdropFx({
            hueDeg: Number.isFinite(Number(obj.h)) ? Number(obj.h) : draftBackdropFx.hueDeg,
            satPct: Number.isFinite(Number(obj.s)) ? Number(obj.s) : draftBackdropFx.satPct,
            hueEnabled: Boolean(obj.he),
            stars: obj.st !== 0,
            vignette: obj.vg !== 0,
            rbEnabled: obj.rb !== 0,
          });
          patchBubbleLab({
            form: blRaw.f || bubbleLab.form,
            activeForms: blRaw.f ? [blRaw.f] : bubbleLab.activeForms,
            fillStyle: blRaw.fi || bubbleLab.fillStyle,
            activeFills: blRaw.fi ? [blRaw.fi] : bubbleLab.activeFills,
            finish: blRaw.fn || bubbleLab.finish,
            activeFinishes: blRaw.fn ? [blRaw.fn] : bubbleLab.activeFinishes,
            palette: blRaw.p || bubbleLab.palette,
            activePalettes: blRaw.p ? [blRaw.p] : bubbleLab.activePalettes,
            backdrop: blRaw.bd || bubbleLab.backdrop,
            interaction: nextInteraction,
            attract: nextAttract,
            ripples: nextRipples,
            count: nextCount,
            riseSpeed: nextSpeed,
          });
          showNotice('success', 'Pulled look from Errl Phone (capped safely for Forum). Click Save to keep.');
          return;
        }
      }

      const res = await fetch('/api/account/portal-state', { method: 'GET' });
      const payload = res.ok ? await res.json() : null;
      const settings = payload?.settings;
      if (!settings || typeof settings !== 'object') {
        showNotice('info', 'No Errl Phone look found yet — tweak the Phone on errl.wtf first!');
        return;
      }
      const bgHue = settings?.hue?.layers?.background || null;
      const ui = settings?.ui || {};
      const rb = settings?.rb || {};
      const sbl = settings?.bubbleLab && typeof settings.bubbleLab === 'object' ? settings.bubbleLab : {};
      const nextCount = Math.max(8, Math.min(22, Number(sbl.count ?? 14)));
      const nextSpeed = Math.max(0.1, Math.min(1.2, Number(sbl.riseSpeed ?? rb.speed ?? 0.35)));
      const nextInteraction = sbl.interaction || (rb.interactionMode === 'classic' ? 'fling' : bubbleLab.interaction);
      const nextAttract = sbl.attract !== undefined ? Boolean(sbl.attract) : (rb.attract !== undefined ? rb.attract !== false : bubbleLab.attract);
      const nextRipples = sbl.ripples !== undefined ? Boolean(sbl.ripples) : (rb.ripples !== undefined ? rb.ripples !== false : bubbleLab.ripples);

      patchBackdropFx({
        hueDeg: bgHue && Number.isFinite(Number(bgHue.hue)) ? ((Number(bgHue.hue) % 360) + 360) % 360 : draftBackdropFx.hueDeg,
        satPct: bgHue && Number.isFinite(Number(bgHue.saturation)) ? Math.round(Math.max(0, Math.min(2.6, Number(bgHue.saturation))) * 100) : draftBackdropFx.satPct,
        hueEnabled: Boolean(bgHue?.enabled),
        stars: ui.bgStars !== '0' && ui.bgStars !== false,
        vignette: ui.bgVignette !== '0' && ui.bgVignette !== false,
        rbEnabled: settings?.flags?.risingBubbles !== false,
      });
      patchBubbleLab({
        form: sbl.form || bubbleLab.form,
        activeForms: Array.isArray(sbl.activeForms) && sbl.activeForms.length > 0 ? sbl.activeForms : (sbl.form ? [sbl.form] : bubbleLab.activeForms),
        fillStyle: sbl.fillStyle || bubbleLab.fillStyle,
        activeFills: Array.isArray(sbl.activeFills) && sbl.activeFills.length > 0 ? sbl.activeFills : (sbl.fillStyle ? [sbl.fillStyle] : bubbleLab.activeFills),
        finish: sbl.finish || bubbleLab.finish,
        activeFinishes: Array.isArray(sbl.activeFinishes) && sbl.activeFinishes.length > 0 ? sbl.activeFinishes : (sbl.finish ? [sbl.finish] : bubbleLab.activeFinishes),
        palette: sbl.palette || bubbleLab.palette,
        activePalettes: Array.isArray(sbl.activePalettes) && sbl.activePalettes.length > 0 ? sbl.activePalettes : (sbl.palette ? [sbl.palette] : bubbleLab.activePalettes),
        backdrop: sbl.backdrop || bubbleLab.backdrop,
        interaction: nextInteraction,
        attract: nextAttract,
        ripples: nextRipples,
        count: nextCount,
        riseSpeed: nextSpeed,
      });
      showNotice('success', 'Pulled look from Errl Phone (capped safely for Forum). Click Save to keep.');
    } catch {
      showNotice('error', 'Could not read Errl Phone settings.');
    }
  };

  const activeBorderPaused =
    draftBorderFxMode === 'diffraction'
      ? Boolean(draftBorderFxOpts.diffPaused)
      : draftBorderFxMode === 'jumper'
        ? Boolean(draftBorderFxOpts.jumpPaused)
        : draftBorderFxMode === 'static'
          ? !draftBorderFxOpts.staticAnimated
          : draftBorderFxMode === 'snake-css'
            ? Boolean(draftBorderFxOpts.cssSnakePaused)
            : draftBorderFxMode === 'audio'
              ? Boolean(draftBorderFxOpts.audioPaused)
              : false;

  const toggleActiveBorderPause = () => {
    if (draftBorderFxMode === 'diffraction') patchBorderFxOpts({ diffPaused: !draftBorderFxOpts.diffPaused });
    else if (draftBorderFxMode === 'jumper') patchBorderFxOpts({ jumpPaused: !draftBorderFxOpts.jumpPaused });
    else if (draftBorderFxMode === 'static') patchBorderFxOpts({ staticAnimated: !draftBorderFxOpts.staticAnimated });
    else if (draftBorderFxMode === 'snake-css') patchBorderFxOpts({ cssSnakePaused: !draftBorderFxOpts.cssSnakePaused });
    else if (draftBorderFxMode === 'audio') patchBorderFxOpts({ audioPaused: !draftBorderFxOpts.audioPaused });
  };

  const activeTargets = normalizeBorderFxTargets(draftBorderFxOpts.targets, draftBorderFxOpts.staticTarget);
  const activeSnakeTargets = normalizeSnakeTargets(draftBorderFxOpts.snakeTargets);

  const colorModeLabel = draftColorMode === 1 ? 'Mono' : draftColorMode === 2 ? 'Neon' : 'Rainbow';
  const activeBorderLabel = BORDER_FX_LABELS[draftBorderFxMode] || 'Border Off';
  const studioAccent = draftColorMode === 1 ? '#e5eef7' : normalizeHexColor(draftBorderColor);
  const previewBackdropFilter = draftBackdropFx.hueEnabled
    ? `hue-rotate(${draftBackdropFx.hueDeg}deg) saturate(${draftBackdropFx.satPct}%)`
    : undefined;

  const growthMode = SNAKE_GROWTH_LABELS[draftBorderFxOpts.snakeGrowthMode] ? draftBorderFxOpts.snakeGrowthMode : 'manual';
  const snakeStatusBadge = !draftHeaderSnakeEnabled
    ? 'Off'
    : draftBorderFxOpts.snakePaused
      ? 'Paused'
      : (SNAKE_GROWTH_LABELS[growthMode] || 'Manual');
  const bubbleLab = draftBackdropFx.bubbleLab || DEFAULT_BUBBLE_LAB_CONFIG;
  const activePaletteMeta = PALETTES[bubbleLab.palette] || PALETTES['soap-pearl'];
  const activeInteractionMeta =
    LAB_INTERACTION_MODES.find((m) => m.id === bubbleLab.interaction) || LAB_INTERACTION_MODES[0];
  const backdropStatusBadge = !draftPortalFxEnabled
    ? 'Off'
    : draftBackdropFx.rbEnabled
      ? `${activePaletteMeta.name} · ${bubbleLab.interaction}`
      : 'Calm';

  const renderBubbleInteractionBlock = (prefix) => (
    <div className="errl-bubble-interaction">
      <div className="errl-studio-field">
        <span>Bubble Interaction</span>
        <div
          className="errl-bubble-mode-grid"
          role="radiogroup"
          aria-label="Bubble interaction mode"
        >
          {LAB_INTERACTION_MODES.map((m) => {
            const active = bubbleLab.interaction === m.id;
            const label = m.id === 'ambient' ? 'Ambient' : m.name;
            return (
              <button
                key={m.id}
                type="button"
                role="radio"
                aria-checked={active ? 'true' : 'false'}
                className={`errl-bubble-mode-pill${active ? ' is-active' : ''}${!draftBackdropFx.rbEnabled ? ' is-disabled' : ''}`}
                disabled={!draftBackdropFx.rbEnabled}
                title={m.description}
                onClick={() => patchBubbleLab({ interaction: m.id })}
              >
                <span>{label}</span>
                {m.id === 'ambient' ? <DefaultDot /> : null}
              </button>
            );
          })}
        </div>
        <p className="errl-bubble-mode-desc">{activeInteractionMeta.description}</p>
      </div>
      <div className="errl-studio-list">
        <StudioToggleRow
          id={`${prefix}-bg-attract`}
          label="Pointer attract"
          isDefault={true}
          disabled={!draftBackdropFx.rbEnabled}
          checked={bubbleLab.attract}
          onChange={(checked) => patchBubbleLab({ attract: checked })}
        />
        <StudioToggleRow
          id={`${prefix}-bg-ripples`}
          label="Tap ripples"
          isDefault={true}
          disabled={!draftBackdropFx.rbEnabled}
          checked={bubbleLab.ripples}
          onChange={(checked) => patchBubbleLab({ ripples: checked })}
        />
      </div>
    </div>
  );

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
        <ErrlSelect
          ariaLabel="Saved styles"
          value={selectedPresetId}
          placeholder={savedPresets.length > 0 ? 'Saved styles…' : 'No saved styles yet'}
          options={[
            { value: '', label: savedPresets.length > 0 ? 'Saved styles…' : 'No saved styles yet' },
            ...savedPresets.map((preset) => ({ value: preset.id, label: preset.name })),
          ]}
          onChange={(val) => handleApplyPreset(val)}
        />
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
        const previewStaticStyle = draftBorderFxOpts.staticStyle || (draftBorderFxOpts.staticMono === false ? 'color' : 'mono');
        const previewStaticColor = previewStaticStyle === 'mono' ? '#e2e8f0' : previewStaticStyle === 'rainbow' ? '#ff34f5' : previewStaticStyle === 'heat' ? '#f97316' : previewStaticStyle === 'cyan' ? '#34e1ff' : previewStaticStyle === 'magenta' ? '#ff34f5' : (draftBorderFxOpts.staticColor || '#34e1ff');
        const previewCrt = draftBorderFxMode === 'static' && Boolean(draftBorderFxOpts.staticCrt);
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
        const showBasic = isFull || !hideBasicControls;
        const studioMainSection = (
        <div className="errl-studio-section">
          {isFull ? (
            <div className="errl-studio-group-head">
              <div>
                <h4 className="errl-studio-group-head__title">Basic Look</h4>
                <p className="errl-studio-group-head__sub">Color theme &amp; light/dark mode</p>
              </div>
            </div>
          ) : null}

          {isFull ? (
            <div className="errl-studio-field">
              <span>Quick Themes</span>
              <div className="errl-theme-preset-grid" role="group" aria-label="One-click theme presets">
                {QUICK_THEME_PRESETS.map((preset) => {
                  const active =
                    draftColorMode === preset.colorMode &&
                    Boolean(draftInvertColors) === preset.invertColors &&
                    (preset.colorMode !== 2 ||
                      normalizeHexColor(draftBorderColor).toLowerCase() === preset.borderColor.toLowerCase());
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      className={`errl-theme-preset-chip${active ? ' is-active' : ''}`}
                      aria-pressed={active ? 'true' : 'false'}
                      style={{ '--preset-bar': preset.bar, '--preset-accent': preset.borderColor }}
                      onClick={() => {
                        setCustomNeonHexInput(preset.borderColor);
                        updateDraft({
                          colorMode: preset.colorMode,
                          borderColor: preset.borderColor,
                          invertColors: preset.invertColors,
                        });
                      }}
                    >
                      <span className="errl-theme-preset-chip__bar" aria-hidden="true" />
                      <span className="errl-theme-preset-chip__label">{preset.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          {/* COLOR MODE */}
          {showBasic ? (
            <>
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

              {isFull ? (
                <div className="errl-studio-list">
                  <StudioToggleRow
                    id={`${idPrefix}-invert-colors`}
                    label="Invert colors (Light)"
                    checked={draftInvertColors}
                    onChange={(checked) => updateDraft({ invertColors: checked })}
                  />
                </div>
              ) : null}
            </>
          ) : null}

          {isFull ? (
            <>
              <div className="errl-studio-divider" />
              <div className="errl-studio-group-head">
                <div>
                  <h4 className="errl-studio-group-head__title">Advanced FX</h4>
                  <p className="errl-studio-group-head__sub">Border effects, Bubble Snake, &amp; background bubbles</p>
                </div>
                <button
                  type="button"
                  className="mobile-nav-style__lab-link errl-pull-phone-btn"
                  onClick={pullFromErrlPhone}
                >
                  ↙ Pull look from Errl Phone
                </button>
              </div>
            </>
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

        {draftBorderFxMode !== 'off' ? (
          <div className="errl-studio-field">
            <span>Apply Border FX to</span>
            <div className="errl-bfx-targets" role="group" aria-label="Border FX targets">
              {visibleBorderFxTargets.map((item) => {
                const checked = Boolean(activeTargets[item.key] ?? DEFAULT_BORDER_FX_TARGETS[item.key]);
                return (
                  <label
                    key={item.key}
                    className={`errl-bfx-target-chip${checked ? ' is-checked' : ''}`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleBorderFxTarget(item.key)}
                    />
                    <span>{item.label}</span>
                  </label>
                );
              })}
            </div>
          </div>
        ) : null}

        {draftBorderFxMode !== 'off' ? (
          <StudioAccordion
            summary={(
              <>
                {`Customize ${activeBorderLabel}`}
                {draftBorderFxMode === 'audio' ? <span className="errl-gpu-hint">GPU heavy</span> : null}
              </>
            )}
            badge={activeBorderPaused ? 'Paused' : 'Playing'}
          >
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

              {draftBorderFxMode === 'static' ? (() => {
                const stStyle = draftBorderFxOpts.staticStyle || (draftBorderFxOpts.staticMono === false ? 'color' : 'mono');
                return (
                <>
                  <div className="errl-studio-list">
                    <StudioToggleRow
                      id={`${idPrefix}-static-crt`}
                      label={<>CRT backdrop overlay <span className="errl-gpu-hint">GPU heavy</span></>}
                      description="Subtle scanlines & grain behind page content"
                      checked={Boolean(draftBorderFxOpts.staticCrt)}
                      onChange={(c) => patchBorderFxOpts({ staticCrt: c })}
                    />
                    <StudioToggleRow
                      id={`${idPrefix}-static-anim`}
                      label={<>Animate static <span className="errl-gpu-hint">GPU heavy</span></>}
                      checked={Boolean(draftBorderFxOpts.staticAnimated)}
                      onChange={(c) => patchBorderFxOpts({ staticAnimated: c })}
                    />
                  </div>
                  <div className="errl-studio-field">
                    <span>Color / style</span>
                    <ErrlSelect
                      ariaLabel="Static color style"
                      value={stStyle}
                      options={[
                        { value: 'mono', label: 'Monochrome' },
                        { value: 'rainbow', label: 'Rainbow' },
                        { value: 'neon', label: 'Neon' },
                        { value: 'heat', label: 'Heat' },
                        { value: 'cyan', label: 'Cyan' },
                        { value: 'magenta', label: 'Magenta' },
                        { value: 'color', label: 'Custom' },
                      ]}
                      onChange={(val) => patchBorderFxOpts({ staticStyle: val, staticMono: val === 'mono' })}
                    />
                  </div>
                  {stStyle === 'color' ? (
                    <label className="errl-studio-inline-color">
                      <span>Tint color</span>
                      <input
                        type="color"
                        className="errl-fx-tune__color"
                        value={draftBorderFxOpts.staticColor}
                        onChange={(e) => patchBorderFxOpts({ staticColor: e.target.value, staticStyle: 'color', staticMono: false })}
                      />
                    </label>
                  ) : null}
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
                );
              })() : null}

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

              {draftBorderFxMode === 'audio' ? (
                <>
                  <div className={isFull ? 'errl-blab-select-grid' : 'errl-studio-stack'}>
                    <div className="errl-studio-field">
                      <span>Wave shape</span>
                      <ErrlSelect
                        ariaLabel="Wave shape"
                        value={draftBorderFxOpts.audioShape || 'sine'}
                        options={[
                          { value: 'sine', label: 'Sine' },
                          { value: 'triangle', label: 'Triangle' },
                          { value: 'sawtooth', label: 'Sawtooth' },
                          { value: 'square', label: 'Square' },
                          { value: 'pulse', label: 'Pulse' },
                        ]}
                        onChange={(val) => patchBorderFxOpts({ audioShape: val })}
                      />
                    </div>
                    <div className="errl-studio-field">
                      <span>Band</span>
                      <ErrlSelect
                        ariaLabel="Wave band"
                        value={draftBorderFxOpts.audioBand || 'mid'}
                        options={[
                          { value: 'bass', label: 'Bass (slow)' },
                          { value: 'mid', label: 'Mid' },
                          { value: 'treble', label: 'Treble (fast)' },
                        ]}
                        onChange={(val) => patchBorderFxOpts({ audioBand: val })}
                      />
                    </div>
                    <div className="errl-studio-field">
                      <span>Color</span>
                      <ErrlSelect
                        ariaLabel="Wave color"
                        value={draftBorderFxOpts.audioStyle || 'rainbow'}
                        options={[
                          { value: 'rainbow', label: 'Rainbow' },
                          { value: 'neon', label: 'Neon' },
                          { value: 'heat', label: 'Heat' },
                          { value: 'cyan', label: 'Cyan' },
                          { value: 'magenta', label: 'Magenta' },
                          { value: 'color', label: 'Custom' },
                        ]}
                        onChange={(val) => patchBorderFxOpts({ audioStyle: val })}
                      />
                    </div>
                  </div>
                  {draftBorderFxOpts.audioStyle === 'color' ? (
                    <label className="errl-studio-inline-color">
                      <span>Wave color</span>
                      <input
                        type="color"
                        className="errl-fx-tune__color"
                        value={draftBorderFxOpts.audioColor || '#ec4899'}
                        onChange={(e) => patchBorderFxOpts({ audioColor: e.target.value })}
                      />
                    </label>
                  ) : null}
                  <div className="errl-studio-slider-grid errl-studio-slider-grid--3">
                    <StudioStepSlider
                      id={`${idPrefix}-audio-gain`}
                      label="Gain"
                      value={draftBorderFxOpts.audioGain ?? 1}
                      min={0.3}
                      max={2.2}
                      step={0.1}
                      formatValue={(v) => `${v.toFixed(1)}×`}
                      accentColor={studioAccent}
                      onChange={(v) => patchBorderFxOpts({ audioGain: v })}
                    />
                    <StudioStepSlider
                      id={`${idPrefix}-audio-freq`}
                      label="Freq"
                      value={draftBorderFxOpts.audioFreq ?? 1}
                      min={0.4}
                      max={2.4}
                      step={0.1}
                      formatValue={(v) => `${v.toFixed(1)}×`}
                      accentColor="#e879f9"
                      onChange={(v) => patchBorderFxOpts({ audioFreq: v })}
                    />
                    <StudioStepSlider
                      id={`${idPrefix}-audio-width`}
                      label="Width"
                      value={draftBorderFxOpts.audioWidth ?? 2}
                      min={1}
                      max={5}
                      step={0.5}
                      formatValue={(v) => `${v}px`}
                      accentColor="#00f5a0"
                      onChange={(v) => patchBorderFxOpts({ audioWidth: v })}
                    />
                  </div>
                  <div className="errl-studio-list">
                    <StudioToggleRow
                      id={`${idPrefix}-audio-corners`}
                      label="Pulse corners"
                      checked={draftBorderFxOpts.audioPulseCorners !== false}
                      onChange={(c) => patchBorderFxOpts({ audioPulseCorners: c })}
                    />
                  </div>
                  <div className="errl-bfx-mic-row">
                    <button
                      type="button"
                      className={`errl-fx-play-btn${micState.active ? ' is-playing' : ''}`}
                      onClick={() => window.dispatchEvent(new Event(BORDER_FX_MIC_TOGGLE_EVENT))}
                    >
                      <span>{micState.active ? 'Stop Mic' : 'Use Mic'}</span>
                    </button>
                    <span className="errl-studio-note">
                      {micState.error || (micState.active ? 'Reacting live to microphone input.' : 'Ambient wave by default — optionally react to mic.')}
                    </span>
                  </div>
                </>
              ) : null}
            </div>
            </MobileSliderLockGroup>
          </StudioAccordion>
        ) : null}

        {/* FLAT TOGGLE LIST */}
        <div className="errl-studio-list">
          {!isFull && !hideBasicControls ? (
            <StudioToggleRow
              id={`${idPrefix}-invert-colors`}
              label="Invert colors (Light)"
              checked={draftInvertColors}
              onChange={(checked) => updateDraft({ invertColors: checked })}
            />
          ) : null}
          <StudioToggleRow
            id={`${idPrefix}-portal-fx`}
            label={<>Forum backdrop &amp; bubbles <span className="errl-gpu-hint">GPU heavy</span></>}
            isDefault={true}
            checked={draftPortalFxEnabled}
            onChange={handlePortalFx}
          />
          <StudioToggleRow
            id={`${idPrefix}-header-orbit`}
            label={<>Bubble Snake <span className="errl-gpu-hint">GPU heavy</span></>}
            checked={draftHeaderSnakeEnabled}
            onChange={handleHeaderSnake}
          />
        </div>

        {/* TARGETABLE BUBBLE SNAKE QUICK CONTROLS (quick mode) */}
        {!isFull && draftHeaderSnakeEnabled ? (
          <StudioAccordion summary="Bubble Snake" badge={snakeStatusBadge}>
            <div className="errl-studio-stack">
              <div className="errl-studio-field">
                <span>Show on</span>
                <div className="errl-bfx-targets" role="group" aria-label="Bubble Snake targets">
                  {visibleSnakeTargets.map((item) => {
                    const checked = Boolean(activeSnakeTargets[item.key] ?? DEFAULT_SNAKE_TARGETS[item.key]);
                    return (
                      <label
                        key={item.key}
                        className={`errl-bfx-target-chip${checked ? ' is-checked' : ''}`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleSnakeTarget(item.key)}
                        />
                        <span>{item.label}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
              <div className="errl-studio-bar">
                <div className="errl-studio-field" style={{ flex: 1 }}>
                  <span>Snake head</span>
                  <ErrlSelect
                    ariaLabel="Snake head"
                    value={draftBorderFxOpts.snakeHead || 'auto'}
                    options={[
                      { value: 'auto', label: 'Auto (Avatar / Errl)' },
                      { value: 'avatar', label: 'My Avatar' },
                      { value: 'errl', label: 'Errl Face' },
                      { value: 'both', label: 'Errl + Avatar' },
                      { value: 'bubbles', label: 'Bubbles only' },
                    ]}
                    onChange={(val) => handleHeaderHeadSelect(val)}
                  />
                </div>
                <button
                  type="button"
                  className={`errl-fx-play-btn${draftBorderFxOpts.snakePaused ? ' is-paused' : ' is-playing'}`}
                  onClick={() => patchBorderFxOpts({ snakePaused: !draftBorderFxOpts.snakePaused })}
                >
                  <span aria-hidden="true">{draftBorderFxOpts.snakePaused ? '▶' : '⏸'}</span>
                  <span>{draftBorderFxOpts.snakePaused ? 'Play' : 'Pause'}</span>
                </button>
              </div>
              <div className="errl-studio-field">
                <span>Growth / fill</span>
                <SegmentedPills
                  options={SNAKE_GROWTH_OPTIONS}
                  defaultValue="manual"
                  value={growthMode}
                  onSelect={(v) => patchBorderFxOpts({ snakeGrowthMode: v })}
                  ariaLabel="Bubble Snake growth mode"
                />
              </div>
              <MobileSliderLockGroup label="Snake sliders" compact={true}>
                {growthMode === 'manual' ? (
                  <StudioStepSlider
                    id={`${idPrefix}-q-snake-trail`}
                    label="Manual fill"
                    value={draftBorderFxOpts.snakeCount}
                    min={0}
                    max={100}
                    step={1}
                    formatValue={(v) => (v === 0 ? 'Solo' : `${v}%`)}
                    accentColor={studioAccent}
                    onChange={(v) => patchBorderFxOpts({ snakeCount: v })}
                  />
                ) : null}
                <div className="errl-studio-slider-grid">
                  <StudioStepSlider
                    id={`${idPrefix}-q-snake-speed`}
                    label="Speed"
                    value={draftBorderFxOpts.snakeSpeed}
                    min={0.05}
                    max={5.0}
                    step={0.05}
                    formatValue={(v) => `${v.toFixed(2)}×`}
                    accentColor="#e879f9"
                    onChange={(v) => patchBorderFxOpts({ snakeSpeed: v })}
                  />
                  <StudioStepSlider
                    id={`${idPrefix}-q-snake-rail`}
                    label="Rail"
                    value={draftBorderFxOpts.snakeRailWidth}
                    min={0}
                    max={8}
                    step={1}
                    formatValue={(v) => (v === 0 ? 'Off' : `${v}px`)}
                    accentColor="#00f5a0"
                    onChange={(v) => patchBorderFxOpts({ snakeRailWidth: v })}
                  />
                </div>
              </MobileSliderLockGroup>
              {draftBorderFxMode === 'audio' ? (
                <>
                  <div className="errl-studio-list">
                    <StudioToggleRow
                      id={`${idPrefix}-q-snake-ride-wave`}
                      label="Ride Audio Wave"
                      description="Wiggle along active Audio Wave path"
                      checked={draftBorderFxOpts.snakeRideWave !== false}
                      onChange={(c) => patchBorderFxOpts({ snakeRideWave: c })}
                    />
                  </div>
                  {draftBorderFxOpts.snakeRideWave !== false ? (
                    <div className="errl-studio-field">
                      <span>Track position</span>
                      <SegmentedPills
                        options={[
                          { value: 'rail', label: 'On Rail' },
                          { value: 'inside', label: 'Inside' },
                          { value: 'outside', label: 'Outside' },
                        ]}
                        defaultValue="rail"
                        value={draftBorderFxOpts.snakePosition || 'rail'}
                        onSelect={(v) => patchBorderFxOpts({ snakePosition: v })}
                        ariaLabel="Bubble Snake track position"
                      />
                    </div>
                  ) : null}
                </>
              ) : null}
            </div>
          </StudioAccordion>
        ) : null}

        {/* COMPACT BACKDROP & BUBBLES TUNER (quick mode) */}
        {!isFull && draftPortalFxEnabled ? (
          <StudioAccordion summary="Background & Bubbles" badge={backdropStatusBadge}>
            <div className="errl-studio-stack">
              <div className="errl-studio-list">
                <StudioToggleRow
                  id={`${idPrefix}-q-bg-stars`}
                  label="Starfield"
                  isDefault={true}
                  checked={draftBackdropFx.stars}
                  onChange={(checked) => patchBackdropFx({ stars: checked })}
                />
                <StudioToggleRow
                  id={`${idPrefix}-q-bg-vignette`}
                  label="Cosmic vignette"
                  isDefault={true}
                  checked={draftBackdropFx.vignette}
                  onChange={(checked) => patchBackdropFx({ vignette: checked })}
                />
                <StudioToggleRow
                  id={`${idPrefix}-q-bg-bubbles`}
                  label="Rising bubbles"
                  isDefault={true}
                  checked={draftBackdropFx.rbEnabled}
                  onChange={(checked) => patchBackdropFx({ rbEnabled: checked })}
                />
              </div>
              <div className="errl-studio-field">
                <span>Backdrop</span>
                <ErrlSelect
                  ariaLabel="Backdrop style"
                  value={bubbleLab.backdrop}
                  options={BACKDROPS.map((b) => ({ value: b.id, label: b.name }))}
                  onChange={(val) => patchBubbleLab({ backdrop: val })}
                />
              </div>
              {draftBackdropFx.rbEnabled ? (
                <>
                  {renderBubbleInteractionBlock(`${idPrefix}-q`)}
                  <div className="errl-studio-slider-grid">
                    <div className="errl-studio-field">
                      <span>Form</span>
                      <ErrlSelect
                        ariaLabel="Bubble form"
                        value={bubbleLab.form}
                        options={BUBBLE_FORMS.map((f) => ({ value: f.id, label: f.name }))}
                        onChange={(val) => patchBubbleLab({ form: val, activeForms: [val], mixForms: false })}
                      />
                    </div>
                    <div className="errl-studio-field">
                      <span>Fill</span>
                      <ErrlSelect
                        ariaLabel="Bubble fill"
                        value={bubbleLab.fillStyle}
                        options={FILL_STYLES.map((f) => ({ value: f.id, label: f.name }))}
                        onChange={(val) => patchBubbleLab({ fillStyle: val, activeFills: [val], blendFills: false })}
                      />
                    </div>
                  </div>
                  <div className="errl-studio-slider-grid">
                    <div className="errl-studio-field">
                      <span>Finish</span>
                      <ErrlSelect
                        ariaLabel="Bubble finish"
                        value={bubbleLab.finish}
                        options={BUBBLE_FINISHES.map((fn) => ({ value: fn.id, label: fn.name }))}
                        onChange={(val) => patchBubbleLab({ finish: val, activeFinishes: [val], mixFinishes: false })}
                      />
                    </div>
                    <div className="errl-studio-field">
                      <span>Palette</span>
                      <ErrlSelect
                        ariaLabel="Bubble palette"
                        value={bubbleLab.palette}
                        options={PALETTE_IDS.map((pid) => ({ value: pid, label: PALETTES[pid].name }))}
                        onChange={(val) => patchBubbleLab({ palette: val, activePalettes: [val], mixPalettes: false })}
                      />
                    </div>
                  </div>
                  <MobileSliderLockGroup label="Bubble sliders" compact={true}>
                    <div className="errl-studio-slider-grid">
                      <StudioStepSlider
                        id={`${idPrefix}-q-bg-count`}
                        label="Count"
                        min={8}
                        max={42}
                        step={1}
                        value={bubbleLab.count}
                        formatValue={(v) => `${Math.round(v)}`}
                        accentColor={studioAccent}
                        onChange={(v) => patchBubbleLab({ count: Math.round(v) })}
                      />
                      <StudioStepSlider
                        id={`${idPrefix}-q-bg-speed`}
                        label="Speed"
                        min={0.1}
                        max={2.4}
                        step={0.05}
                        value={bubbleLab.riseSpeed}
                        formatValue={(v) => `${v.toFixed(2)}×`}
                        accentColor={studioAccent}
                        onChange={(v) => patchBubbleLab({ riseSpeed: v })}
                      />
                    </div>
                  </MobileSliderLockGroup>
                </>
              ) : null}
            </div>
          </StudioAccordion>
        ) : null}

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
                Turn on Bubble Snake or Forum backdrop &amp; bubbles above to tune advanced options.
              </p>
            ) : null}

            {/* ACCORDION 1: Bubble Snake (hidden when off) */}
            {draftHeaderSnakeEnabled ? (
            <StudioAccordion summary="Bubble Snake" badge={snakeStatusBadge}>
              <div className="errl-studio-stack">
                <div className="errl-studio-field">
                  <span>Show on</span>
                  <div className="errl-bfx-targets" role="group" aria-label="Bubble Snake targets">
                    {visibleSnakeTargets.map((item) => {
                      const checked = Boolean(activeSnakeTargets[item.key] ?? DEFAULT_SNAKE_TARGETS[item.key]);
                      return (
                        <label
                          key={item.key}
                          className={`errl-bfx-target-chip${checked ? ' is-checked' : ''}`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleSnakeTarget(item.key)}
                          />
                          <span>{item.label}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
                <div className="errl-studio-bar">
                  <div className="errl-studio-field" style={{ flex: 1 }}>
                    <span>Snake head</span>
                    <ErrlSelect
                      ariaLabel="Snake head"
                      value={draftBorderFxOpts.snakeHead || 'auto'}
                      options={[
                        { value: 'auto', label: 'Auto (Avatar / Errl) — Default' },
                        { value: 'avatar', label: 'My Avatar' },
                        { value: 'errl', label: 'Errl Face' },
                        { value: 'both', label: 'Errl + Avatar' },
                        { value: 'bubbles', label: 'Bubbles only' },
                      ]}
                      onChange={(val) => handleHeaderHeadSelect(val)}
                    />
                  </div>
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
                    defaultValue="manual"
                    value={growthMode}
                    disabled={!draftHeaderSnakeEnabled}
                    onSelect={(v) => patchBorderFxOpts({ snakeGrowthMode: v })}
                    ariaLabel="Header snake growth mode"
                  />
                </div>

                <MobileSliderLockGroup label="Snake sliders">
                {growthMode === 'manual' ? (
                  <StudioStepSlider
                    id={`${idPrefix}-snake-trail`}
                    label="Manual fill"
                    value={draftBorderFxOpts.snakeCount}
                    min={0}
                    max={100}
                    step={1}
                    formatValue={(v) => (v === 0 ? 'Solo' : `${v}%`)}
                    accentColor={studioAccent}
                    disabled={!draftHeaderSnakeEnabled}
                    onChange={(v) => patchBorderFxOpts({ snakeCount: v })}
                  />
                ) : null}
                <div className="errl-studio-slider-grid">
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
                </div>
                </MobileSliderLockGroup>
                {draftBorderFxMode === 'audio' ? (
                  <>
                    <div className="errl-studio-list">
                      <StudioToggleRow
                        id={`${idPrefix}-snake-ride-wave`}
                        label="Ride Audio Wave"
                        description="Wiggle along active Audio Wave path"
                        checked={draftBorderFxOpts.snakeRideWave !== false}
                        onChange={(c) => patchBorderFxOpts({ snakeRideWave: c })}
                      />
                    </div>
                    {draftBorderFxOpts.snakeRideWave !== false ? (
                      <div className="errl-studio-field">
                        <span>Track position</span>
                        <SegmentedPills
                          options={[
                            { value: 'rail', label: 'On Rail' },
                            { value: 'inside', label: 'Inside' },
                            { value: 'outside', label: 'Outside' },
                          ]}
                          defaultValue="rail"
                          value={draftBorderFxOpts.snakePosition || 'rail'}
                          disabled={!draftHeaderSnakeEnabled}
                          onSelect={(v) => patchBorderFxOpts({ snakePosition: v })}
                          ariaLabel="Bubble Snake track position"
                        />
                      </div>
                    ) : null}
                  </>
                ) : null}
              </div>
            </StudioAccordion>
            ) : null}

            {/* ACCORDION 2: Background & Bubbles (hidden when off) */}
            {draftPortalFxEnabled ? (
            <StudioAccordion summary="Background & Bubbles" badge={backdropStatusBadge}>
              <div className="errl-studio-stack">
                <p className="errl-studio-note">
                  Forum backdrop &amp; bubbles — live preview updates immediately; click Save to keep.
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

                <div className="errl-studio-field">
                  <span>Backdrop</span>
                  <ErrlSelect
                    ariaLabel="Backdrop style"
                    value={bubbleLab.backdrop}
                    options={BACKDROPS.map((b) => ({ value: b.id, label: b.name }))}
                    onChange={(val) => patchBubbleLab({ backdrop: val })}
                  />
                </div>

                {draftBackdropFx.rbEnabled ? (
                  <>
                    {renderBubbleInteractionBlock(idPrefix)}

                    {/* FORMS */}
                <div className="errl-blab-section">
                  <div className="errl-blab-head">
                    <span>Form</span>
                    <button
                      type="button"
                      className={`errl-blab-mix-btn${bubbleLab.mixForms ? ' is-active' : ''}`}
                      aria-pressed={bubbleLab.mixForms ? 'true' : 'false'}
                      disabled={!draftBackdropFx.rbEnabled}
                      onClick={() => patchBubbleLab({ mixForms: !bubbleLab.mixForms })}
                    >
                      Mix
                    </button>
                  </div>
                  <div className="errl-blab-grid" role="group" aria-label="Bubble forms">
                    {BUBBLE_FORMS.map((f) => {
                      const active = bubbleLab.mixForms
                        ? bubbleLab.activeForms.includes(f.id)
                        : bubbleLab.form === f.id;
                      return (
                        <button
                          key={f.id}
                          type="button"
                          className={`errl-blab-chip${active ? ' is-active' : ''}`}
                          aria-pressed={active ? 'true' : 'false'}
                          title={f.description}
                          disabled={!draftBackdropFx.rbEnabled}
                          onClick={() => toggleBubbleLabMulti('activeForms', 'form', 'mixForms', f.id)}
                        >
                          {f.name}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* INTERIOR FILLS */}
                <div className="errl-blab-section">
                  <div className="errl-blab-head">
                    <span>Interior Fill</span>
                    <button
                      type="button"
                      className={`errl-blab-mix-btn${bubbleLab.blendFills ? ' is-active' : ''}`}
                      aria-pressed={bubbleLab.blendFills ? 'true' : 'false'}
                      disabled={!draftBackdropFx.rbEnabled}
                      onClick={() => patchBubbleLab({ blendFills: !bubbleLab.blendFills })}
                    >
                      Blend
                    </button>
                  </div>
                  <div className="errl-blab-grid" role="group" aria-label="Bubble interior fills">
                    {FILL_STYLES.map((f) => {
                      const active = bubbleLab.blendFills
                        ? bubbleLab.activeFills.includes(f.id)
                        : bubbleLab.fillStyle === f.id;
                      return (
                        <button
                          key={f.id}
                          type="button"
                          className={`errl-blab-chip${active ? ' is-active' : ''}`}
                          aria-pressed={active ? 'true' : 'false'}
                          title={f.description}
                          disabled={!draftBackdropFx.rbEnabled}
                          onClick={() => toggleBubbleLabMulti('activeFills', 'fillStyle', 'blendFills', f.id)}
                        >
                          {f.name}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* FINISH */}
                <div className="errl-blab-section">
                  <div className="errl-blab-head">
                    <span>Finish</span>
                    <button
                      type="button"
                      className={`errl-blab-mix-btn${bubbleLab.mixFinishes ? ' is-active' : ''}`}
                      aria-pressed={bubbleLab.mixFinishes ? 'true' : 'false'}
                      disabled={!draftBackdropFx.rbEnabled}
                      onClick={() => patchBubbleLab({ mixFinishes: !bubbleLab.mixFinishes })}
                    >
                      Mix
                    </button>
                  </div>
                  <div className="errl-blab-grid" role="group" aria-label="Bubble finishes">
                    {BUBBLE_FINISHES.map((fn) => {
                      const active = bubbleLab.mixFinishes
                        ? bubbleLab.activeFinishes.includes(fn.id)
                        : bubbleLab.finish === fn.id;
                      return (
                        <button
                          key={fn.id}
                          type="button"
                          className={`errl-blab-chip${active ? ' is-active' : ''}`}
                          aria-pressed={active ? 'true' : 'false'}
                          title={fn.description}
                          disabled={!draftBackdropFx.rbEnabled}
                          onClick={() => toggleBubbleLabMulti('activeFinishes', 'finish', 'mixFinishes', fn.id)}
                        >
                          {fn.name}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* PALETTES */}
                <div className="errl-blab-section">
                  <div className="errl-blab-head">
                    <span>Palette</span>
                    <button
                      type="button"
                      className={`errl-blab-mix-btn${bubbleLab.mixPalettes ? ' is-active' : ''}`}
                      aria-pressed={bubbleLab.mixPalettes ? 'true' : 'false'}
                      disabled={!draftBackdropFx.rbEnabled}
                      onClick={() => patchBubbleLab({ mixPalettes: !bubbleLab.mixPalettes })}
                    >
                      Mix
                    </button>
                  </div>
                  <div className="errl-blab-grid errl-blab-grid--palettes" role="group" aria-label="Bubble color palettes">
                    {PALETTE_IDS.map((pid) => {
                      const pal = PALETTES[pid];
                      const active = bubbleLab.mixPalettes
                        ? bubbleLab.activePalettes.includes(pid)
                        : bubbleLab.palette === pid;
                      return (
                        <button
                          key={pid}
                          type="button"
                          className={`errl-blab-chip errl-blab-chip--palette${active ? ' is-active' : ''}`}
                          aria-pressed={active ? 'true' : 'false'}
                          disabled={!draftBackdropFx.rbEnabled}
                          onClick={() => toggleBubbleLabMulti('activePalettes', 'palette', 'mixPalettes', pid)}
                        >
                          <span className="errl-blab-dots" aria-hidden="true">
                            {pal.colors.slice(0, 4).map((hex, idx) => (
                              <i key={idx} className="errl-blab-dot" style={{ backgroundColor: hex }} />
                            ))}
                          </span>
                          <span>{pal.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* SCENE & MOTION SELECTS */}
                <div className="errl-studio-field">
                  <span>Blend</span>
                  <ErrlSelect
                    ariaLabel="Bubble blend mode"
                    value={bubbleLab.blendMode}
                    options={BLEND_MODES.map((bm) => ({ value: bm.id, label: bm.name }))}
                    onChange={(val) => patchBubbleLab({ blendMode: val })}
                  />
                </div>

                <StudioAccordion summary="Motion & Size Tuning">
                <MobileSliderLockGroup label="Bubble Lab sliders">
                  <div className="errl-studio-slider-grid">
                    <StudioStepSlider
                      id={`${idPrefix}-bl-count`}
                      label="Count"
                      min={8}
                      max={42}
                      step={1}
                      value={bubbleLab.count}
                      disabled={!draftBackdropFx.rbEnabled}
                      formatValue={(v) => `${Math.round(v)}`}
                      accentColor={studioAccent}
                      onChange={(v) => patchBubbleLab({ count: Math.round(v) })}
                    />
                    <StudioStepSlider
                      id={`${idPrefix}-bl-scale`}
                      label="Scale"
                      min={0.5}
                      max={1.85}
                      step={0.05}
                      value={bubbleLab.scale}
                      disabled={!draftBackdropFx.rbEnabled}
                      formatValue={(v) => `${v.toFixed(2)}×`}
                      accentColor="#e879f9"
                      onChange={(v) => patchBubbleLab({ scale: v })}
                    />
                  </div>
                  <div className="errl-studio-slider-grid">
                    <StudioStepSlider
                      id={`${idPrefix}-bl-speed`}
                      label="Rise speed"
                      min={0}
                      max={2.6}
                      step={0.05}
                      value={bubbleLab.riseSpeed}
                      disabled={!draftBackdropFx.rbEnabled}
                      formatValue={(v) => `${v.toFixed(2)}×`}
                      accentColor={studioAccent}
                      onChange={(v) => patchBubbleLab({ riseSpeed: v })}
                    />
                    <StudioStepSlider
                      id={`${idPrefix}-bl-wobble`}
                      label="Wobble"
                      min={0}
                      max={2.0}
                      step={0.05}
                      value={bubbleLab.wobble}
                      disabled={!draftBackdropFx.rbEnabled}
                      formatValue={(v) => `${v.toFixed(2)}×`}
                      accentColor="#00f5a0"
                      onChange={(v) => patchBubbleLab({ wobble: v })}
                    />
                  </div>
                  <div className="errl-studio-slider-grid errl-studio-slider-grid--3">
                    <StudioStepSlider
                      id={`${idPrefix}-bl-opacity`}
                      label="Opacity"
                      min={0.2}
                      max={1.0}
                      step={0.05}
                      value={bubbleLab.opacity}
                      disabled={!draftBackdropFx.rbEnabled}
                      formatValue={(v) => `${Math.round(v * 100)}%`}
                      accentColor={studioAccent}
                      onChange={(v) => patchBubbleLab({ opacity: v })}
                    />
                    <StudioStepSlider
                      id={`${idPrefix}-bl-rim`}
                      label="Rim"
                      min={0.5}
                      max={3.0}
                      step={0.1}
                      value={bubbleLab.rimThickness}
                      disabled={!draftBackdropFx.rbEnabled}
                      formatValue={(v) => v.toFixed(1)}
                      accentColor="#e879f9"
                      onChange={(v) => patchBubbleLab({ rimThickness: v })}
                    />
                    <StudioStepSlider
                      id={`${idPrefix}-bl-sheen`}
                      label="Sheen"
                      min={0.25}
                      max={1.6}
                      step={0.05}
                      value={bubbleLab.sheen}
                      disabled={!draftBackdropFx.rbEnabled}
                      formatValue={(v) => v.toFixed(2)}
                      accentColor="#00f5a0"
                      onChange={(v) => patchBubbleLab({ sheen: v })}
                    />
                  </div>
                  <div className="errl-studio-slider-grid">
                    <StudioStepSlider
                      id={`${idPrefix}-bl-colorshift`}
                      label="Color shift"
                      min={0}
                      max={2.2}
                      step={0.05}
                      value={bubbleLab.colorShift}
                      disabled={!draftBackdropFx.rbEnabled}
                      formatValue={(v) => v.toFixed(2)}
                      accentColor="#e879f9"
                      onChange={(v) => patchBubbleLab({ colorShift: v })}
                    />
                    <StudioStepSlider
                      id={`${idPrefix}-bl-trail`}
                      label="Trail"
                      min={0}
                      max={1.0}
                      step={0.05}
                      value={bubbleLab.trail}
                      disabled={!draftBackdropFx.rbEnabled}
                      formatValue={(v) => `${Math.round(v * 100)}%`}
                      accentColor={studioAccent}
                      onChange={(v) => patchBubbleLab({ trail: v })}
                    />
                  </div>
                  <div className="errl-studio-slider-grid">
                    <StudioStepSlider
                      id={`${idPrefix}-bl-ripple-strength`}
                      label="Ripple strength"
                      min={0}
                      max={1.8}
                      step={0.1}
                      value={bubbleLab.rippleIntensity ?? 1.0}
                      disabled={!bubbleLab.ripples}
                      formatValue={(v) => `${v.toFixed(1)}×`}
                      accentColor="#e879f9"
                      onChange={(v) => patchBubbleLab({ rippleIntensity: v })}
                    />
                    <StudioStepSlider
                      id={`${idPrefix}-bl-attract-strength`}
                      label="Attract strength"
                      min={0}
                      max={1.6}
                      step={0.1}
                      value={bubbleLab.attractIntensity ?? 0.6}
                      disabled={!bubbleLab.attract}
                      formatValue={(v) => `${v.toFixed(1)}×`}
                      accentColor={studioAccent}
                      onChange={(v) => patchBubbleLab({ attractIntensity: v })}
                    />
                  </div>
                </MobileSliderLockGroup>
                </StudioAccordion>
                  </>
                ) : null}

                {draftBackdropFx.hueEnabled ? (
                  <MobileSliderLockGroup label="Backdrop hue sliders">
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
                  </MobileSliderLockGroup>
                ) : null}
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

      <div className="errl-studio-meta-toggles">
        {!isFull ? (
          <button
            type="button"
            className="mobile-nav-style__lab-link errl-pull-phone-btn"
            onClick={pullFromErrlPhone}
          >
            ↙ Pull look from Errl Phone
          </button>
        ) : null}
        {isTouchOrCompact ? (
          <StudioToggleRow
            id={`${idPrefix}-scroll-lock`}
            label="Lock controls while scrolling"
            description="Prevents accidental taps while scrolling"
            checked={mobileSliderLockEnabled}
            onChange={(checked) => setMobileSliderLockEnabled(checked)}
          />
        ) : null}
      </div>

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
