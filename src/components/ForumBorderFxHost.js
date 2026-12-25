'use client';

import { useEffect, useRef, useState } from 'react';

export const FORUM_BORDER_FX_KEY = 'errl_forum_border_fx';
export const FORUM_HEADER_SNAKE_KEY = 'errl_forum_header_snake';
export const FORUM_BORDER_FX_OPTS_KEY = 'errl_forum_border_fx_opts_v2';
export const BORDER_FX_EVENT = 'errl:border-fx-changed';

const SNAKE_SESSION_MS_KEY = 'errl_header_snake_session_ms_v1';
const VALID_GROWTH_MODES = new Set(['session60m', 'siteTime', 'timeOfDay', 'hyper60s', 'manual']);
const SESSION_FILL_MS = 60 * 60 * 1000; // 60 active minutes to fill full header
const SITE_TIME_FULL_MIN = 180; // 3 cumulative hours on Forum to fill full header
const MAX_TRAIL_CIRCLES_PER_HEAD = 210;

const VALID_MODES = new Set(['off', 'diffraction', 'jumper', 'static', 'snake-css']);
const SVG_NS = 'http://www.w3.org/2000/svg';

export const DIFFRACTION_PALETTES = [
  { id: 0, name: 'Prism', stops: ['#ff00ff', '#00ffff', '#ffff00', '#ff00ff'] },
  { id: 1, name: 'Solar', stops: ['#ff4500', '#ff8c00', '#ffd700', '#ff4500'] },
  { id: 2, name: 'Ice', stops: ['#00ffff', '#1e90ff', '#ffffff', '#00ffff'] },
  { id: 3, name: 'Matrix', stops: ['#00ff00', '#041204', '#00ff00', '#041204'] },
  { id: 4, name: 'Rainbow', stops: ['#ff00ff', '#ff0044', '#ffff00', '#00ff66', '#00ffff', '#4466ff', '#ff00ff'] },
  { id: 5, name: 'Ocean', stops: ['#10b981', '#3b82f6', '#10b981'] },
  { id: 6, name: 'Forest', stops: ['#166534', '#22c55e', '#14532d', '#166534'] },
  { id: 7, name: 'Rose', stops: ['#db2777', '#f472b6', '#be185d', '#db2777'] },
];

export const JUMPER_PALETTE_COLORS = {
  rainbow: ['#ff0000', '#ff8800', '#00ff00', '#00ffff', '#0000ff', '#ff00ff'],
  cool: ['#0ea5e9', '#8b5cf6', '#ec4899', '#34e1ff'],
  warm: ['#ef4444', '#f59e0b', '#facc15', '#fb7185'],
  cyber: ['#02070a', '#22d3ee', '#02070a', '#e879f9'],
};

export const JUMPER_PALETTES = {
  rainbow: '#ff0000 0deg, #00ff00 60deg, #0000ff 120deg, #00ff00 180deg, #ff0000 240deg, #ff0000 360deg',
  cool: '#0ea5e9 0deg, #8b5cf6 90deg, #ec4899 180deg, #8b5cf6 270deg, #0ea5e9 360deg',
  warm: '#ef4444 0deg, #f59e0b 90deg, #ef4444 180deg, #f59e0b 270deg, #ef4444 360deg',
  cyber: '#02070a 0deg, #22d3ee 45deg, #02070a 90deg, #e879f9 135deg, #02070a 180deg, #22d3ee 225deg, #02070a 270deg, #e879f9 315deg, #02070a 360deg',
};

function buildJumperStops(paletteKey, mirror = false, repeating = false) {
  const baseColors = JUMPER_PALETTE_COLORS[paletteKey] || JUMPER_PALETTE_COLORS.cool;
  const seq = mirror
    ? [...baseColors, ...baseColors.slice(0, -1).reverse()]
    : [...baseColors];
  const spanDeg = repeating ? 120 : 360;
  const closed = [...seq, seq[0]];
  const denom = Math.max(1, closed.length - 1);
  return closed
    .map((color, idx) => `${color} ${((idx / denom) * spanDeg).toFixed(1)}deg`)
    .join(', ');
}

