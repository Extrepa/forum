'use client';

import { useEffect, useRef, useState } from 'react';
import { STYLE_PREVIEW_EVENT, getStylePreview } from '../lib/stylePreviewBus';

export const FORUM_BORDER_FX_KEY = 'errl_forum_border_fx';
export const FORUM_HEADER_SNAKE_KEY = 'errl_forum_header_snake';
export const FORUM_BORDER_FX_OPTS_KEY = 'errl_forum_border_fx_opts_v2';
export const BORDER_FX_EVENT = 'errl:border-fx-changed';

const SNAKE_SESSION_MS_KEY = 'errl_header_snake_session_ms_v1';
const VALID_GROWTH_MODES = new Set(['session60m', 'siteTime', 'timeOfDay', 'hyper60s', 'manual']);
const SESSION_FILL_MS = 60 * 60 * 1000; // 60 active minutes to fill full header
const SITE_TIME_FULL_MIN = 180; // 3 cumulative hours on Forum to fill full header
const MAX_TRAIL_CIRCLES_PER_HEAD = 48;
const MAX_TRAIL_CIRCLES_MOBILE = 22;
const HUE_FILLS = Array.from({ length: 360 }, (_, h) => `hsl(${h}, 96%, 60%)`);
const CANVAS_PAD = 16;

const VALID_MODES = new Set(['off', 'diffraction', 'jumper', 'static', 'snake-css']);
const SVG_NS = 'http://www.w3.org/2000/svg';
const noiseTileCache = new Map();
const MAX_NOISE_CACHE = 12;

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
  // Static Noise (lightweight cached canvas grain tile — Safari-safe, zero feTurbulence)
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
  // Header Bubble Snake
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
    return window.localStorage.getItem(FORUM_HEADER_SNAKE_KEY) === '1';
  } catch {
    return false;
  }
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
  const key = `${Number(roughness).toFixed(2)}|${mono ? 1 : 0}|${tintHex || '#34e1ff'}`;
  const cached = noiseTileCache.get(key);
  if (cached) return cached;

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
  const url = canvas.toDataURL('image/png');
  if (noiseTileCache.size >= MAX_NOISE_CACHE) {
    const firstKey = noiseTileCache.keys().next().value;
    if (firstKey !== undefined) noiseTileCache.delete(firstKey);
  }
  noiseTileCache.set(key, url);
  return url;
}

function getRoundedRectMetrics(w, h, r) {
  const effR = Math.max(0, Math.min(r, w / 2, h / 2));
  const straightH = Math.max(0, w - effR * 2);
  const straightV = Math.max(0, h - effR * 2);
  const arc = (Math.PI * effR) / 2;
  const total = straightH * 2 + straightV * 2 + arc * 4;
  return { w, h, r: effR, straightH, straightV, arc, total };
}

/**
 * O(1) rounded-rect perimeter sampler — eliminates SVGPathElement.getPointAtLength() calls.
 */
