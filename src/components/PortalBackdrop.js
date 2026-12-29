'use client';

import { useEffect, useRef, useState } from 'react';
import { FORUM_BACKDROP_FX_KEY, normalizeBackdropFx } from '../lib/backdropFxPrefs';
import {
  BACKDROPS,
  DEFAULT_BUBBLE_LAB_CONFIG,
  deserializeCompactBubbleLab,
  normalizeBubbleLabConfig,
} from '../lib/bubbleLabConfig';
import { createForumBubbleLabEngine } from '../lib/bubbleLabRenderer';
import { STYLE_PREVIEW_EVENT, getStylePreview } from '../lib/stylePreviewBus';
import { isSiteStyleIsolated } from './ForumBorderFxHost';

const FX_COOKIE_NAME = 'errl_fx_v1';
const FORUM_FX_ENABLED_KEY = 'errl_forum_portal_fx';
const FX_SESSION_CACHE_KEY = 'errl_portal_fx_cache_v1';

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
    const mode = obj.rbm === 'pop' ? 'pop' : (obj.rbm === 'classic' ? 'classic' : 'ambient');
    const base = {
      hueDeg: Number.isFinite(Number(obj.h)) ? ((Number(obj.h) % 360) + 360) % 360 : 0,
      satPct: Number.isFinite(Number(obj.s)) ? Math.max(0, Math.min(260, Number(obj.s))) : 100,
      brightPct: Number.isFinite(Number(obj.b)) ? Math.max(60, Math.min(160, Number(obj.b))) : 104,
      hueEnabled: Boolean(obj.he),
      vignette: obj.vg !== 0,
      stars: obj.st !== 0,
      rbEnabled: obj.rb !== 0,
      rbMode: mode,
      rbSpeed: Number.isFinite(Number(obj.rbs)) ? Math.max(0.25, Math.min(2.5, Number(obj.rbs))) : 1,
      rbDensity: Number.isFinite(Number(obj.rbd)) ? Math.max(0.3, Math.min(2.0, Number(obj.rbd))) : 1,
      rbAlpha: Number.isFinite(Number(obj.rba)) ? Math.max(0.15, Math.min(1, Number(obj.rba))) : 0.95,
      rbWobble: Number.isFinite(Number(obj.rbw)) ? Math.max(0, Math.min(2.5, Number(obj.rbw))) : 1,
      rbAttract: obj.rbat !== 0,
      rbRipples: obj.rbrip !== 0,
      rbHue: obj.rbh !== null && obj.rbh !== undefined && Number.isFinite(Number(obj.rbh)) ? Number(obj.rbh) : null,
      preset: typeof obj.pr === 'string' ? obj.pr : 'atmospheric',
    };
    base.bubbleLab = deserializeCompactBubbleLab(obj.bl, base);
    return base;
  } catch {
    return null;
  }
}

function extractFxFromPortalSettings(settings) {
  if (!settings || typeof settings !== 'object') return null;
  const bgHue = settings?.hue?.layers?.background || null;
  const rbHue = settings?.hue?.layers?.riseBubbles || null;
  const rb = settings?.rb || {};
  const ui = settings?.ui || {};
  const hueDeg = bgHue && Number.isFinite(Number(bgHue.hue)) ? ((Number(bgHue.hue) % 360) + 360) % 360 : 0;
  const sat = bgHue && Number.isFinite(Number(bgHue.saturation)) ? Number(bgHue.saturation) : 1;
  const intensity = bgHue && Number.isFinite(Number(bgHue.intensity)) ? Number(bgHue.intensity) : 1;
  const brightPct = Math.round(100 + (0.05 + 0.25 * intensity) * 10);
  const mode = rb.interactionMode === 'pop' ? 'pop' : (rb.interactionMode === 'classic' ? 'classic' : 'ambient');
  const base = {
    hueDeg,
    satPct: Math.round(Math.max(0, Math.min(2.6, sat)) * 100),
    brightPct: Math.max(60, Math.min(160, brightPct)),
    hueEnabled: Boolean(bgHue?.enabled),
    vignette: ui.bgVignette !== '0' && ui.bgVignette !== false,
    stars: ui.bgStars !== '0' && ui.bgStars !== false,
    rbEnabled: settings?.flags?.risingBubbles !== false,
    rbMode: mode,
    rbSpeed: Number.isFinite(Number(rb.speed)) ? Math.max(0.25, Math.min(2.5, Number(rb.speed))) : 1,
    rbDensity: Number.isFinite(Number(rb.density)) ? Math.max(0.3, Math.min(2.0, Number(rb.density))) : 1,
    rbAlpha: Number.isFinite(Number(rb.alpha)) ? Math.max(0.15, Math.min(1, Number(rb.alpha))) : 0.95,
    rbWobble: Number.isFinite(Number(rb.wobble)) ? Math.max(0, Math.min(2.5, Number(rb.wobble))) : 1,
    rbAttract: rb.attract !== false,
    rbRipples: rb.ripples !== false,
    rbHue: rbHue?.enabled && Number.isFinite(Number(rbHue.hue)) ? Number(rbHue.hue) : null,
    preset: settings?.scene?.preset || 'atmospheric',
  };
  base.bubbleLab = (settings?.bubbleLab && typeof settings.bubbleLab === 'object')
    ? normalizeBubbleLabConfig(settings.bubbleLab)
    : deserializeCompactBubbleLab(null, base);
  return base;
}