// Minimal, low-intensity defaults
export const DEFAULT_BORDER_FX_OPTS = {
  // Diffraction
  diffPalette: 0,
  diffWidth: 1.5,
  diffSpeed: 1,
  diffMirror: false,
  diffDiffract: false,
  diffReverse: false,
  diffPaused: false,
  // Gradient Jumper
  jumpPalette: 'cool',
  jumpWidth: 1.5,
  jumpSpeed: 1,
  jumpMirror: false,
  jumpDiffract: false,
  jumpReverse: false,
  jumpPaused: false,
  jumpEnabled: false,
  jumpIntervalSec: 6.0,
  // Static Noise (lightweight canvas grain tile — Safari-safe, zero feTurbulence)
  staticTarget: 'border', // 'border' | 'header' | 'border-crt'
  staticFreq: 0.45,
  staticWidth: 2,
  staticBrightness: 1.0,
  staticColor: '#34e1ff',
  staticMono: true,
  staticAnimated: true,
  staticAnimSpeed: 30,
  // CSS Neon Snake
  cssSnakeWidth: 1.5,
  cssSnakeSpeed: 1.2,
  cssSnakeReverse: false,
  cssSnakePaused: false,
  // Header SVG Bubble Snake
  snakeHead: 'auto', // 'auto' | 'errl' | 'avatar' | 'both' | 'bubbles'
  snakeGrowthMode: 'session60m', // 'session60m' | 'siteTime' | 'timeOfDay' | 'hyper60s' | 'manual'
  snakeCount: 15, // 0..100% fill when snakeGrowthMode === 'manual' (0 = solo head)
  snakeSpeed: 0.2,
  snakeRailWidth: 1,
  snakeAutoGrow: false,
  snakeHyperCycle: false,
  snakePaused: false,
};

export function readBorderFxOpts() {
  try {
    const raw = window.localStorage.getItem(FORUM_BORDER_FX_OPTS_KEY);
    if (!raw) return { ...DEFAULT_BORDER_FX_OPTS };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return { ...DEFAULT_BORDER_FX_OPTS };
    const merged = { ...DEFAULT_BORDER_FX_OPTS, ...parsed };
    if (!parsed.snakeGrowthMode) {
      if (parsed.snakeHyperCycle) {
        merged.snakeGrowthMode = 'hyper60s';
      } else if (parsed.snakeAutoGrow) {
        merged.snakeGrowthMode = 'session60m';
      }
    }
    if (!VALID_GROWTH_MODES.has(merged.snakeGrowthMode)) {
      merged.snakeGrowthMode = DEFAULT_BORDER_FX_OPTS.snakeGrowthMode;
    }
    return merged;
  } catch {
    return { ...DEFAULT_BORDER_FX_OPTS };
  }
}

export function saveBorderFxOpts(opts) {
  try {
    window.localStorage.setItem(FORUM_BORDER_FX_OPTS_KEY, JSON.stringify(opts));
    window.dispatchEvent(new Event(BORDER_FX_EVENT));
  } catch {
    // ignore
  }
}

function readBorderFx() {
  try {
    const raw = window.localStorage.getItem(FORUM_BORDER_FX_KEY);
    return raw && VALID_MODES.has(raw) ? raw : 'off';
  } catch {
    return 'off';
  }
}

export function readHeaderSnakeEnabled() {
  try {
    const raw = window.localStorage.getItem(FORUM_HEADER_SNAKE_KEY);
    if (raw === '0') return false;
    return true;
  } catch {
    return true;
  }
}

function readHeaderSnake() {
  return readHeaderSnakeEnabled();
}

