'use client';

import { useEffect, useState } from 'react';

const FX_COOKIE_NAME = 'errl_fx_v1';
const FORUM_FX_ENABLED_KEY = 'errl_forum_portal_fx';

function readCookie(name) {
  if (typeof document === 'undefined') return null;
  const parts = document.cookie ? document.cookie.split('; ') : [];
  for (const part of parts) {
    const idx = part.indexOf('=');
    if (idx > 0 && part.slice(0, idx) === name) {
      try {
        return decodeURIComponent(part.slice(idx + 1));
      } catch {
        return null;
      }
    }
  }
  return null;
}

function parseCompactFx(raw) {
  if (!raw) return null;
  try {
    const obj = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (!obj || typeof obj !== 'object') return null;
    return {
      hueDeg: Number.isFinite(Number(obj.h)) ? ((Number(obj.h) % 360) + 360) % 360 : 0,
      satPct: Number.isFinite(Number(obj.s)) ? Math.max(0, Math.min(260, Number(obj.s))) : 100,
      brightPct: Number.isFinite(Number(obj.b)) ? Math.max(60, Math.min(160, Number(obj.b))) : 108,
      hueEnabled: Boolean(obj.he),
      shimmer: obj.sh !== 0,
      vignette: obj.vg !== 0,
      stars: obj.st !== 0,
      preset: typeof obj.pr === 'string' ? obj.pr : 'atmospheric',
    };
  } catch {
    return null;
  }
}

function extractFxFromPortalSettings(settings) {
  if (!settings || typeof settings !== 'object') return null;
  const bgHue = settings?.hue?.layers?.background || null;
  const ui = settings?.ui || {};
  const hueDeg = bgHue && Number.isFinite(Number(bgHue.hue)) ? ((Number(bgHue.hue) % 360) + 360) % 360 : 0;
  const sat = bgHue && Number.isFinite(Number(bgHue.saturation)) ? Number(bgHue.saturation) : 1;
  const intensity = bgHue && Number.isFinite(Number(bgHue.intensity)) ? Number(bgHue.intensity) : 1;
  const brightPct = Math.round(100 + (0.05 + 0.25 * intensity) * 10);
  return {
    hueDeg,
    satPct: Math.round(Math.max(0, Math.min(2.6, sat)) * 100),
    brightPct: Math.max(60, Math.min(160, brightPct)),
    hueEnabled: Boolean(bgHue?.enabled),
    shimmer: ui.bgShimmer !== '0' && ui.bgShimmer !== false,
    vignette: ui.bgVignette !== '0' && ui.bgVignette !== false,
    stars: ui.bgStars !== '0' && ui.bgStars !== false,
    preset: settings?.scene?.preset || 'atmospheric',
  };
}

const DEFAULT_FX = {
  hueDeg: 0,
  satPct: 100,
  brightPct: 108,
  hueEnabled: false,
  shimmer: true,
  vignette: true,
  stars: true,
  preset: 'atmospheric',
};

/**
 * Lightweight GPU-friendly Portal background layer synced from Errl Phone FX.
 * Reads the shared `.errl.wtf` `errl_fx_v1` cookie first, falling back to cloud
 * `/api/account/portal-state` for signed-in users. Zero WebGL/RAF overhead.
 */
export default function PortalBackdrop({ isSignedIn = false }) {
  const [fx, setFx] = useState(DEFAULT_FX);
  const [enabled, setEnabled] = useState(true);

  useEffect(() => {
    try {
      const pref = window.localStorage.getItem(FORUM_FX_ENABLED_KEY);
      if (pref === '0') {
        setEnabled(false);
        return;
      }
    } catch {
      // ignore
    }

    const fromCookie = parseCompactFx(readCookie(FX_COOKIE_NAME));
    if (fromCookie) {
      setFx(fromCookie);
      return;
    }

    if (!isSignedIn) return;

    let cancelled = false;
    fetch('/api/account/portal-state', { method: 'GET' })
      .then((res) => (res.ok ? res.json() : null))
      .then((payload) => {
        if (cancelled || !payload?.settings) return;
        const extracted = extractFxFromPortalSettings(payload.settings);
        if (extracted) setFx(extracted);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [isSignedIn]);

  if (!enabled) return null;

  const filterStyle = fx.hueEnabled
    ? {
        filter: `hue-rotate(${fx.hueDeg}deg) saturate(${fx.satPct}%) brightness(${fx.brightPct}%)`,
      }
    : undefined;

  return (
    <div
      className={`forum-portal-bg forum-portal-bg--${fx.preset}`}
      aria-hidden="true"
      style={filterStyle}
    >
      <div className="forum-portal-bg__base" />
      {fx.shimmer ? <div className="forum-portal-bg__shimmer" /> : null}
      {fx.stars ? <div className="forum-portal-bg__stars" /> : null}
      {fx.vignette ? <div className="forum-portal-bg__vignette" /> : null}
    </div>
  );
}
