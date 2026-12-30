'use client';

import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { STYLE_PREVIEW_EVENT, getStylePreview } from '../lib/stylePreviewBus';
import { getUsernameColorHex } from '../lib/usernameColor';

const AVATAR_FRAME_KEY = 'errl_avatar_frame_mode_v1';
const AVATAR_FRAME_COLOR_KEY = 'errl_avatar_frame_color_v1';
const GUEST_UI_PREFS_KEY = 'errl_guest_ui_prefs_v1';
const VALID_AVATAR_FRAMES = new Set(['ring', 'glow', 'minimal']);

function normalizeAvatarFrameColor(val) {
  return typeof val === 'string' && /^#[0-9A-Fa-f]{6}$/.test(val.trim())
    ? val.trim().toLowerCase()
    : null;
}

const UiPrefsContext = createContext({
  loreEnabled: false,
  setLoreEnabled: () => {},
  uiColorMode: 0,
  setUiColorMode: () => {},
  uiBorderColor: null,
  setUiBorderColor: () => {},
  uiInvertColors: false,
  setUiInvertColors: () => {},
  avatarFrameMode: 'glow',
  setAvatarFrameMode: () => {},
  avatarFrameColor: null,
  setAvatarFrameColor: () => {},
  effectiveAvatarFrameColor: '#34e1ff',
  refresh: async () => {}
});