function prefersReducedMotion() {
  return Boolean(
    typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function makeNoiseTileDataUrl(roughness = 0.45, mono = true, tintHex = '#34e1ff') {
  if (typeof document === 'undefined') return '';
  const size = 48;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const img = ctx.createImageData(size, size);
  const data = img.data;
  const density = Math.max(0.15, Math.min(0.95, Number(roughness) || 0.45));

  const hex = (tintHex || '#34e1ff').replace('#', '');
  const tr = parseInt(hex.slice(0, 2), 16) || 52;
  const tg = parseInt(hex.slice(2, 4), 16) || 225;
  const tb = parseInt(hex.slice(4, 6), 16) || 255;

  for (let i = 0; i < data.length; i += 4) {
    const r = Math.random();
    if (r > density) {
      data[i] = 8;
      data[i + 1] = 16;
      data[i + 2] = 22;
      data[i + 3] = 80;
    } else if (mono) {
      const v = Math.floor(135 + Math.random() * 120);
      data[i] = v;
      data[i + 1] = v;
      data[i + 2] = v;
      data[i + 3] = 230;
    } else {
      const k = 0.55 + Math.random() * 0.45;
      data[i] = Math.min(255, Math.floor(tr * k + Math.random() * 45));
      data[i + 1] = Math.min(255, Math.floor(tg * k + Math.random() * 45));
      data[i + 2] = Math.min(255, Math.floor(tb * k + Math.random() * 45));
      data[i + 3] = 230;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas.toDataURL('image/png');
}

function buildRoundedRectPath(w, h, inset, r) {
  const pX = inset;
  const pY = inset;
  const pW = Math.max(4, w - inset * 2);
  const pH = Math.max(4, h - inset * 2);
  const effR = Math.max(0, Math.min(r - inset, pW / 2, pH / 2));
  if (effR <= 0.5) {
    return `M ${pX},${pY} H ${pX + pW} V ${pY + pH} H ${pX} Z`;
  }
  return (
    `M ${pX + effR},${pY} ` +
    `H ${pX + pW - effR} ` +
    `A ${effR},${effR} 0 0 1 ${pX + pW},${pY + effR} ` +
    `V ${pY + pH - effR} ` +
    `A ${effR},${effR} 0 0 1 ${pX + pW - effR},${pY + pH} ` +
    `H ${pX + effR} ` +
    `A ${effR},${effR} 0 0 1 ${pX},${pY + pH - effR} ` +
    `V ${pY + effR} ` +
    `A ${effR},${effR} 0 0 1 ${pX + effR},${pY} Z`
  );
}

function getHeaderAvatarSrc() {
  const img =
    document.querySelector('.header-avatar img') ||
    document.querySelector('.mobile-nav-mini__avatar');
  return img && img.getAttribute('src') ? img.getAttribute('src') : null;
}

function createForumErrlHeadBadge(defsEl, radiusPx = 10) {
  const g = document.createElementNS(SVG_NS, 'g');
  const face = document.createElementNS(SVG_NS, 'circle');
  face.setAttribute('r', String(radiusPx));
  face.setAttribute('fill', '#041017');
  face.setAttribute('stroke', '#34e1ff');
  face.setAttribute('stroke-width', '1.7');
  face.setAttribute('filter', 'url(#errl-hdr-snake-glow)');
  g.appendChild(face);

  const s = radiusPx / 10;
  const eyeL = document.createElementNS(SVG_NS, 'ellipse');
  eyeL.setAttribute('cx', String((-3.1 * s).toFixed(1)));
  eyeL.setAttribute('cy', String((-1.6 * s).toFixed(1)));
  eyeL.setAttribute('rx', String((1.55 * s).toFixed(1)));
  eyeL.setAttribute('ry', String((2.6 * s).toFixed(1)));
  eyeL.setAttribute('fill', '#34e1ff');
  g.appendChild(eyeL);

  const eyeR = document.createElementNS(SVG_NS, 'ellipse');
  eyeR.setAttribute('cx', String((3.1 * s).toFixed(1)));
  eyeR.setAttribute('cy', String((-1.6 * s).toFixed(1)));
  eyeR.setAttribute('rx', String((1.55 * s).toFixed(1)));
  eyeR.setAttribute('ry', String((2.6 * s).toFixed(1)));
  eyeR.setAttribute('fill', '#34e1ff');
  g.appendChild(eyeR);

  const mouth = document.createElementNS(SVG_NS, 'path');
  mouth.setAttribute(
    'd',
    `M ${(-3.6 * s).toFixed(1)} ${(3.1 * s).toFixed(1)} Q 0 ${(6.0 * s).toFixed(1)} ${(3.6 * s).toFixed(1)} ${(3.1 * s).toFixed(1)}`
  );
  mouth.setAttribute('fill', 'none');
  mouth.setAttribute('stroke', '#ff34f5');
  mouth.setAttribute('stroke-width', String((1.6 * s).toFixed(2)));
  mouth.setAttribute('stroke-linecap', 'round');
  g.appendChild(mouth);

  return g;
}

function createForumAvatarHeadBadge(defsEl, clipId, radiusPx = 10, explicitSrc = null) {
  const src = explicitSrc || getHeaderAvatarSrc();
  if (!src) return createForumErrlHeadBadge(defsEl, radiusPx);

  const g = document.createElementNS(SVG_NS, 'g');
  if (defsEl && !defsEl.querySelector(`#${clipId}`)) {
    const cp = document.createElementNS(SVG_NS, 'clipPath');
    cp.setAttribute('id', clipId);
    const c = document.createElementNS(SVG_NS, 'circle');
    c.setAttribute('cx', '0');
    c.setAttribute('cy', '0');
    c.setAttribute('r', String(radiusPx - 1.2));
    cp.appendChild(c);
    defsEl.appendChild(cp);
  }

  const ring = document.createElementNS(SVG_NS, 'circle');
  ring.setAttribute('r', String(radiusPx));
  ring.setAttribute('fill', '#041017');
  ring.setAttribute('stroke', '#ff34f5');
  ring.setAttribute('stroke-width', '1.8');
  ring.setAttribute('filter', 'url(#errl-hdr-snake-glow)');
  g.appendChild(ring);

  const img = document.createElementNS(SVG_NS, 'image');
  img.setAttribute('href', src);
  const d = (radiusPx - 1.2) * 2;
  img.setAttribute('x', String(-(radiusPx - 1.2)));
  img.setAttribute('y', String(-(radiusPx - 1.2)));
  img.setAttribute('width', String(d));
  img.setAttribute('height', String(d));
  img.setAttribute('preserveAspectRatio', 'xMidYMid slice');
  img.setAttribute('clip-path', `url(#${clipId})`);
  g.appendChild(img);
  return g;
}

export default function ForumBorderFxHost({ isSignedIn = false, avatarUrl = null, timeSpentMinutes = 0 }) {
  const [mode, setMode] = useState('off');
  const [headerSnake, setHeaderSnake] = useState(true);
  const [opts, setOpts] = useState(DEFAULT_BORDER_FX_OPTS);
  const snakeOptsRef = useRef(DEFAULT_BORDER_FX_OPTS);
  const identityRef = useRef({ isSignedIn, avatarUrl, timeSpentMinutes });
  const syncSnakeRuntimeRef = useRef(null);

  useEffect(() => {
    identityRef.current = { isSignedIn, avatarUrl, timeSpentMinutes };
    if (syncSnakeRuntimeRef.current) {
      syncSnakeRuntimeRef.current();
    }
  }, [isSignedIn, avatarUrl, timeSpentMinutes]);

  useEffect(() => {
    const sync = () => {
      setMode(readBorderFx());
      setHeaderSnake(readHeaderSnake());
      setOpts(readBorderFxOpts());
    };
    sync();
    window.addEventListener(BORDER_FX_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(BORDER_FX_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  useEffect(() => {
    snakeOptsRef.current = opts;
    if (syncSnakeRuntimeRef.current) {
      syncSnakeRuntimeRef.current();
    }
  }, [opts]);

  useEffect(() => {
    const root = document.documentElement;
    const clearVars = (preserveJumperCenter = false) => {
      [
        '--border-fx-width',
        '--border-fx-dur',
        '--border-fx-dir',
        '--border-fx-bg',
        '--border-fx-stops',
        '--border-fx-filter',
        '--border-fx-play-state',
        '--border-fx-noise-url',
        ...(preserveJumperCenter ? [] : ['--border-fx-cx', '--border-fx-cy']),
      ].forEach((v) => root.style.removeProperty(v));
      root.removeAttribute('data-border-fx-target');
      root.removeAttribute('data-border-fx-anim');
      root.removeAttribute('data-border-fx-repeat');
      root.removeAttribute('data-border-fx-paused');
    };

    if (!mode || mode === 'off') {
      root.removeAttribute('data-border-fx');
      clearVars(false);
      return undefined;
    }

    const preserveJumperCenter = mode === 'jumper' && Boolean(opts.jumpEnabled);
    clearVars(preserveJumperCenter);
    root.setAttribute('data-border-fx', mode);

    const isPaused =
      mode === 'diffraction'
        ? Boolean(opts.diffPaused)
        : mode === 'jumper'
          ? Boolean(opts.jumpPaused)
          : mode === 'static'
            ? !opts.staticAnimated
            : mode === 'snake-css'
              ? Boolean(opts.cssSnakePaused)
              : false;

    root.style.setProperty('--border-fx-play-state', isPaused ? 'paused' : 'running');
    if (isPaused) {
      root.setAttribute('data-border-fx-paused', '1');
    }

    if (mode === 'diffraction') {
      const pal = DIFFRACTION_PALETTES[opts.diffPalette] || DIFFRACTION_PALETTES[0];
      const stops = opts.diffMirror
        ? [...pal.stops, ...[...pal.stops].reverse().slice(1)]
        : pal.stops;
      const dur = Math.max(1.5, 18 / Math.max(0.4, Number(opts.diffSpeed || 1)));
      root.style.setProperty('--border-fx-width', `${opts.diffWidth || 1.5}px`);
      root.style.setProperty('--border-fx-dur', `${dur.toFixed(2)}s`);
      root.style.setProperty('--border-fx-dir', opts.diffReverse ? 'reverse' : 'normal');
      root.style.setProperty('--border-fx-stops', stops.join(', '));
      root.style.setProperty('--border-fx-filter', opts.diffDiffract ? 'contrast(1.3) saturate(1.4)' : 'none');
      return undefined;
    }

    if (mode === 'jumper') {
      const stops = buildJumperStops(opts.jumpPalette, Boolean(opts.jumpMirror), Boolean(opts.jumpDiffract));
      const dur = Math.max(1.5, 18 / Math.max(0.4, Number(opts.jumpSpeed || 1)));
      if (opts.jumpDiffract) {
        root.setAttribute('data-border-fx-repeat', '1');
      }
      root.style.setProperty('--border-fx-width', `${opts.jumpWidth || 1.5}px`);
      root.style.setProperty('--border-fx-dur', `${dur.toFixed(2)}s`);
      root.style.setProperty('--border-fx-dir', opts.jumpReverse ? 'reverse' : 'normal');
      root.style.setProperty('--border-fx-stops', stops);
      root.style.setProperty('--border-fx-filter', 'none');

      if (!opts.jumpEnabled) {
        root.style.setProperty('--border-fx-cx', '50%');
        root.style.setProperty('--border-fx-cy', '50%');
        return undefined;
      }

      if (!root.style.getPropertyValue('--border-fx-cx')) {
        root.style.setProperty('--border-fx-cx', '50%');
      }
      if (!root.style.getPropertyValue('--border-fx-cy')) {
        root.style.setProperty('--border-fx-cy', '50%');
      }

      if (!isPaused && !prefersReducedMotion()) {
        const ms = Math.max(800, Math.round(Number(opts.jumpIntervalSec || 6) * 1000));
        const id = window.setInterval(() => {
          if (document.hidden) return;
          root.style.setProperty('--border-fx-cx', `${(22 + Math.random() * 56).toFixed(1)}%`);
          root.style.setProperty('--border-fx-cy', `${(22 + Math.random() * 56).toFixed(1)}%`);
        }, ms);
        return () => window.clearInterval(id);
      }
      return undefined;
    }

    if (mode === 'static') {
      const dataUrl = makeNoiseTileDataUrl(opts.staticFreq, opts.staticMono, opts.staticColor);
      const animSpeed = Number(opts.staticAnimSpeed ?? 30);
      const dur = Math.max(0.35, 2.2 - (animSpeed / 100) * 1.8);
      root.setAttribute('data-border-fx-target', opts.staticTarget || 'border');
      root.setAttribute('data-border-fx-anim', opts.staticAnimated ? '1' : '0');
      root.style.setProperty('--border-fx-width', `${opts.staticWidth || 2}px`);
      root.style.setProperty('--border-fx-dur', `${dur.toFixed(2)}s`);
      root.style.setProperty('--border-fx-filter', `brightness(${opts.staticBrightness || 1.0})`);
      if (dataUrl) {
        root.style.setProperty('--border-fx-noise-url', `url("${dataUrl}")`);
      }
      return undefined;
    }

    if (mode === 'snake-css') {
      const dur = Math.max(1.2, 12 / Math.max(0.4, Number(opts.cssSnakeSpeed || 1.2)));
      root.style.setProperty('--border-fx-width', `${opts.cssSnakeWidth || 1.5}px`);
      root.style.setProperty('--border-fx-dur', `${dur.toFixed(2)}s`);
      root.style.setProperty('--border-fx-dir', opts.cssSnakeReverse ? 'reverse' : 'normal');
      root.style.setProperty('--border-fx-filter', 'none');
      return undefined;
    }

    return undefined;
  }, [mode, opts]);

  // Optional true SVG Bubble Snake riding RIGHT ON header.site-header's outer border
  useEffect(() => {
    if (!headerSnake) return undefined;
    const header = document.querySelector('header.site-header');
    if (!header) return undefined;

    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.classList.add('errl-header-snake-svg');
    svg.setAttribute('aria-hidden', 'true');
    const defs = document.createElementNS(SVG_NS, 'defs');
    defs.innerHTML = `<filter id="errl-hdr-snake-glow"><feGaussianBlur stdDeviation="1.8" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`;
    svg.appendChild(defs);

    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke', '#8b5cf6');
    const initialRailWidth = Number(snakeOptsRef.current.snakeRailWidth ?? 1);
    path.setAttribute('stroke-width', String(Math.max(0, initialRailWidth)));
    path.setAttribute('opacity', initialRailWidth <= 0 ? '0' : '0.45');
    path.setAttribute('filter', 'url(#errl-hdr-snake-glow)');
    svg.appendChild(path);

    const group = document.createElementNS(SVG_NS, 'g');
    svg.appendChild(group);

    const headsGroup = document.createElementNS(SVG_NS, 'g');
    svg.appendChild(headsGroup);

    let headMode = snakeOptsRef.current.snakeHead || 'auto';
    let resolvedHeadKey = '';
    let trailCount = headMode === 'both' ? 2 : 1;
    let currentPerHead = 0;
    let circles = [];
    let heads = [];

    // Restore visible active session duration across Forum route changes
    let sessionActiveMs = 0;
    try {
      const savedMs = Number(window.sessionStorage.getItem(SNAKE_SESSION_MS_KEY) || 0);
      if (Number.isFinite(savedMs) && savedMs > 0) {
        sessionActiveMs = savedMs;
      }
    } catch {
      sessionActiveMs = 0;
    }

    const flushSessionMs = () => {
      try {
        window.sessionStorage.setItem(SNAKE_SESSION_MS_KEY, String(Math.round(sessionActiveMs)));
      } catch {
        // ignore storage errors
      }
    };

    const resolveEffectiveHeadState = (rawMode) => {
      const m = rawMode || 'auto';
      const idState = identityRef.current || { isSignedIn: false, avatarUrl: null, timeSpentMinutes: 0 };
      const resolvedAvatarSrc = idState.avatarUrl || getHeaderAvatarSrc() || null;
      let effectiveMode = m;
      if (m === 'auto') {
        effectiveMode = idState.isSignedIn && resolvedAvatarSrc ? 'avatar' : 'errl';
      }
      return {
        rawMode: m,
        effectiveMode,
        avatarSrc: resolvedAvatarSrc,
        key: `${m}|${effectiveMode}|${idState.isSignedIn ? 1 : 0}|${resolvedAvatarSrc || ''}`,
      };
    };

    const buildCircles = (perHead) => {
      group.innerHTML = '';
      circles = [];
      currentPerHead = perHead;
      if (perHead <= 0) return;
      for (let headIdx = 0; headIdx < trailCount; headIdx += 1) {
        for (let slotOffset = perHead - 1; slotOffset >= 0; slotOffset -= 1) {
          const c = document.createElementNS(SVG_NS, 'circle');
          c.setAttribute('r', '0');
          c.setAttribute('opacity', '0');
          group.appendChild(c);
          circles.push({ el: c, headIdx, slotOffset, trailLen: perHead, lastSlot: null, lastGeom: -1, lastSpacing: -1 });
        }
      }
    };

    const buildHeads = (nextHeadMode) => {
      const resolved = resolveEffectiveHeadState(nextHeadMode);
      headMode = resolved.rawMode;
      resolvedHeadKey = resolved.key;
      trailCount = resolved.effectiveMode === 'both' ? 2 : 1;
      headsGroup.innerHTML = '';
      heads = [];
      defs.querySelectorAll('clipPath').forEach((node) => node.remove());
      if (resolved.effectiveMode === 'errl') {
        const el = createForumErrlHeadBadge(defs, 9.5);
        headsGroup.appendChild(el);
        heads.push({ el, offsetFrac: 0 });
      } else if (resolved.effectiveMode === 'avatar') {
        const el = createForumAvatarHeadBadge(defs, 'errl-hdr-av-clip', 9.5, resolved.avatarSrc);
        headsGroup.appendChild(el);
        heads.push({ el, offsetFrac: 0 });
      } else if (resolved.effectiveMode === 'both') {
        const errlEl = createForumErrlHeadBadge(defs, 9.5);
        const avEl = createForumAvatarHeadBadge(defs, 'errl-hdr-av-clip-both', 9.5, resolved.avatarSrc);
        headsGroup.appendChild(errlEl);
        headsGroup.appendChild(avEl);
        heads.push({ el: errlEl, offsetFrac: 0 });
        heads.push({ el: avEl, offsetFrac: 0.5 });
      }
    };

    const computeFillAndSpeed = (curOpts, hyperStartMs) => {
      const modeName = VALID_GROWTH_MODES.has(curOpts.snakeGrowthMode)
        ? curOpts.snakeGrowthMode
        : 'session60m';
      let effSpeed = Math.max(0.05, Number(curOpts.snakeSpeed ?? 0.2));
      let fillFrac = 0.045;

      if (modeName === 'session60m') {
        const progress = Math.min(1, sessionActiveMs / SESSION_FILL_MS);
        fillFrac = 0.045 + 0.955 * progress;
      } else if (modeName === 'siteTime') {
        const totalMins = (Number(identityRef.current?.timeSpentMinutes) || 0) + (sessionActiveMs / 60000);
        const progress = Math.min(1, totalMins / SITE_TIME_FULL_MIN);
        fillFrac = 0.045 + 0.955 * progress;
      } else if (modeName === 'timeOfDay') {
        const nowDate = new Date();
        const dayFrac = (nowDate.getHours() * 60 + nowDate.getMinutes()) / 1440;
        fillFrac = 0.045 + 0.955 * dayFrac;
      } else if (modeName === 'hyper60s') {
        const anchor = hyperStartMs || Date.now();
        const progress = ((Date.now() - anchor) % 60000) / 60000;
        if (progress <= 0.5) {
          fillFrac = 0.04 + 0.96 * (progress * 2);
          effSpeed = 0.3;
        } else {
          fillFrac = 1;
          effSpeed = 0.3 + (progress - 0.5) * 2 * 4.7;
        }
      } else {
        const rawPct = Math.max(0, Math.min(100, Number(curOpts.snakeCount ?? 15)));
        fillFrac = rawPct <= 0 ? 0 : Math.max(0.015, rawPct / 100);
      }

      return { fillFrac, effSpeed };
    };

    const getSnakeMetrics = (fillFrac) => {
      const maxArcFrac = trailCount === 2 ? 0.45 : 0.94;
      const targetLenPx = fillFrac * pathLen * maxArcFrac;
      if (targetLenPx <= 0.5) {
        return { spacing: 3.2, desiredPerHead: 0 };
      }
      const spacing = Math.max(3.0, targetLenPx / MAX_TRAIL_CIRCLES_PER_HEAD);
      const desiredPerHead = Math.min(MAX_TRAIL_CIRCLES_PER_HEAD, Math.max(1, Math.round(targetLenPx / spacing)));
      return { spacing, desiredPerHead };
    };

    buildHeads(headMode);
    header.appendChild(svg);

    let pathLen = 0;
    let geomVersion = 0;
    let totalDist = 0;
    let hyperStart = null;
    let lastGrowthMode = snakeOptsRef.current.snakeGrowthMode || 'session60m';
    let lastFrameAt = Date.now();
    let lastFlushAt = Date.now();
    let rafId = null;

    const renderFrame = (advance = false) => {
      if (pathLen <= 0) return;
      const curOpts = snakeOptsRef.current;
      const nowMs = Date.now();
      const dtMs = Math.min(1000, Math.max(0, nowMs - lastFrameAt));
      lastFrameAt = nowMs;

      if (advance && !document.hidden) {
        sessionActiveMs += dtMs;
        if (nowMs - lastFlushAt >= 5000) {
          lastFlushAt = nowMs;
          flushSessionMs();
        }
      }

      if (curOpts.snakeGrowthMode === 'hyper60s' && !hyperStart) {
        hyperStart = nowMs;
      }

      const { fillFrac, effSpeed } = computeFillAndSpeed(curOpts, hyperStart);
      if (advance) {
        totalDist += effSpeed * (dtMs / 16.67) * 1.9;
      }

      const { spacing, desiredPerHead } = getSnakeMetrics(fillFrac);
      if (desiredPerHead !== currentPerHead) {
        buildCircles(desiredPerHead);
      }

      const headLead = heads.length > 0 ? 4.5 : 0;
      const emitRel = totalDist - headLead;
      const headSlot = Math.floor(emitRel / spacing);

      // Start close to the head badge (~9.5px radius) and taper smoothly down.
      // Keep minimum >= spacing * 0.54 so overlapping circles form a continuous gradient snake.
      const startR = Math.max(8.2, spacing * 0.62);
      const endR = Math.max(2.0, Math.min(4.6, spacing * 0.54));

      for (let k = 0; k < circles.length; k += 1) {
        const item = circles[k];
        const slot = headSlot - item.slotOffset;
        if (slot < 0 || emitRel < 0) {
          item.el.setAttribute('r', '0');
          item.el.setAttribute('opacity', '0');
          item.lastSlot = null;
          continue;
        }

        const dotRel = slot * spacing;
        const distBehindEmit = emitRel - dotRel;
        const tailSpan = Math.max(spacing, item.trailLen * spacing);
        const emergeRaw = Math.min(1, Math.max(0, distBehindEmit / (spacing * 1.1)));
        const emerge = 1 - (1 - emergeRaw) * (1 - emergeRaw);
        const age = Math.min(1, Math.max(0, distBehindEmit / tailSpan));
        const tailFade = Math.min(1, Math.max(0, (tailSpan - distBehindEmit) / Math.max(spacing * 1.5, tailSpan * 0.12)));
        const baseR = startR - Math.pow(age, 0.85) * (startR - endR);
        const r = Math.max(0, baseR * emerge * (0.45 + 0.55 * tailFade));
        const opacity = Math.max(0, (0.95 - age * 0.67) * emerge * tailFade);

        item.el.setAttribute('r', r.toFixed(2));
        item.el.setAttribute('opacity', opacity.toFixed(3));

        if (item.lastSlot !== slot || item.lastGeom !== geomVersion || Math.abs(item.lastSpacing - spacing) > 0.01) {
          const startOffset = heads[item.headIdx] ? heads[item.headIdx].offsetFrac * pathLen : 0;
          let d = (startOffset + dotRel) % pathLen;
          if (d < 0) d += pathLen;
          const pt = path.getPointAtLength(d);
          item.el.setAttribute('cx', pt.x.toFixed(1));
          item.el.setAttribute('cy', pt.y.toFixed(1));
          const hue = (((slot * 4.5) + item.headIdx * 180) % 360 + 360) % 360;
          item.el.setAttribute('fill', `hsl(${hue}, 96%, 60%)`);
          item.lastSlot = slot;
          item.lastGeom = geomVersion;
          item.lastSpacing = spacing;
        }
      }

      for (let h = 0; h < heads.length; h += 1) {
        const head = heads[h];
        const d = ((head.offsetFrac * pathLen + totalDist) % pathLen + pathLen) % pathLen;
        const pt = path.getPointAtLength(d);
        head.el.setAttribute('transform', `translate(${pt.x.toFixed(1)}, ${pt.y.toFixed(1)})`);
      }
    };

    const seedPausedPose = () => {
      if (pathLen > 0 && totalDist === 0) {
        const { fillFrac } = computeFillAndSpeed(snakeOptsRef.current, hyperStart);
        totalDist = Math.max(40, Math.min(pathLen * 0.5, fillFrac * pathLen + 12));
      }
    };

    const stopLoop = () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    };

    const tick = () => {
      rafId = null;
      if (snakeOptsRef.current.snakePaused || prefersReducedMotion()) return;
      if (!document.hidden && pathLen > 0) {
        renderFrame(true);
      } else {
        lastFrameAt = Date.now();
      }
      rafId = requestAnimationFrame(tick);
    };

    const startLoop = () => {
      if (rafId !== null || snakeOptsRef.current.snakePaused || prefersReducedMotion()) return;
      lastFrameAt = Date.now();
      rafId = requestAnimationFrame(tick);
    };

    const syncGeom = () => {
      const w = header.clientWidth;
      const h = header.clientHeight;
      if (w < 40 || h < 20) return;
      const pad = 16;
      svg.setAttribute('viewBox', `${-pad} ${-pad} ${w + pad * 2} ${h + pad * 2}`);
      const radius = parseFloat(window.getComputedStyle(header).borderTopLeftRadius) || 18;
      // Trace RIGHT ON the exact outer border (0px inset) — 16px viewBox pad lets head & bubbles extend outside cleanly
      path.setAttribute('d', buildRoundedRectPath(w, h, 0, radius));
      try {
        pathLen = path.getTotalLength();
      } catch {
        pathLen = 0;
      }
      geomVersion += 1;
      if (snakeOptsRef.current.snakePaused || prefersReducedMotion()) {
        seedPausedPose();
        renderFrame(false);
      } else if (pathLen > 0) {
        renderFrame(false);
      }
    };
    syncGeom();

    let ro = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(syncGeom);
      ro.observe(header);
    }

    const onVisibilityOrPageHide = () => {
      flushSessionMs();
      lastFrameAt = Date.now();
    };
    document.addEventListener('visibilitychange', onVisibilityOrPageHide);
    window.addEventListener('pagehide', onVisibilityOrPageHide);

    const syncRuntime = () => {
      const nextOpts = snakeOptsRef.current;
      const railW = Number(nextOpts.snakeRailWidth ?? 1);
      path.setAttribute('stroke-width', String(Math.max(0, railW)));
      path.setAttribute('opacity', railW <= 0 ? '0' : '0.45');

      const nextHeadMode = nextOpts.snakeHead || 'auto';
      const nextResolved = resolveEffectiveHeadState(nextHeadMode);
      const nextGrowthMode = nextOpts.snakeGrowthMode || 'session60m';
      let needsRender = false;

      if (nextGrowthMode !== lastGrowthMode) {
        lastGrowthMode = nextGrowthMode;
        hyperStart = nextGrowthMode === 'hyper60s' ? Date.now() : null;
        needsRender = true;
      }

      if (nextResolved.key !== resolvedHeadKey) {
        buildHeads(nextHeadMode);
        buildCircles(0);
        needsRender = true;
      }

      if (nextOpts.snakePaused || prefersReducedMotion()) {
        stopLoop();
        seedPausedPose();
        renderFrame(false);
      } else {
        if (needsRender) {
          renderFrame(false);
        }
        startLoop();
      }
    };

    syncSnakeRuntimeRef.current = syncRuntime;

    if (snakeOptsRef.current.snakePaused || prefersReducedMotion()) {
      seedPausedPose();
      renderFrame(false);
    } else {
      startLoop();
    }

    return () => {
      flushSessionMs();
      syncSnakeRuntimeRef.current = null;
      stopLoop();
      document.removeEventListener('visibilitychange', onVisibilityOrPageHide);
      window.removeEventListener('pagehide', onVisibilityOrPageHide);
      if (ro) ro.disconnect();
      if (svg.parentNode) svg.parentNode.removeChild(svg);
    };
  }, [headerSnake]);

  // Subtle CRT grain veil only when user explicitly chooses Static -> Border + CRT
  if (mode === 'static' && opts.staticTarget === 'border-crt') {
    return <div className="errl-forum-static-crt" aria-hidden="true" />;
  }

  return null;
}