function sampleRoundedRect(m, dist, out) {
  let d = m.total > 0 ? ((dist % m.total) + m.total) % m.total : 0;
  const { w, h, r, straightH, straightV, arc } = m;

  // Top edge (left -> right)
  if (d <= straightH) {
    out.x = r + d;
    out.y = 0;
    return out;
  }
  d -= straightH;

  // Top-right corner
  if (d <= arc) {
    const angle = -Math.PI / 2 + (arc > 0 ? (d / arc) * (Math.PI / 2) : 0);
    out.x = w - r + Math.cos(angle) * r;
    out.y = r + Math.sin(angle) * r;
    return out;
  }
  d -= arc;

  // Right edge (top -> bottom)
  if (d <= straightV) {
    out.x = w;
    out.y = r + d;
    return out;
  }
  d -= straightV;

  // Bottom-right corner
  if (d <= arc) {
    const angle = arc > 0 ? (d / arc) * (Math.PI / 2) : 0;
    out.x = w - r + Math.cos(angle) * r;
    out.y = h - r + Math.sin(angle) * r;
    return out;
  }
  d -= arc;

  // Bottom edge (right -> left)
  if (d <= straightH) {
    out.x = w - r - d;
    out.y = h;
    return out;
  }
  d -= straightH;

  // Bottom-left corner
  if (d <= arc) {
    const angle = Math.PI / 2 + (arc > 0 ? (d / arc) * (Math.PI / 2) : 0);
    out.x = r + Math.cos(angle) * r;
    out.y = h - r + Math.sin(angle) * r;
    return out;
  }
  d -= arc;

  // Left edge (bottom -> top)
  if (d <= straightV) {
    out.x = 0;
    out.y = h - r - d;
    return out;
  }
  d -= straightV;

  // Top-left corner
  const angle = Math.PI + (arc > 0 ? Math.min(1, d / arc) * (Math.PI / 2) : 0);
  out.x = r + Math.cos(angle) * r;
  out.y = r + Math.sin(angle) * r;
  return out;
}

function getHeaderAvatarSrc() {
  const img =
    document.querySelector('.header-avatar img') ||
    document.querySelector('.mobile-nav-mini__avatar');
  return img && img.getAttribute('src') ? img.getAttribute('src') : null;
}

function createErrlHeadElement() {
  const wrap = document.createElement('div');
  wrap.className = 'errl-header-snake-head errl-header-snake-head--errl';
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '-10 -10 20 20');
  svg.setAttribute('width', '19');
  svg.setAttribute('height', '19');
  svg.setAttribute('aria-hidden', 'true');

  const eyeL = document.createElementNS(SVG_NS, 'ellipse');
  eyeL.setAttribute('cx', '-3.1');
  eyeL.setAttribute('cy', '-1.6');
  eyeL.setAttribute('rx', '1.55');
  eyeL.setAttribute('ry', '2.6');
  eyeL.setAttribute('fill', '#34e1ff');
  svg.appendChild(eyeL);

  const eyeR = document.createElementNS(SVG_NS, 'ellipse');
  eyeR.setAttribute('cx', '3.1');
  eyeR.setAttribute('cy', '-1.6');
  eyeR.setAttribute('rx', '1.55');
  eyeR.setAttribute('ry', '2.6');
  eyeR.setAttribute('fill', '#34e1ff');
  svg.appendChild(eyeR);

  const mouth = document.createElementNS(SVG_NS, 'path');
  mouth.setAttribute('d', 'M -3.6 3.1 Q 0 6.0 3.6 3.1');
  mouth.setAttribute('fill', 'none');
  mouth.setAttribute('stroke', '#ff34f5');
  mouth.setAttribute('stroke-width', '1.6');
  mouth.setAttribute('stroke-linecap', 'round');
  svg.appendChild(mouth);

  wrap.appendChild(svg);
  return wrap;
}

function createAvatarHeadElement(explicitSrc = null) {
  const src = explicitSrc || getHeaderAvatarSrc();
  if (!src) return createErrlHeadElement();

  const wrap = document.createElement('div');
  wrap.className = 'errl-header-snake-head errl-header-snake-head--avatar';
  const img = document.createElement('img');
  img.src = src;
  img.alt = '';
  img.decoding = 'async';
  img.draggable = false;
  wrap.appendChild(img);
  return wrap;
}

