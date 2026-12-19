'use client';

import { useEffect, useRef, useState } from 'react';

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
      rbAlpha: Number.isFinite(Number(obj.rba)) ? Math.max(0.15, Math.min(1, Number(obj.rba))) : 0.78,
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
    rbAlpha: Number.isFinite(Number(rb.alpha)) ? Math.max(0.15, Math.min(1, Number(rb.alpha))) : 0.78,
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
  rbAlpha: 0.78,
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
 * Main Portal-matched cosmic backdrop + lightweight interactive Rising Bubbles canvas
 * honoring the user's Main Portal Phone RB settings (Ambient, Drag & Fling, Pop).
 */
export default function PortalBackdrop({ isSignedIn = false }) {
  const [fx, setFx] = useState(DEFAULT_FX);
  const [enabled, setEnabled] = useState(true);
  const canvasRef = useRef(null);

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

  // Lightweight 2D Canvas Rising Bubbles honoring Portal Phone RB mode (ambient / classic drag-fling / pop)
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
      const r = 9 + Math.random() * 19;
      return {
        x: Math.random() * w,
        y: randomY ? Math.random() * h : h + r + Math.random() * 60,
        r,
        vx: (Math.random() - 0.5) * 0.25,
        vy: -(0.35 + Math.random() * 0.65) * fx.rbSpeed,
        phase: Math.random() * Math.PI * 2,
        wobbleAmp: (0.25 + Math.random() * 0.5) * fx.rbWobble,
        hue: fx.rbHue !== null ? (fx.rbHue + (Math.random() - 0.5) * 35) : (190 + Math.random() * 115),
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
        // Swipe flick nearby bubbles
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
            ripples.push({ x: b.x, y: b.y, r: b.r * 0.6, maxR: b.r * 3.2, alpha: 0.7, hue: b.hue });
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

      ctx.clearRect(0, 0, w, h);

      for (let i = 0; i < bubbles.length; i++) {
        const b = bubbles[i];
        if (b !== grabbed) {
          b.phase += 0.025 * dt;
          // Gentle pointer attraction in ambient mode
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
          // Damp horizontal drift & ease back toward base upward velocity
          b.vx *= 0.985;
          const targetVy = -(0.35 + (b.r / 32) * 0.45) * fx.rbSpeed;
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

        // Draw crisp glass bubble matching Portal Rising Bubbles aesthetic
        const alpha = 0.28 * fx.rbAlpha;
        const grad = ctx.createRadialGradient(
          b.x - b.r * 0.32,
          b.y - b.r * 0.32,
          b.r * 0.1,
          b.x,
          b.y,
          b.r
        );
        grad.addColorStop(0, `hsla(${b.hue}, 95%, 88%, ${alpha * 1.15})`);
        grad.addColorStop(0.55, `hsla(${b.hue}, 85%, 62%, ${alpha * 0.32})`);
        grad.addColorStop(1, `hsla(${(b.hue + 40) % 360}, 90%, 66%, ${alpha * 0.72})`);

        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.fillStyle = grad;
        ctx.fill();
        ctx.lineWidth = 1;
        ctx.strokeStyle = `hsla(${b.hue}, 95%, 76%, ${alpha * 0.9})`;
        ctx.stroke();
      }

      // Draw pop / tap ripples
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
        ctx.strokeStyle = `hsla(${rp.hue}, 95%, 75%, ${rp.alpha})`;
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
