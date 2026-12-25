'use client';

import { useEffect, useRef, useState } from 'react';
import { FORUM_BACKDROP_FX_KEY, normalizeBackdropFx } from '../lib/backdropFxPrefs';
import { STYLE_PREVIEW_EVENT, getStylePreview } from '../lib/stylePreviewBus';

const FX_COOKIE_NAME = 'errl_fx_v1';
const FORUM_FX_ENABLED_KEY = 'errl_forum_portal_fx';
const FX_SESSION_CACHE_KEY = 'errl_portal_fx_cache_v1';
const SPRITE_SIZE = 64;
const SPRITE_BUCKETS = 12;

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
    return {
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
  return {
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
};

function isOverInteractiveUi(target) {
  if (!target || typeof target.closest !== 'function') return false;
  return Boolean(target.closest('a, button, input, textarea, select, label, .card, header, footer, [role="dialog"], [role="menu"]'));
}

function renderBubbleSprite(hueDeg) {
  const c = document.createElement('canvas');
  c.width = SPRITE_SIZE;
  c.height = SPRITE_SIZE;
  const sctx = c.getContext('2d');
  if (!sctx) return c;

  const half = SPRITE_SIZE / 2;
  const r = half - 2;
  const baseHue = ((hueDeg % 360) + 360) % 360;
  const rimHue2 = (baseHue + 85) % 360;

  // 1. Hollow Fresnel body (dark transparent center -> iridescent rainbow rim)
  const bodyGrad = sctx.createRadialGradient(half, half, r * 0.15, half, half, r);
  bodyGrad.addColorStop(0, 'rgba(26, 26, 52, 0.14)');
  bodyGrad.addColorStop(0.62, 'rgba(26, 26, 52, 0.18)');
  bodyGrad.addColorStop(0.84, `hsla(${baseHue}, 75%, 64%, 0.34)`);
  bodyGrad.addColorStop(1, `hsla(${rimHue2}, 82%, 72%, 0.58)`);

  sctx.beginPath();
  sctx.arc(half, half, r, 0, Math.PI * 2);
  sctx.fillStyle = bodyGrad;
  sctx.fill();

  // 2. Thin rainbow rim stroke
  sctx.lineWidth = 1.6;
  sctx.strokeStyle = `hsla(${baseHue}, 82%, 74%, 0.52)`;
  sctx.stroke();

  // 3. Crisp specular highlight (upper-right glint)
  const sx = half + r * 0.36;
  const sy = half - r * 0.36;
  const sr = Math.max(2.6, r * 0.24);
  const specGrad = sctx.createRadialGradient(sx, sy, 0, sx, sy, sr);
  specGrad.addColorStop(0, 'rgba(255, 255, 255, 0.82)');
  specGrad.addColorStop(0.55, 'rgba(255, 255, 255, 0.28)');
  specGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  sctx.beginPath();
  sctx.arc(sx, sy, sr, 0, Math.PI * 2);
  sctx.fillStyle = specGrad;
  sctx.fill();

  return c;
}

/**
 * Main Portal-matched cosmic backdrop + sprite-cached Fresnel soap-bubble canvas.
 * Reads in-memory stylePreviewBus overrides first so Studio edits preview live
 * without persisting until the user explicitly clicks Save.
 */
export default function PortalBackdrop({ isSignedIn = false }) {
  const [fx, setFx] = useState(DEFAULT_FX);
  const [enabled, setEnabled] = useState(false);
  const canvasRef = useRef(null);
  const fxRef = useRef(DEFAULT_FX);

  useEffect(() => {
    fxRef.current = fx;
  }, [fx]);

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
      const fromCookie = parseCompactFx(readCookie(FX_COOKIE_NAME));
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

    // Cache portal-state in sessionStorage so we never burn extra Worker requests on navigation
    try {
      const cachedRaw = window.sessionStorage.getItem(FX_SESSION_CACHE_KEY);
      if (cachedRaw) {
        const cached = JSON.parse(cachedRaw);
        if (cached && cached.fx) {
          setFx(cached.fx);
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

  // Sprite-cached 2D Canvas Fresnel Soap-Bubble Rising Bubbles
  // Only re-initializes when enabled or rbEnabled changes — slider tweaks mutate live via fxRef.
  useEffect(() => {
    if (!enabled || !fx.rbEnabled) return undefined;
    if (typeof window === 'undefined') return undefined;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;

    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return undefined;

    // Pre-render 12 hue-bucket bubble sprites once (eliminates per-frame createRadialGradient allocations)
    const sprites = Array.from({ length: SPRITE_BUCKETS }, (_, i) =>
      renderBubbleSprite((i * 360) / SPRITE_BUCKETS)
    );
    let customHueKey = null;
    let customHueSprite = null;

    let w = window.innerWidth;
    let h = window.innerHeight;
    let dpr = 1;

    const resize = () => {
      w = window.innerWidth;
      h = window.innerHeight;
      dpr = 1;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const targetBubbleCount = (density) => {
      const baseCount = w < 640 ? 10 : 18;
      return Math.max(6, Math.min(28, Math.round(baseCount * (Number(density) || 1))));
    };

    const makeBubble = (randomY = false) => {
      const curSpeed = Number(fxRef.current.rbSpeed) || 1;
      const curWobble = Number(fxRef.current.rbWobble) || 1;
      let diameter = 14 + Math.random() * 22;
      if (Math.random() < 0.1) diameter *= 1.6;
      const r = diameter / 2;
      return {
        x: Math.random() * w,
        y: randomY ? Math.random() * h : h + r + Math.random() * 60,
        r,
        vx: (Math.random() - 0.5) * 0.22,
        vy: -(0.32 + Math.random() * 0.58) * curSpeed,
        phase: Math.random() * Math.PI * 2,
        wobbleBase: 0.22 + Math.random() * 0.45,
        wobbleAmp: (0.22 + Math.random() * 0.45) * curWobble,
        hueSeed: Math.random() * 360,
      };
    };

    const bubbles = Array.from({ length: targetBubbleCount(fxRef.current.rbDensity) }, () => makeBubble(true));
    const ripples = [];

    let pointer = { x: -9999, y: -9999, down: false, lastX: 0, lastY: 0 };
    let grabbed = null;

    const onPointerMove = (e) => {
      const curFx = fxRef.current;
      if (!grabbed && !(pointer.down && curFx.rbMode === 'classic') && !(curFx.rbMode === 'ambient' && curFx.rbAttract)) {
        return;
      }
      const x = e.clientX;
      const y = e.clientY;
      if (grabbed && curFx.rbMode === 'classic') {
        grabbed.vx = (x - pointer.lastX) * 0.55;
        grabbed.vy = (y - pointer.lastY) * 0.55;
        grabbed.x = x;
        grabbed.y = y;
      } else if (pointer.down && curFx.rbMode === 'classic') {
        const dx = x - pointer.lastX;
        const dy = y - pointer.lastY;
        for (const b of bubbles) {
          const dist = Math.hypot(b.x - x, b.y - y);
          if (dist < b.r + 54) {
            b.vx += dx * 0.14;
            b.vy += dy * 0.14;
          }
        }
      }
      pointer.lastX = x;
      pointer.lastY = y;
      pointer.x = x;
      pointer.y = y;
    };

    const onPointerDown = (e) => {
      if (isOverInteractiveUi(e.target)) return;
      const curFx = fxRef.current;
      const x = e.clientX;
      const y = e.clientY;
      pointer.down = true;
      pointer.lastX = x;
      pointer.lastY = y;
      pointer.x = x;
      pointer.y = y;

      if (curFx.rbMode === 'pop') {
        for (let i = bubbles.length - 1; i >= 0; i--) {
          const b = bubbles[i];
          if (Math.hypot(b.x - x, b.y - y) <= b.r + 12) {
            ripples.push({ x: b.x, y: b.y, r: b.r * 0.6, maxR: b.r * 3.2, alpha: 0.7, hue: curFx.rbHue ?? b.hueSeed });
            bubbles[i] = makeBubble(false);
            return;
          }
        }
      } else if (curFx.rbMode === 'classic') {
        for (let i = bubbles.length - 1; i >= 0; i--) {
          const b = bubbles[i];
          if (Math.hypot(b.x - x, b.y - y) <= b.r + 14) {
            grabbed = b;
            return;
          }
        }
      }

      if (curFx.rbRipples) {
        ripples.push({ x, y, r: 8, maxR: 72, alpha: 0.45, hue: curFx.rbHue ?? 205 });
      }
    };

    const onPointerUp = () => {
      pointer.down = false;
      grabbed = null;
    };

    let rafId = 0;
    let frameTimerId = 0;
    let scrollResumeTimerId = 0;
    let isScrolling = false;
    let lastTime = performance.now();
    const FRAME_MIN_MS = 42; // ~24fps timer-paced loop for calm rising bubbles

    const stopLoop = () => {
      if (frameTimerId) {
        window.clearTimeout(frameTimerId);
        frameTimerId = 0;
      }
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const queueFrame = () => {
      frameTimerId = 0;
      if (rafId || document.hidden || isScrolling) return;
      rafId = window.requestAnimationFrame(tick);
    };

    const tick = (now) => {
      rafId = 0;
      if (document.hidden || isScrolling) return;

      const curFx = fxRef.current;
      const dt = Math.min(48, Math.max(8, now - lastTime)) / 16.67;
      lastTime = now;
      const tSec = now * 0.001;

      // Smoothly adapt bubble count if density changed
      const desiredCount = targetBubbleCount(curFx.rbDensity);
      if (bubbles.length < desiredCount) {
        bubbles.push(makeBubble(true));
      } else if (bubbles.length > desiredCount) {
        bubbles.pop();
      }

      // Update single custom hue sprite only if rbHue changed
      let fixedSprite = null;
      if (curFx.rbHue !== null) {
        const hueKey = Math.round(curFx.rbHue);
        if (hueKey !== customHueKey || !customHueSprite) {
          customHueKey = hueKey;
          customHueSprite = renderBubbleSprite(hueKey);
        }
        fixedSprite = customHueSprite;
      }

      ctx.clearRect(0, 0, w, h);
      ctx.globalAlpha = Math.max(0.15, Math.min(1, Number(curFx.rbAlpha) || 0.95));

      for (let i = 0; i < bubbles.length; i++) {
        const b = bubbles[i];
        if (b !== grabbed) {
          b.phase += 0.024 * dt;
          if (curFx.rbMode === 'ambient' && curFx.rbAttract && pointer.x > 0) {
            const dx = pointer.x - b.x;
            const dy = pointer.y - b.y;
            const d2 = dx * dx + dy * dy;
            if (d2 > 100 && d2 < 26000) {
              const dist = Math.sqrt(d2);
              b.vx += (dx / dist) * 0.018 * dt;
              b.vy += (dy / dist) * 0.014 * dt;
            }
          }
          b.vx *= 0.985;
          const targetVy = -(0.32 + (b.r / 34) * 0.42) * curFx.rbSpeed;
          b.vy += (targetVy - b.vy) * 0.015 * dt;

          const wobble = (b.wobbleBase || 0.35) * (Number(curFx.rbWobble) || 1);
          b.x += (b.vx + Math.sin(b.phase) * wobble * 0.35) * dt;
          b.y += b.vy * dt;

          if (b.y < -b.r - 20) {
            bubbles[i] = makeBubble(false);
            continue;
          }
          if (b.x < -b.r) b.x = w + b.r;
          if (b.x > w + b.r) b.x = -b.r;
        }

        let sprite = fixedSprite;
        if (!sprite) {
          const hue = ((b.hueSeed + tSec * 18) % 360 + 360) % 360;
          const bucket = Math.floor((hue / 360) * SPRITE_BUCKETS) % SPRITE_BUCKETS;
          sprite = sprites[bucket];
        }
        const d = b.r * 2;
        ctx.drawImage(sprite, b.x - b.r, b.y - b.r, d, d);
      }

      ctx.globalAlpha = 1;

      for (let i = ripples.length - 1; i >= 0; i--) {
        const rp = ripples[i];
        rp.r += 2.2 * dt;
        rp.alpha -= 0.022 * dt;
        if (rp.alpha <= 0 || rp.r >= rp.maxR) {
          ripples.splice(i, 1);
          continue;
        }
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
        ctx.lineWidth = 1.4;
        ctx.strokeStyle = `hsla(${rp.hue}, 85%, 74%, ${rp.alpha})`;
        ctx.stroke();
      }

      if (!document.hidden && !isScrolling) {
        frameTimerId = window.setTimeout(queueFrame, FRAME_MIN_MS);
      }
    };

    const startLoop = () => {
      if (!rafId && !frameTimerId && !document.hidden && !isScrolling) {
        lastTime = performance.now();
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const onScroll = () => {
      if (!isScrolling) {
        isScrolling = true;
        stopLoop();
      }
      if (scrollResumeTimerId) {
        window.clearTimeout(scrollResumeTimerId);
      }
      scrollResumeTimerId = window.setTimeout(() => {
        scrollResumeTimerId = 0;
        isScrolling = false;
        startLoop();
      }, 140);
    };

    const onVisibility = () => {
      if (document.hidden) stopLoop();
      else startLoop();
    };

    window.addEventListener('resize', resize, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('pointerup', onPointerUp, { passive: true });
    document.addEventListener('visibilitychange', onVisibility);

    startLoop();

    return () => {
      stopLoop();
      if (scrollResumeTimerId) {
        window.clearTimeout(scrollResumeTimerId);
        scrollResumeTimerId = 0;
      }
      window.removeEventListener('resize', resize);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [enabled, fx.rbEnabled]);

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
      {fx.stars ? <div className="forum-portal-bg__stars" /> : null}
      {fx.rbEnabled ? <canvas ref={canvasRef} className="forum-portal-bg__rb-canvas" /> : null}
      {fx.vignette ? <div className="forum-portal-bg__vignette" /> : null}
    </div>
  );
}