export default function ForumBorderFxHost({ isSignedIn = false, avatarUrl = null, timeSpentMinutes = 0 }) {
  const [mode, setMode] = useState('off');
  const [headerSnake, setHeaderSnake] = useState(false);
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
      const preview = getStylePreview();
      const baseMode = readBorderFx();
      const baseSnake = readHeaderSnakeEnabled();
      const baseOpts = readBorderFxOpts();

      setMode(
        preview?.borderFxMode && VALID_MODES.has(preview.borderFxMode)
          ? preview.borderFxMode
          : baseMode
      );
      setHeaderSnake(
        preview?.headerSnakeEnabled !== undefined
          ? Boolean(preview.headerSnakeEnabled)
          : baseSnake
      );
      setOpts(
        preview?.borderFxOpts
          ? { ...DEFAULT_BORDER_FX_OPTS, ...preview.borderFxOpts }
          : baseOpts
      );
    };
    sync();
    window.addEventListener(BORDER_FX_EVENT, sync);
    window.addEventListener(STYLE_PREVIEW_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(BORDER_FX_EVENT, sync);
      window.removeEventListener(STYLE_PREVIEW_EVENT, sync);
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

  // High-efficiency Canvas Bubble Snake + GPU-composited head badge(s) riding on header.site-header
  useEffect(() => {
    if (!headerSnake) return undefined;
    const header = document.querySelector('header.site-header');
    if (!header) return undefined;

    const layer = document.createElement('div');
    layer.className = 'errl-header-snake-layer';
    layer.setAttribute('aria-hidden', 'true');

    const railEl = document.createElement('div');
    railEl.className = 'errl-header-snake-rail';
    layer.appendChild(railEl);

    const canvas = document.createElement('canvas');
    canvas.className = 'errl-header-snake-canvas';
    layer.appendChild(canvas);

    const headsContainer = document.createElement('div');
    headsContainer.className = 'errl-header-snake-heads';
    layer.appendChild(headsContainer);

    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return undefined;

    const isCompactDevice = Boolean(
      typeof window !== 'undefined' &&
        window.matchMedia &&
        window.matchMedia('(max-width: 640px), (pointer: coarse)').matches
    );
    const maxTrailCircles = isCompactDevice ? MAX_TRAIL_CIRCLES_MOBILE : MAX_TRAIL_CIRCLES_PER_HEAD;

    let headMode = snakeOptsRef.current.snakeHead || 'auto';
    let resolvedHeadKey = '';
    let trailCount = headMode === 'both' ? 2 : 1;
    let heads = [];
    let isScrolling = false;
    let headerVisible = true;
    let dialogOpen = Boolean(document.querySelector('dialog[open]'));
    let lastRenderedDist = -999;
    const pt = { x: 0, y: 0 };

    let metrics = { w: 0, h: 0, r: 18, straightH: 0, straightV: 0, arc: 0, total: 0 };
    let canvasW = 0;
    let canvasH = 0;

    // Decoupled active visible session duration (flushed only on hide/pagehide/unmount)
    let sessionBaseMs = 0;
    try {
      const savedMs = Number(window.sessionStorage.getItem(SNAKE_SESSION_MS_KEY) || 0);
      if (Number.isFinite(savedMs) && savedMs > 0) {
        sessionBaseMs = savedMs;
      }
    } catch {
      sessionBaseMs = 0;
    }
    let activeSegmentStartMs = document.hidden ? 0 : Date.now();

    const getSessionActiveMs = (nowMs) =>
      sessionBaseMs + (activeSegmentStartMs > 0 ? Math.max(0, nowMs - activeSegmentStartMs) : 0);

    const commitAndFlushSessionMs = (nowMs = Date.now()) => {
      if (activeSegmentStartMs > 0) {
        sessionBaseMs += Math.max(0, nowMs - activeSegmentStartMs);
      }
      activeSegmentStartMs = document.hidden ? 0 : nowMs;
      try {
        window.sessionStorage.setItem(SNAKE_SESSION_MS_KEY, String(Math.round(sessionBaseMs)));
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

    const buildHeads = (nextHeadMode) => {
      const resolved = resolveEffectiveHeadState(nextHeadMode);
      headMode = resolved.rawMode;
      resolvedHeadKey = resolved.key;
      trailCount = resolved.effectiveMode === 'both' ? 2 : 1;
      headsContainer.innerHTML = '';
      heads = [];
      if (resolved.effectiveMode === 'errl') {
        const el = createErrlHeadElement();
        headsContainer.appendChild(el);
        heads.push({ el, offsetFrac: 0 });
      } else if (resolved.effectiveMode === 'avatar') {
        const el = createAvatarHeadElement(resolved.avatarSrc);
        headsContainer.appendChild(el);
        heads.push({ el, offsetFrac: 0 });
      } else if (resolved.effectiveMode === 'both') {
        const errlEl = createErrlHeadElement();
        const avEl = createAvatarHeadElement(resolved.avatarSrc);
        headsContainer.appendChild(errlEl);
        headsContainer.appendChild(avEl);
        heads.push({ el: errlEl, offsetFrac: 0 });
        heads.push({ el: avEl, offsetFrac: 0.5 });
      }
    };

    const computeFillAndSpeed = (curOpts, hyperStartMs, nowMs) => {
      const modeName = VALID_GROWTH_MODES.has(curOpts.snakeGrowthMode)
        ? curOpts.snakeGrowthMode
        : 'session60m';
      const activeMs = getSessionActiveMs(nowMs);
      let effSpeed = Math.max(0.05, Number(curOpts.snakeSpeed ?? 0.2));
      let fillFrac = 0.045;

      if (modeName === 'session60m') {
        const progress = Math.min(1, activeMs / SESSION_FILL_MS);
        fillFrac = 0.045 + 0.955 * progress;
      } else if (modeName === 'siteTime') {
        const totalMins = (Number(identityRef.current?.timeSpentMinutes) || 0) + (activeMs / 60000);
        const progress = Math.min(1, totalMins / SITE_TIME_FULL_MIN);
        fillFrac = 0.045 + 0.955 * progress;
      } else if (modeName === 'timeOfDay') {
        const nowDate = new Date(nowMs);
        const dayFrac = (nowDate.getHours() * 60 + nowDate.getMinutes()) / 1440;
        fillFrac = 0.045 + 0.955 * dayFrac;
      } else if (modeName === 'hyper60s') {
        const anchor = hyperStartMs || nowMs;
        const progress = ((nowMs - anchor) % 60000) / 60000;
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
      const targetLenPx = fillFrac * metrics.total * maxArcFrac;
      if (targetLenPx <= 0.5) {
        return { spacing: 3.2, count: 0 };
      }
      const spacing = Math.max(3.2, targetLenPx / maxTrailCircles);
      const count = Math.min(maxTrailCircles, Math.max(1, Math.round(targetLenPx / spacing)));
      return { spacing, count };
    };

    const cachedMetrics = {
      fillFrac: 0.045,
      effSpeed: 0.2,
      spacing: 3.2,
      count: 0,
      computedAt: 0,
      dirty: true,
    };

    const getRefreshIntervalMs = (modeName) => {
      if (modeName === 'hyper60s') return 250;
      if (modeName === 'manual') return Infinity;
      return 5000;
    };

    const ensureSnakeMetrics = (curOpts, nowMs) => {
      const modeName = VALID_GROWTH_MODES.has(curOpts.snakeGrowthMode)
        ? curOpts.snakeGrowthMode
        : 'session60m';
      if (modeName === 'hyper60s' && !hyperStart) {
        hyperStart = nowMs;
      }
      const refreshMs = getRefreshIntervalMs(modeName);
      if (cachedMetrics.dirty || (refreshMs !== Infinity && nowMs - cachedMetrics.computedAt >= refreshMs)) {
        const { fillFrac, effSpeed } = computeFillAndSpeed(curOpts, hyperStart, nowMs);
        const { spacing, count } = getSnakeMetrics(fillFrac);
        cachedMetrics.fillFrac = fillFrac;
        cachedMetrics.effSpeed = effSpeed;
        cachedMetrics.spacing = spacing;
        cachedMetrics.count = count;
        cachedMetrics.computedAt = nowMs;
        cachedMetrics.dirty = false;
      }
      return cachedMetrics;
    };

    const syncRailStyle = () => {
      const railW = Math.max(0, Number(snakeOptsRef.current.snakeRailWidth ?? 1));
      if (railW <= 0) {
        railEl.style.display = 'none';
      } else {
        railEl.style.display = 'block';
        railEl.style.borderWidth = `${railW}px`;
        railEl.style.borderRadius = `${metrics.r}px`;
      }
    };

    buildHeads(headMode);
    header.appendChild(layer);

    let totalDist = 0;
    let hyperStart = null;
    let lastGrowthMode = snakeOptsRef.current.snakeGrowthMode || 'session60m';
    let lastAdvanceAt = Date.now();
    let rafId = null;
    let frameTimerId = null;
    let scrollResumeTimerId = null;

    const renderFrame = (advance = false) => {
      const pathLen = metrics.total;
      if (pathLen <= 0) return;

      const curOpts = snakeOptsRef.current;
      const nowMs = Date.now();
      const dtMs = Math.min(250, Math.max(0, nowMs - lastAdvanceAt));
      lastAdvanceAt = nowMs;

      const { effSpeed, spacing, count } = ensureSnakeMetrics(curOpts, nowMs);
      if (advance) {
        totalDist += effSpeed * (dtMs / 16.67) * 1.9;
        // Distance-gated redraw: skip GPU repaint when slow speed moved < 1.6px
        if (Math.abs(totalDist - lastRenderedDist) < 1.6) {
          return;
        }
      }
      lastRenderedDist = totalDist;

      // Clear only the narrow outer perimeter bands instead of the empty interior
      const band = CANVAS_PAD * 2 + 14;
      if (canvasH <= band * 2 || canvasW <= band * 2) {
        ctx.clearRect(0, 0, canvasW, canvasH);
      } else {
        ctx.clearRect(0, 0, canvasW, band);
        ctx.clearRect(0, canvasH - band, canvasW, band);
        ctx.clearRect(0, band, band, canvasH - band * 2);
        ctx.clearRect(canvasW - band, band, band, canvasH - band * 2);
      }

      const headLead = heads.length > 0 ? 4.5 : 0;
      const emitRel = totalDist - headLead;
      const headSlot = Math.floor(emitRel / spacing);

      // Smooth tapering gradient snake: starts near avatar badge size (~9.5px r), tapers seamlessly
      const startR = Math.min(11.5, Math.max(8.2, spacing * 0.62));
      const endR = Math.max(2.0, Math.min(4.6, spacing * 0.54));

      if (count > 0 && emitRel >= 0) {
        for (let headIdx = 0; headIdx < trailCount; headIdx += 1) {
          const startOffset = heads[headIdx] ? heads[headIdx].offsetFrac * pathLen : 0;
          // Draw back-to-front so newer/larger bubbles overlap smoothly toward the head
          for (let slotOffset = count - 1; slotOffset >= 0; slotOffset -= 1) {
            const slot = headSlot - slotOffset;
            if (slot < 0) continue;

            const dotRel = slot * spacing;
            const distBehindEmit = emitRel - dotRel;
            const tailSpan = Math.max(spacing, count * spacing);
            const emergeRaw = Math.min(1, Math.max(0, distBehindEmit / (spacing * 1.1)));
            const emerge = 1 - (1 - emergeRaw) * (1 - emergeRaw);
            const age = Math.min(1, Math.max(0, distBehindEmit / tailSpan));
            const tailFade = Math.min(1, Math.max(0, (tailSpan - distBehindEmit) / Math.max(spacing * 1.5, tailSpan * 0.12)));
            const easedAge = age * (1.15 - 0.15 * age);
            const baseR = startR - easedAge * (startR - endR);
            const r = Math.max(0, baseR * emerge * (0.45 + 0.55 * tailFade));
            const opacity = Math.max(0, (0.95 - age * 0.67) * emerge * tailFade);
            if (r <= 0.15 || opacity <= 0.01) continue;

            sampleRoundedRect(metrics, startOffset + dotRel, pt);
            const hue = (((slot * 4.5) + headIdx * 180) % 360 + 360) % 360;
            ctx.globalAlpha = opacity;
            ctx.fillStyle = HUE_FILLS[Math.floor(hue) % 360];
            ctx.beginPath();
            ctx.arc(CANVAS_PAD + pt.x, CANVAS_PAD + pt.y, r, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      ctx.globalAlpha = 1;
      for (let h = 0; h < heads.length; h += 1) {
        const head = heads[h];
        sampleRoundedRect(metrics, head.offsetFrac * pathLen + totalDist, pt);
        const tx = CANVAS_PAD + pt.x;
        const ty = CANVAS_PAD + pt.y;
        head.el.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0)`;
      }
    };

    const seedPausedPose = () => {
      if (metrics.total > 0 && totalDist === 0) {
        const { fillFrac } = ensureSnakeMetrics(snakeOptsRef.current, Date.now());
        totalDist = Math.max(40, Math.min(metrics.total * 0.5, fillFrac * metrics.total + 12));
      }
    };

    const stopLoop = () => {
      if (frameTimerId !== null) {
        window.clearTimeout(frameTimerId);
        frameTimerId = null;
      }
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    };

    const shouldRun = () =>
      !snakeOptsRef.current.snakePaused &&
      !prefersReducedMotion() &&
      !document.hidden &&
      !isScrolling &&
      headerVisible &&
      !dialogOpen &&
      metrics.total > 0;

    const queueFrame = () => {
      frameTimerId = null;
      if (rafId !== null || !shouldRun()) return;
      rafId = requestAnimationFrame(tick);
    };

    const scheduleNextFrame = () => {
      if (!shouldRun()) return;
      const minFrameMs = isCompactDevice
        ? (cachedMetrics.effSpeed <= 0.5 ? 85 : 55) // ~12fps calm, ~18fps fast on mobile
        : (cachedMetrics.effSpeed <= 0.5 ? 66 : 40); // ~15fps calm, ~25fps fast on desktop
      if (frameTimerId !== null) {
        window.clearTimeout(frameTimerId);
      }
      frameTimerId = window.setTimeout(queueFrame, minFrameMs);
    };

    const tick = () => {
      rafId = null;
      if (!shouldRun()) return;
      renderFrame(true);
      scheduleNextFrame();
    };

    const startLoop = () => {
      if (rafId !== null || frameTimerId !== null || !shouldRun()) return;
      lastAdvanceAt = Date.now();
      rafId = requestAnimationFrame(tick);
    };

    const syncGeom = () => {
      const w = header.clientWidth;
      const h = header.clientHeight;
      if (w < 40 || h < 20) return;
      const radius = parseFloat(window.getComputedStyle(header).borderTopLeftRadius) || 18;
      const dpr = 1;
      canvasW = w + CANVAS_PAD * 2;
      canvasH = h + CANVAS_PAD * 2;
      canvas.width = Math.round(canvasW * dpr);
      canvas.height = Math.round(canvasH * dpr);
      canvas.style.width = `${canvasW}px`;
      canvas.style.height = `${canvasH}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      metrics = getRoundedRectMetrics(w, h, radius);
      cachedMetrics.dirty = true;
      syncRailStyle();

      if (snakeOptsRef.current.snakePaused || prefersReducedMotion()) {
        seedPausedPose();
        renderFrame(false);
      } else if (metrics.total > 0) {
        renderFrame(false);
      }
    };
    syncGeom();

    let ro = null;
    let resizeRaf = 0;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(() => {
        if (resizeRaf) return;
        resizeRaf = requestAnimationFrame(() => {
          resizeRaf = 0;
          syncGeom();
        });
      });
      ro.observe(header);
    }

    let io = null;
    if (typeof IntersectionObserver !== 'undefined') {
      io = new IntersectionObserver((entries) => {
        const entry = entries[entries.length - 1];
        const nextVisible = Boolean(entry && entry.isIntersecting);
        if (nextVisible !== headerVisible) {
          headerVisible = nextVisible;
          if (!headerVisible) {
            stopLoop();
          } else {
            lastAdvanceAt = Date.now();
            startLoop();
          }
        }
      });
      io.observe(header);
    }

    let dialogObserver = null;
    if (typeof MutationObserver !== 'undefined') {
      dialogObserver = new MutationObserver(() => {
        const nextDialogOpen = Boolean(document.querySelector('dialog[open]'));
        if (nextDialogOpen !== dialogOpen) {
          dialogOpen = nextDialogOpen;
          if (dialogOpen) {
            stopLoop();
          } else {
            lastAdvanceAt = Date.now();
            startLoop();
          }
        }
      });
      dialogObserver.observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['open'],
      });
    }

    const onScroll = () => {
      if (!isScrolling) {
        isScrolling = true;
        stopLoop();
      }
      if (scrollResumeTimerId !== null) {
        window.clearTimeout(scrollResumeTimerId);
      }
      scrollResumeTimerId = window.setTimeout(() => {
        scrollResumeTimerId = null;
        isScrolling = false;
        lastAdvanceAt = Date.now();
        startLoop();
      }, 150);
    };

    const onVisibilityOrPageHide = (event) => {
      const nowMs = Date.now();
      if (document.hidden || event?.type === 'pagehide') {
        commitAndFlushSessionMs(nowMs);
        stopLoop();
      } else {
        activeSegmentStartMs = nowMs;
        lastAdvanceAt = nowMs;
        cachedMetrics.dirty = true;
        renderFrame(false);
        startLoop();
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    document.addEventListener('visibilitychange', onVisibilityOrPageHide);
    window.addEventListener('pagehide', onVisibilityOrPageHide);

    const syncRuntime = () => {
      const nextOpts = snakeOptsRef.current;
      const nextHeadMode = nextOpts.snakeHead || 'auto';
      const nextResolved = resolveEffectiveHeadState(nextHeadMode);
      const nextGrowthMode = nextOpts.snakeGrowthMode || 'session60m';

      if (nextGrowthMode !== lastGrowthMode) {
        lastGrowthMode = nextGrowthMode;
        hyperStart = nextGrowthMode === 'hyper60s' ? Date.now() : null;
      }

      if (nextResolved.key !== resolvedHeadKey) {
        buildHeads(nextHeadMode);
      }

      cachedMetrics.dirty = true;
      syncRailStyle();

      if (nextOpts.snakePaused || prefersReducedMotion()) {
        stopLoop();
        seedPausedPose();
        renderFrame(false);
      } else {
        renderFrame(false);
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
      commitAndFlushSessionMs(Date.now());
      syncSnakeRuntimeRef.current = null;
      stopLoop();
      if (scrollResumeTimerId !== null) {
        window.clearTimeout(scrollResumeTimerId);
        scrollResumeTimerId = null;
      }
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('visibilitychange', onVisibilityOrPageHide);
      window.removeEventListener('pagehide', onVisibilityOrPageHide);
      if (resizeRaf) cancelAnimationFrame(resizeRaf);
      if (ro) ro.disconnect();
      if (io) io.disconnect();
      if (dialogObserver) dialogObserver.disconnect();
      if (layer.parentNode) layer.parentNode.removeChild(layer);
    };
  }, [headerSnake]);

  // Subtle CRT grain veil only when user explicitly chooses Static -> Border + CRT
  if (mode === 'static' && opts.staticTarget === 'border-crt') {
    return <div className="errl-forum-static-crt" aria-hidden="true" />;
  }

  return null;
}