export function UiPrefsProvider({ 
  initialIsSignedIn = false,
  initialLoreEnabled = false, 
  initialColorMode = 0,
  initialBorderColor = null,
  initialInvertColors = false,
  initialUsernameColor = null,
  children 
}) {
  const [loreEnabled, setLoreEnabled] = useState(!!initialLoreEnabled);
  const [uiColorMode, setUiColorMode] = useState(initialColorMode);
  const [uiBorderColor, setUiBorderColor] = useState(initialBorderColor);
  const [uiInvertColors, setUiInvertColors] = useState(!!initialInvertColors);
  const [avatarFrameMode, setAvatarFrameModeState] = useState('glow');
  const [avatarFrameColor, setAvatarFrameColorState] = useState(null);
  const [usernameColor, setUsernameColor] = useState(() => normalizeAvatarFrameColor(initialUsernameColor));
  const [preview, setPreview] = useState(null);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(AVATAR_FRAME_KEY);
      if (saved && VALID_AVATAR_FRAMES.has(saved)) {
        setAvatarFrameModeState(saved);
      }
      const savedColor = normalizeAvatarFrameColor(window.localStorage.getItem(AVATAR_FRAME_COLOR_KEY));
      if (savedColor) {
        setAvatarFrameColorState(savedColor);
      }
    } catch (_) {}
  }, []);

  useEffect(() => {
    const syncPreview = () => {
      const cur = getStylePreview();
      setPreview(cur ? { ...cur } : null);
    };
    syncPreview();
    window.addEventListener(STYLE_PREVIEW_EVENT, syncPreview);
    return () => window.removeEventListener(STYLE_PREVIEW_EVENT, syncPreview);
  }, []);

  const setAvatarFrameMode = (next) => {
    const valid = VALID_AVATAR_FRAMES.has(next) ? next : 'glow';
    setAvatarFrameModeState(valid);
    try {
      window.localStorage.setItem(AVATAR_FRAME_KEY, valid);
    } catch (_) {}
  };

  const setAvatarFrameColor = (next) => {
    const normalized = normalizeAvatarFrameColor(next);
    setAvatarFrameColorState(normalized);
    try {
      if (normalized) {
        window.localStorage.setItem(AVATAR_FRAME_COLOR_KEY, normalized);
      } else {
        window.localStorage.removeItem(AVATAR_FRAME_COLOR_KEY);
      }
    } catch (_) {}
  };

  useEffect(() => {
    setLoreEnabled(!!initialLoreEnabled);
    setUiColorMode(initialColorMode);
    setUiBorderColor(initialBorderColor);
    setUiInvertColors(!!initialInvertColors);
    setUsernameColor(normalizeAvatarFrameColor(initialUsernameColor));
  }, [initialLoreEnabled, initialColorMode, initialBorderColor, initialInvertColors, initialUsernameColor]);

  // Hydrate explicitly saved local theme for signed-out guests (never auto-written on mount/preview)
  useEffect(() => {
    if (initialIsSignedIn) return;
    try {
      const raw = window.localStorage.getItem(GUEST_UI_PREFS_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return;
      const cm = Number(parsed.colorMode);
      if (Number.isInteger(cm) && cm >= 0 && cm <= 2) {
        setUiColorMode(cm);
      }
      if (typeof parsed.borderColor === 'string' && /^#[0-9A-Fa-f]{6}$/.test(parsed.borderColor.trim())) {
        setUiBorderColor(parsed.borderColor.trim().toLowerCase());
      }
      if (parsed.invertColors !== undefined) {
        setUiInvertColors(Boolean(parsed.invertColors));
      }
    } catch (_) {}
  }, [initialIsSignedIn]);

  useEffect(() => {
    const root = document.documentElement;
    const effColorMode = preview?.uiColorMode !== undefined ? preview.uiColorMode : uiColorMode;
    const effBorderColor = preview?.uiBorderColor !== undefined ? preview.uiBorderColor : uiBorderColor;
    const effInvertColors = preview?.uiInvertColors !== undefined ? Boolean(preview.uiInvertColors) : uiInvertColors;
    const effAvatarFrame = preview?.avatarFrameMode !== undefined
      ? (VALID_AVATAR_FRAMES.has(preview.avatarFrameMode) ? preview.avatarFrameMode : 'glow')
      : avatarFrameMode;
    const hasPreviewFrameColor = Boolean(
      preview && Object.prototype.hasOwnProperty.call(preview, 'avatarFrameColor')
    );
    const effAvatarFrameColor =
      (hasPreviewFrameColor ? normalizeAvatarFrameColor(preview.avatarFrameColor) : avatarFrameColor) ||
      usernameColor ||
      '#34e1ff';

    root.setAttribute('data-ui-color-mode', effColorMode.toString());
    root.setAttribute('data-ui-invert', effInvertColors.toString());
    root.setAttribute('data-avatar-frame-mode', effAvatarFrame);
    root.style.setProperty('--avatar-frame-color', effAvatarFrameColor);
    if (effBorderColor) {
      root.style.setProperty('--ui-border-color', effBorderColor);
    } else {
      root.style.removeProperty('--ui-border-color');
    }
  }, [uiColorMode, uiInvertColors, uiBorderColor, avatarFrameMode, avatarFrameColor, usernameColor, preview]);

  const refresh = async () => {
    try {
      const res = await fetch('/api/auth/me', { method: 'GET' });
      const payload = await res.json();
      if (payload?.user) {
        setLoreEnabled(!!payload.user.uiLoreEnabled);
        setUiColorMode(payload.user.uiColorMode ?? 0);
        setUiBorderColor(payload.user.uiBorderColor ?? null);
        setUiInvertColors(!!payload.user.uiInvertColors);
        if (payload.user.username) {
          const prefIdx = payload.user.preferredUsernameColorIndex ?? payload.user.preferred_username_color_index ?? null;
          setUsernameColor(normalizeAvatarFrameColor(getUsernameColorHex(payload.user.username, prefIdx)));
        }
      }
    } catch (e) {
      // If not authed or request fails, keep current values.
    }
  };

  const effectiveAvatarFrameColor = avatarFrameColor || usernameColor || '#34e1ff';

  const value = useMemo(() => ({ 
    loreEnabled, setLoreEnabled, 
    uiColorMode, setUiColorMode,
    uiBorderColor, setUiBorderColor,
    uiInvertColors, setUiInvertColors,
    avatarFrameMode, setAvatarFrameMode,
    avatarFrameColor, setAvatarFrameColor,
    effectiveAvatarFrameColor,
    refresh 
  }), [loreEnabled, uiColorMode, uiBorderColor, uiInvertColors, avatarFrameMode, avatarFrameColor, effectiveAvatarFrameColor]);

  return <UiPrefsContext.Provider value={value}>{children}</UiPrefsContext.Provider>;
}

export function useUiPrefs() {
  return useContext(UiPrefsContext);
}