const DEFAULT_FX = {
  hueDeg: 0,
  satPct: 100,
  brightPct: 104,
  hueEnabled: false,
  vignette: true,
  stars: true,
  rbEnabled: true,
  rbMode: 'ambient',
  rbSpeed: 1,
  rbDensity: 1,
  rbAlpha: 0.95,
  rbWobble: 1,
  rbAttract: true,
  rbRipples: true,
  rbHue: null,
  preset: 'atmospheric',
  bubbleLab: { ...DEFAULT_BUBBLE_LAB_CONFIG },
};

function isOverInteractiveUi(target) {
  if (!target || typeof target.closest !== 'function') return false;
  return Boolean(
    target.closest(
      'a, button, input, textarea, select, label, .card, header, footer, nav, dialog, [role="dialog"], [role="menu"], [role="tab"], [role="slider"]',
    ),
  );
}

/**
 * Main Portal-matched cosmic backdrop + full Bubble Lab Canvas 2D engine.
 * Reads in-memory stylePreviewBus overrides first so Themes & UI / Browse Drawer
 * edits preview instantaneously without persisting until Save is clicked.
 */
export default function PortalBackdrop({ isSignedIn = false, userAvatarUrl = null }) {
  const [fx, setFx] = useState(DEFAULT_FX);
  const [enabled, setEnabled] = useState(false);
  const canvasRef = useRef(null);
  const engineRef = useRef(null);
  const bubbleLabRef = useRef(DEFAULT_FX.bubbleLab);

  useEffect(() => {
    bubbleLabRef.current = fx.bubbleLab || DEFAULT_BUBBLE_LAB_CONFIG;
    if (engineRef.current) {
      engineRef.current.setConfig(bubbleLabRef.current);
    }
  }, [fx.bubbleLab]);

  useEffect(() => {
    if (!engineRef.current) return;
    const resolved = userAvatarUrl || document.querySelector('.header-avatar img')?.getAttribute('src') || null;
    if (resolved) engineRef.current.setUserAvatarUrl(resolved);
  }, [userAvatarUrl, isSignedIn]);

  useEffect(() => {
    const syncFromLocalAndCookie = () => {
      const preview = getStylePreview();

      if (preview && preview.portalFxEnabled !== undefined) {
        setEnabled(Boolean(preview.portalFxEnabled));
      } else {
        try {
          const pref = window.localStorage.getItem(FORUM_FX_ENABLED_KEY);
          if (pref === '0') {
            setEnabled(false);
            return true;
          }
          setEnabled(true);
        } catch {
          // ignore
        }
      }

      if (preview && preview.backdropFx) {
        setFx({ ...DEFAULT_FX, ...normalizeBackdropFx(preview.backdropFx) });
        return true;
      }

      try {
        const forumRaw = window.localStorage.getItem(FORUM_BACKDROP_FX_KEY);
        if (forumRaw) {
          const parsed = JSON.parse(forumRaw);
          if (parsed && typeof parsed === 'object') {
            setFx({ ...DEFAULT_FX, ...normalizeBackdropFx(parsed) });
            return true;
          }
        }
      } catch {
        // fall through to cookie
      }
      const fromCookie = isSiteStyleIsolated() ? null : parseCompactFx(readCookie(FX_COOKIE_NAME));
      if (fromCookie) {
        setFx(fromCookie);
        return true;
      }
      setFx(DEFAULT_FX);
      return false;
    };

    const onVisibility = () => {
      if (!document.hidden) syncFromLocalAndCookie();
    };
    window.addEventListener('focus', syncFromLocalAndCookie, { passive: true });
    window.addEventListener('errl:fx-changed', syncFromLocalAndCookie);
    window.addEventListener(STYLE_PREVIEW_EVENT, syncFromLocalAndCookie);
    document.addEventListener('visibilitychange', onVisibility);

    const handledLocally = syncFromLocalAndCookie();
    if (handledLocally || !isSignedIn) {
      return () => {
        window.removeEventListener('focus', syncFromLocalAndCookie);
        window.removeEventListener('errl:fx-changed', syncFromLocalAndCookie);
        window.removeEventListener(STYLE_PREVIEW_EVENT, syncFromLocalAndCookie);
        document.removeEventListener('visibilitychange', onVisibility);
      };
    }

    try {
      const cachedRaw = window.sessionStorage.getItem(FX_SESSION_CACHE_KEY);
      if (cachedRaw) {
        const cached = JSON.parse(cachedRaw);
        if (cached && cached.fx) {
          setFx({ ...DEFAULT_FX, ...normalizeBackdropFx(cached.fx) });
          return () => {
            window.removeEventListener('focus', syncFromLocalAndCookie);
            window.removeEventListener('errl:fx-changed', syncFromLocalAndCookie);
            window.removeEventListener(STYLE_PREVIEW_EVENT, syncFromLocalAndCookie);
            document.removeEventListener('visibilitychange', onVisibility);
          };
        }
      }
    } catch {
      // ignore
    }

    let cancelled = false;
    fetch('/api/account/portal-state', { method: 'GET' })
      .then((res) => (res.ok ? res.json() : null))
      .then((payload) => {
        if (cancelled) return;
        const extracted = payload?.settings ? extractFxFromPortalSettings(payload.settings) : null;
        const nextFx = extracted || DEFAULT_FX;
        try {
          window.sessionStorage.setItem(FX_SESSION_CACHE_KEY, JSON.stringify({ fx: nextFx }));
        } catch {
          // ignore
        }
        if (extracted && !getStylePreview()?.backdropFx) setFx(extracted);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
      window.removeEventListener('focus', syncFromLocalAndCookie);
      window.removeEventListener('errl:fx-changed', syncFromLocalAndCookie);
      window.removeEventListener(STYLE_PREVIEW_EVENT, syncFromLocalAndCookie);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [isSignedIn]);

  useEffect(() => {
    if (!enabled || !fx.rbEnabled) return undefined;
    if (typeof window === 'undefined') return undefined;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;

    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    const avatarUrl = userAvatarUrl || document.querySelector('.header-avatar img')?.getAttribute('src') || null;
    const engine = createForumBubbleLabEngine({
      canvas,
      ignoreTarget: isOverInteractiveUi,
      userAvatarUrl: avatarUrl,
      maxCount: 42,
      maxDpr: 1.25,
    });
    engineRef.current = engine;
    engine.setConfig(bubbleLabRef.current || DEFAULT_BUBBLE_LAB_CONFIG);
    engine.start();

    return () => {
      engine.stop();
      if (engineRef.current === engine) engineRef.current = null;
    };
  }, [enabled, fx.rbEnabled, userAvatarUrl]);

  if (!enabled) return null;

  const filterStyle = fx.hueEnabled
    ? {
        filter: `hue-rotate(${fx.hueDeg}deg) saturate(${fx.satPct}%) brightness(${fx.brightPct}%)`,
      }
    : undefined;

  const bdMeta = BACKDROPS.find((b) => b.id === fx.bubbleLab?.backdrop);
  const baseStyle = bdMeta && bdMeta.id !== 'portal-default'
    ? { background: bdMeta.cssBackground }
    : undefined;
  const showStars = fx.stars && (!bdMeta || bdMeta.id === 'portal-default' || bdMeta.stars);

  return (
    <div
      className={`forum-portal-bg forum-portal-bg--${fx.preset}`}
      aria-hidden="true"
      style={filterStyle}
    >
      <div className="forum-portal-bg__base" style={baseStyle} />
      {showStars ? <div className="forum-portal-bg__stars" /> : null}
      {fx.rbEnabled ? <canvas ref={canvasRef} className="forum-portal-bg__rb-canvas" /> : null}
      {fx.vignette ? <div className="forum-portal-bg__vignette" /> : null}
    </div>
  );
}
