'use client';

import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { STYLE_PREVIEW_EVENT, getStylePreview } from '../lib/stylePreviewBus';

const AVATAR_FRAME_KEY = 'errl_avatar_frame_mode_v1';
const VALID_AVATAR_FRAMES = new Set(['ring', 'glow', 'minimal']);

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
  refresh: async () => {}
});

export function UiPrefsProvider({ 
  initialLoreEnabled = false, 
  initialColorMode = 0,
  initialBorderColor = null,
  initialInvertColors = false,
  children 
}) {
  const [loreEnabled, setLoreEnabled] = useState(!!initialLoreEnabled);
  const [uiColorMode, setUiColorMode] = useState(initialColorMode);
  const [uiBorderColor, setUiBorderColor] = useState(initialBorderColor);
  const [uiInvertColors, setUiInvertColors] = useState(!!initialInvertColors);
  const [avatarFrameMode, setAvatarFrameModeState] = useState('glow');
  const [preview, setPreview] = useState(null);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(AVATAR_FRAME_KEY);
      if (saved && VALID_AVATAR_FRAMES.has(saved)) {
        setAvatarFrameModeState(saved);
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

  useEffect(() => {
    setLoreEnabled(!!initialLoreEnabled);
    setUiColorMode(initialColorMode);
    setUiBorderColor(initialBorderColor);
    setUiInvertColors(!!initialInvertColors);
  }, [initialLoreEnabled, initialColorMode, initialBorderColor, initialInvertColors]);

  useEffect(() => {
    const root = document.documentElement;
    const effColorMode = preview?.uiColorMode !== undefined ? preview.uiColorMode : uiColorMode;
    const effBorderColor = preview?.uiBorderColor !== undefined ? preview.uiBorderColor : uiBorderColor;
    const effInvertColors = preview?.uiInvertColors !== undefined ? Boolean(preview.uiInvertColors) : uiInvertColors;
    const effAvatarFrame = preview?.avatarFrameMode !== undefined
      ? (VALID_AVATAR_FRAMES.has(preview.avatarFrameMode) ? preview.avatarFrameMode : 'glow')
      : avatarFrameMode;

    root.setAttribute('data-ui-color-mode', effColorMode.toString());
    root.setAttribute('data-ui-invert', effInvertColors.toString());
    root.setAttribute('data-avatar-frame-mode', effAvatarFrame);
    if (effBorderColor) {
      root.style.setProperty('--ui-border-color', effBorderColor);
    } else {
      root.style.removeProperty('--ui-border-color');
    }
  }, [uiColorMode, uiInvertColors, uiBorderColor, avatarFrameMode, preview]);

  const refresh = async () => {
    try {
      const res = await fetch('/api/auth/me', { method: 'GET' });
      const payload = await res.json();
      if (payload?.user) {
        setLoreEnabled(!!payload.user.uiLoreEnabled);
        setUiColorMode(payload.user.uiColorMode ?? 0);
        setUiBorderColor(payload.user.uiBorderColor ?? null);
        setUiInvertColors(!!payload.user.uiInvertColors);
      }
    } catch (e) {
      // If not authed or request fails, keep current values.
    }
  };

  const value = useMemo(() => ({ 
    loreEnabled, setLoreEnabled, 
    uiColorMode, setUiColorMode,
    uiBorderColor, setUiBorderColor,
    uiInvertColors, setUiInvertColors,
    avatarFrameMode, setAvatarFrameMode,
    refresh 
  }), [loreEnabled, uiColorMode, uiBorderColor, uiInvertColors, avatarFrameMode]);

  return <UiPrefsContext.Provider value={value}>{children}</UiPrefsContext.Provider>;
}

export function useUiPrefs() {
  return useContext(UiPrefsContext);
}
