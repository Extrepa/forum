'use client';

import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import { STYLE_PREVIEW_EVENT, getStylePreview } from '../lib/stylePreviewBus';

const BOOMBOX_ENABLED_KEY = 'errl_boombox_enabled';

const BoomboxPrefsContext = createContext({
  boomboxEnabled: false,
  setBoomboxEnabled: () => {},
});

const BoomboxWidget = dynamic(
  () => import('./boombox/BoomboxWidget'),
  { ssr: false }
);

export function BoomboxPrefsProvider({ children }) {
  const [boomboxEnabled, setBoomboxEnabledState] = useState(false);
  const [previewBoomboxEnabled, setPreviewBoomboxEnabled] = useState(undefined);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return undefined;
    try {
      const raw = localStorage.getItem(BOOMBOX_ENABLED_KEY);
      setBoomboxEnabledState(raw === '1'); // unchecked by default; only '1' means enabled
    } catch {
      setBoomboxEnabledState(false);
    }

    const syncPreview = () => {
      const cur = getStylePreview();
      setPreviewBoomboxEnabled(cur && cur.boomboxEnabled !== undefined ? Boolean(cur.boomboxEnabled) : undefined);
    };
    syncPreview();
    window.addEventListener(STYLE_PREVIEW_EVENT, syncPreview);
    return () => window.removeEventListener(STYLE_PREVIEW_EVENT, syncPreview);
  }, [mounted]);

  const setBoomboxEnabled = (enabled) => {
    try {
      localStorage.setItem(BOOMBOX_ENABLED_KEY, enabled ? '1' : '0');
      setBoomboxEnabledState(!!enabled);
    } catch {
      setBoomboxEnabledState(false);
    }
  };

  const effectiveBoomboxEnabled = previewBoomboxEnabled !== undefined ? previewBoomboxEnabled : boomboxEnabled;

  const value = useMemo(
    () => ({ boomboxEnabled, setBoomboxEnabled }),
    [boomboxEnabled]
  );

  return (
    <BoomboxPrefsContext.Provider value={value}>
      {children}
      {mounted && effectiveBoomboxEnabled && <BoomboxWidget />}
    </BoomboxPrefsContext.Provider>
  );
}

export function useBoomboxPrefs() {
  return useContext(BoomboxPrefsContext);
}
