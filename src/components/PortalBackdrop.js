'use client';

import { useEffect, useRef, useState } from 'react';
import { FORUM_BACKDROP_FX_KEY, normalizeBackdropFx } from '../lib/backdropFxPrefs';
import {
  BACKDROPS,
  DEFAULT_BUBBLE_LAB_CONFIG,
} from '../lib/bubbleLabConfig';
import { createForumBubbleLabEngine } from '../lib/bubbleLabRenderer';
import { STYLE_PREVIEW_EVENT, getStylePreview } from '../lib/stylePreviewBus';

const FORUM_FX_ENABLED_KEY = 'errl_forum_portal_fx';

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
      'a, button, input, textarea, select, label, .card, .errl-style-popout, header, footer, nav, dialog, [role="dialog"], [role="menu"], [role="tab"], [role="slider"]',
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
      // One-way sync model: Forum keeps its own lighter backdrop/bubble settings
      // unless the user explicitly clicks "Pull from Errl Phone".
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

    syncFromLocalAndCookie();
    return () => {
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
