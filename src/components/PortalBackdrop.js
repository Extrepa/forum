'use client';

import { useEffect, useState } from 'react';

const FX_COOKIE_NAME = 'errl_fx_v1';
const FORUM_FX_ENABLED_KEY = 'errl_forum_portal_fx';

// 12 staggered, compositor-only rising bubbles (pure CSS transform + opacity, zero JS/WebGL cost)
const BUBBLES = [
  { left: '6%',  size: 18, dur: '19s', delay: '-4s',  tint: 'cyan' },
  { left: '14%', size: 30, dur: '25s', delay: '-14s', tint: 'pink' },
  { left: '23%', size: 14, dur: '16s', delay: '-9s',  tint: 'lime' },
  { left: '34%', size: 24, dur: '22s', delay: '-2s',  tint: 'cyan' },
  { left: '43%', size: 38, dur: '28s', delay: '-18s', tint: 'purple' },
  { left: '52%', size: 16, dur: '17s', delay: '-6s',  tint: 'pink' },
  { left: '61%', size: 28, dur: '24s', delay: '-12s', tint: 'cyan' },
  { left: '70%', size: 14, dur: '18s', delay: '-15s', tint: 'lime' },
  { left: '79%', size: 34, dur: '26s', delay: '-8s',  tint: 'purple' },
  { left: '86%', size: 20, dur: '20s', delay: '-3s',  tint: 'pink' },
  { left: '92%', size: 26, dur: '23s', delay: '-17s', tint: 'cyan' },
  { left: '29%', size: 22, dur: '21s', delay: '-11s', tint: 'purple' },
];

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
      bubbles: obj.rb !== 0,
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
    bubbles: settings?.flags?.risingBubbles !== false,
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
  bubbles: true,
  preset: 'atmospheric',
};

/**
 * Lightweight GPU-friendly Portal background layer synced from Errl Phone FX.
 * Includes pure-CSS compositor-only Rising Bubbles (zero JS/WebGL overhead).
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
      {fx.bubbles ? (
        <div className="forum-portal-bg__bubbles">
          {BUBBLES.map((b, idx) => (
            <span
              key={idx}
              className={`forum-bubble forum-bubble--${b.tint}`}
              style={{
                left: b.left,
                width: `${b.size}px`,
                height: `${b.size}px`,
                '--bubble-dur': b.dur,
                '--bubble-delay': b.delay,
              }}
            />
          ))}
        </div>
      ) : null}
      {fx.vignette ? <div className="forum-portal-bg__vignette" /> : null}
    </div>
  );
}
