'use client';

import { useEffect, useRef, useState } from 'react';
import { FORUM_BACKDROP_FX_KEY, normalizeBackdropFx } from '../lib/backdropFxPrefs';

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

/**
 * Main Portal-matched cosmic backdrop + Fresnel soap-bubble Rising Bubbles canvas
 * mirroring rise-bubbles-three.js visuals & Phone RB modes (Ambient, Drag & Fling, Pop).
 */
export default function PortalBackdrop({ isSignedIn = false }) {
  const [fx, setFx] = useState(DEFAULT_FX);
  const [enabled, setEnabled] = useState(true);
  const canvasRef = useRef(null);

  useEffect(() => {
    const syncFromLocalAndCookie = () => {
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
    document.addEventListener('visibilitychange', onVisibility);

    const handledLocally = syncFromLocalAndCookie();
    if (handledLocally || !isSignedIn) {
      return () => {
        window.removeEventListener('focus', syncFromLocalAndCookie);
        window.removeEventListener('errl:fx-changed', syncFromLocalAndCookie);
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
        if (extracted) setFx(extracted);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
      window.removeEventListener('focus', syncFromLocalAndCookie);
      window.removeEventListener('errl:fx-changed', syncFromLocalAndCookie);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [isSignedIn]);

  // Lightweight 2D Canvas Fresnel Soap-Bubble Rising Bubbles matching rise-bubbles-three.js
  useEffect(() => {
    if (!enabled || !fx.rbEnabled) return undefined;
    if (typeof window === 'undefined') return undefined;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;

    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return undefined;

    let w = window.innerWidth;
    let h = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 1.5);

    const resize = () => {
      w = window.innerWidth;
      h = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const baseCount = w < 640 ? 10 : 18;
    const count = Math.max(6, Math.min(28, Math.round(baseCount * fx.rbDensity)));

    const makeBubble = (randomY = false) => {
      // Matches rise-bubbles-three.js: minSize 14px..maxSize 36px + 10% jumbo (1.6x)
      let diameter = 14 + Math.random() * 22;
      if (Math.random() < 0.1) diameter *= 1.6;
      const r = diameter / 2;
      return {
        x: Math.random() * w,
        y: randomY ? Math.random() * h : h + r + Math.random() * 60,
        r,
        vx: (Math.random() - 0.5) * 0.22,
        vy: -(0.32 + Math.random() * 0.58) * fx.rbSpeed,
        phase: Math.random() * Math.PI * 2,
        wobbleAmp: (0.22 + Math.random() * 0.45) * fx.rbWobble,
        hueSeed: Math.random() * 360,
      };
    };

    const bubbles = Array.from({ length: count }, () => makeBubble(true));
    const ripples = [];

    let pointer = { x: -9999, y: -9999, down: false, lastX: 0, lastY: 0 };
    let grabbed = null;

    const onPointerMove = (e) => {
      const x = e.clientX;
      const y = e.clientY;
      if (grabbed && fx.rbMode === 'classic') {
        grabbed.vx = (x - pointer.lastX) * 0.55;
        grabbed.vy = (y - pointer.lastY) * 0.55;
        grabbed.x = x;
        grabbed.y = y;
      } else if (pointer.down && fx.rbMode === 'classic') {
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
      const x = e.clientX;
      const y = e.clientY;
      pointer.down = true;
      pointer.lastX = x;
      pointer.lastY = y;
      pointer.x = x;
      pointer.y = y;

      if (fx.rbMode === 'pop') {
        for (let i = bubbles.length - 1; i >= 0; i--) {
          const b = bubbles[i];
          if (Math.hypot(b.x - x, b.y - y) <= b.r + 12) {
            ripples.push({ x: b.x, y: b.y, r: b.r * 0.6, maxR: b.r * 3.2, alpha: 0.7, hue: fx.rbHue ?? b.hueSeed });
            bubbles[i] = makeBubble(false);
            return;
          }
        }
      } else if (fx.rbMode === 'classic') {
        for (let i = bubbles.length - 1; i >= 0; i--) {
          const b = bubbles[i];
          if (Math.hypot(b.x - x, b.y - y) <= b.r + 14) {
            grabbed = b;
            return;
          }
        }
      }

      if (fx.rbRipples) {
        ripples.push({ x, y, r: 8, maxR: 72, alpha: 0.45, hue: fx.rbHue ?? 205 });
      }
    };

    const onPointerUp = () => {
      pointer.down = false;
      grabbed = null;
    };

    window.addEventListener('resize', resize, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('pointerup', onPointerUp, { passive: true });

    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now) => {
      if (document.hidden) {
        lastTime = now;
        rafId = window.requestAnimationFrame(tick);
        return;
      }
      const dt = Math.min(32, now - lastTime) / 16.67;
      lastTime = now;
      const tSec = now * 0.001;

      ctx.clearRect(0, 0, w, h);

      for (let i = 0; i < bubbles.length; i++) {
        const b = bubbles[i];
        if (b !== grabbed) {
          b.phase += 0.024 * dt;
          if (fx.rbMode === 'ambient' && fx.rbAttract && pointer.x > 0) {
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
          const targetVy = -(0.32 + (b.r / 34) * 0.42) * fx.rbSpeed;
          b.vy += (targetVy - b.vy) * 0.015 * dt;

          b.x += (b.vx + Math.sin(b.phase) * b.wobbleAmp * 0.35) * dt;
          b.y += b.vy * dt;

          if (b.y < -b.r - 20) {
            bubbles[i] = makeBubble(false);
            continue;
          }
          if (b.x < -b.r) b.x = w + b.r;
          if (b.x > w + b.r) b.x = -b.r;
        }

        // Exact Fresnel soap-bubble look matching rise-bubbles-three.js shader:
        // Hollow dark-indigo center + Fresnel rainbow iridescent rim + crisp top-right specular glint
        const baseHue = fx.rbHue !== null
          ? (fx.rbHue + Math.sin(tSec * 0.35 + b.phase) * 18)
          : ((b.hueSeed + tSec * 18) % 360);
        const rimHue2 = (baseHue + 85) % 360;
        const a = fx.rbAlpha;

        // 1. Hollow Fresnel body (dark transparent center -> iridescent rainbow rim)
        const bodyGrad = ctx.createRadialGradient(b.x, b.y, b.r * 0.15, b.x, b.y, b.r);
        bodyGrad.addColorStop(0, `rgba(26, 26, 52, ${0.14 * a})`);
        bodyGrad.addColorStop(0.62, `rgba(26, 26, 52, ${0.18 * a})`);
        bodyGrad.addColorStop(0.84, `hsla(${baseHue}, 75%, 64%, ${0.34 * a})`);
        bodyGrad.addColorStop(1, `hsla(${rimHue2}, 82%, 72%, ${0.58 * a})`);

        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.fillStyle = bodyGrad;
        ctx.fill();

        // 2. Thin rainbow rim stroke
        ctx.lineWidth = 1.1;
        ctx.strokeStyle = `hsla(${baseHue}, 82%, 74%, ${0.52 * a})`;
        ctx.stroke();

        // 3. Crisp specular highlight (lightDir = (1, 1, 1) -> upper-right glint)
        const sx = b.x + b.r * 0.36;
        const sy = b.y - b.r * 0.36;
        const sr = Math.max(1.8, b.r * 0.24);
        const specGrad = ctx.createRadialGradient(sx, sy, 0, sx, sy, sr);
        specGrad.addColorStop(0, `rgba(255, 255, 255, ${0.82 * a})`);
        specGrad.addColorStop(0.55, `rgba(255, 255, 255, ${0.28 * a})`);
        specGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fillStyle = specGrad;
        ctx.fill();
      }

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

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }, [enabled, fx]);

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
