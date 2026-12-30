'use client';

import { useEffect, useRef, useState } from 'react';
import { STYLE_PREVIEW_EVENT, getStylePreview } from '../lib/stylePreviewBus';
import { createAudioWaveController, getWaveY } from '../lib/audioWaveBorder';

export const FORUM_BORDER_FX_KEY = 'errl_forum_border_fx';
export const FORUM_HEADER_SNAKE_KEY = 'errl_forum_header_snake';
export const FORUM_BORDER_FX_OPTS_KEY = 'errl_forum_border_fx_opts_v2';
export const BORDER_FX_COOKIE = 'errl_bfx_v1';
export const BORDER_FX_EVENT = 'errl:border-fx-changed';
export const BORDER_FX_MIC_TOGGLE_EVENT = 'errl:border-fx-mic-toggle';
export const BORDER_FX_MIC_STATUS_EVENT = 'errl:border-fx-mic-status';

export const DEFAULT_BORDER_FX_TARGETS = {
  header: true,
  cards: false,
  drawer: false,
  divider: false,
  background: false,
  boombox: false,
};

export const SITE_STYLE_ISOLATED_KEY = 'errl_site_style_isolated_v1';
export const SITE_STYLE_ISOLATED_EVENT = 'errl:site-style-isolated-changed';

export function isSiteStyleIsolated() {
  return false;
}

export function setSiteStyleIsolated() {
  // Deprecated: Basic theme syncs; Forum pulls Phone bubbles explicitly on demand.
}

export const DEFAULT_SNAKE_TARGETS = {
  header: false,
  cards: false,
  drawer: true,
  background: false,
  boombox: false,
};

const VALID_GROWTH_MODES = new Set(['manual', 'perSecond', 'perMinute', 'timeOfDay', 'hyper60s']);

function getHeaderShapeMode() {
  return typeof window !== 'undefined' && window.innerWidth > 640 ? 'closed' : 'bottom';
}
export const VALID_SNAKE_POSITIONS = new Set(['rail', 'inside', 'outside']);
const SNAKE_POS_COOKIE_MAP = { rail: 'r', inside: 'i', outside: 'o' };
const SNAKE_POS_FROM_COOKIE = { r: 'rail', i: 'inside', o: 'outside' };
const MAX_TRAIL_CIRCLES_PER_HEAD = 30;
const MAX_TRAIL_CIRCLES_MOBILE = 18;
const HUE_FILLS = Array.from({ length: 360 }, (_, h) => `hsl(${h}, 96%, 60%)`);
const CANVAS_PAD = 16;

const VALID_MODES = new Set(['off', 'diffraction', 'jumper', 'static', 'snake-css', 'audio']);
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

export const VALID_STATIC_STYLES = new Set(['mono', 'rainbow', 'neon', 'heat', 'cyan', 'magenta', 'color']);
const STATIC_PALETTES = {
  rainbow: ['#34e1ff', '#ff34f5', '#f5ffb7', '#00f5a0', '#ff0080', '#ffb800'],
  neon: ['#34e1ff', '#a855f7', '#ec4899'],
  heat: ['#f97316', '#ef4444', '#fbbf24'],
  cyan: ['#34e1ff'],
  magenta: ['#ff34f5'],
};

function parseHexRgb(hex) {
  const clean = (hex || '#34e1ff').replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return [52, 225, 255];
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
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
  staticTarget: 'border', // legacy fallback
  staticCrt: false,
  staticFreq: 0.45,
  staticWidth: 2,
  staticBrightness: 1.0,
  staticColor: '#34e1ff',
  staticStyle: 'mono',
  staticMono: true,
  staticAnimated: false,
  staticAnimSpeed: 30,
  // CSS Neon Snake
  cssSnakeWidth: 1.5,
  cssSnakeSpeed: 1.2,
  cssSnakeReverse: false,
  cssSnakePaused: false,
  // Target checkboxes (per-surface Border FX gating)
  targets: { ...DEFAULT_BORDER_FX_TARGETS },
  // Audio Wave Border FX
  audioShape: 'sine', // 'sine' | 'triangle' | 'sawtooth' | 'square' | 'pulse'
  audioBand: 'mid', // 'bass' | 'mid' | 'treble'
  audioStyle: 'rainbow', // 'rainbow' | 'neon' | 'heat' | 'cyan' | 'magenta' | 'color'
  audioColor: '#ec4899',
  audioGain: 1.0,
  audioFreq: 1.0,
  audioWidth: 2.0,
  audioPulseCorners: true,
  audioPaused: false,
  // Bubble Snake Orbit
  snakeHead: 'auto', // 'auto' | 'errl' | 'avatar' | 'both' | 'bubbles'
  snakeGrowthMode: 'manual', // 'manual' | 'timeOfDay' | 'hyper60s'
  snakeCount: 25, // 0..100% fill when snakeGrowthMode === 'manual' (0 = solo head)
  snakeSpeed: 0.22,
  snakeRailWidth: 1,
  snakePosition: 'rail',
  snakeRideWave: true,
  snakeAutoGrow: false,
  snakeHyperCycle: false,
  snakePaused: false,
  snakeTargets: { ...DEFAULT_SNAKE_TARGETS },
};

export function normalizeSnakeTargets(rawTargets) {
  const base = { ...DEFAULT_SNAKE_TARGETS };
  if (rawTargets && typeof rawTargets === 'object') {
    for (const k of Object.keys(DEFAULT_SNAKE_TARGETS)) {
      if (rawTargets[k] !== undefined) base[k] = Boolean(rawTargets[k]);
    }
  }
  return base;
}

export function normalizeBorderFxTargets(rawTargets, legacyStaticTarget = 'border') {
  const base = { ...DEFAULT_BORDER_FX_TARGETS };
  if (rawTargets && typeof rawTargets === 'object') {
    for (const k of Object.keys(DEFAULT_BORDER_FX_TARGETS)) {
      if (rawTargets[k] !== undefined) base[k] = Boolean(rawTargets[k]);
    }
    return base;
  }
  if (legacyStaticTarget === 'header') base.cards = false;
  if (legacyStaticTarget === 'border-crt') base.background = true;
  return base;
}

export function borderFxOptsEqual(a, b) {
  if (a === b) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const k of keys) {
    if (k === 'targets') {
      const ta = normalizeBorderFxTargets(a.targets, a.staticTarget);
      const tb = normalizeBorderFxTargets(b.targets, b.staticTarget);
      for (const tk of Object.keys(DEFAULT_BORDER_FX_TARGETS)) {
        if (ta[tk] !== tb[tk]) return false;
      }
    } else if (k === 'snakeTargets') {
      const sa = normalizeSnakeTargets(a.snakeTargets);
      const sb = normalizeSnakeTargets(b.snakeTargets);
      for (const sk of Object.keys(DEFAULT_SNAKE_TARGETS)) {
        if (sa[sk] !== sb[sk]) return false;
      }
    } else if (a[k] !== b[k]) {
      return false;
    }
  }
  return true;
}

export function readBorderFxCookie() {
  if (typeof document === 'undefined' || isSiteStyleIsolated()) return null;
  try {
    const parts = document.cookie ? document.cookie.split('; ') : [];
    const hit = parts.find((p) => p.startsWith(`${BORDER_FX_COOKIE}=`));
    if (!hit) return null;
    const obj = JSON.parse(decodeURIComponent(hit.slice(BORDER_FX_COOKIE.length + 1)));
    if (!obj || typeof obj !== 'object') return null;
    return obj;
  } catch {
    return null;
  }
}

export function writeBorderFxCookie(mode, opts, headerSnakeEnabled = undefined) {
  if (typeof document === 'undefined' || isSiteStyleIsolated()) return;
  try {
    const t = normalizeBorderFxTargets(opts?.targets, opts?.staticTarget);
    const st = normalizeSnakeTargets(opts?.snakeTargets);
    const snakeOn = headerSnakeEnabled !== undefined
      ? Boolean(headerSnakeEnabled)
      : readHeaderSnakeEnabled();
    const compact = {
      m: VALID_MODES.has(mode) ? mode : 'off',
      t: {
        h: t.header ? 1 : 0,
        c: t.cards ? 1 : 0,
        d: t.drawer ? 1 : 0,
        v: t.divider ? 1 : 0,
        b: t.background ? 1 : 0,
        x: t.boombox ? 1 : 0,
      },
      aw: {
        sh: opts?.audioShape || 'sine',
        bd: opts?.audioBand || 'mid',
        st: opts?.audioStyle || 'rainbow',
        col: opts?.audioColor || '#ec4899',
        g: Math.round(Number(opts?.audioGain ?? 1) * 100) / 100,
        f: Math.round(Number(opts?.audioFreq ?? 1) * 100) / 100,
        w: Math.round(Number(opts?.audioWidth ?? 2) * 10) / 10,
        cp: opts?.audioPulseCorners === false ? 0 : 1,
      },
      st: {
        crt: opts?.staticCrt ? 1 : 0,
        an: opts?.staticAnimated ? 1 : 0,
        sp: Math.round(Number(opts?.staticAnimSpeed ?? 30)),
        w: Math.round(Number(opts?.staticWidth ?? 2)),
        ss: VALID_STATIC_STYLES.has(opts?.staticStyle) ? opts.staticStyle : (opts?.staticMono === false ? 'color' : 'mono'),
        m: (opts?.staticStyle ? opts.staticStyle === 'mono' : opts?.staticMono !== false) ? 1 : 0,
        c: opts?.staticColor || '#34e1ff',
      },
      sk: {
        on: snakeOn ? 1 : 0,
        hd: opts?.snakeHead || 'auto',
        gm: VALID_GROWTH_MODES.has(opts?.snakeGrowthMode) ? opts.snakeGrowthMode : 'manual',
        sp: Math.round(Number(opts?.snakeSpeed ?? 0.2) * 100) / 100,
        rw: Math.round(Number(opts?.snakeRailWidth ?? 1)),
        pos: SNAKE_POS_COOKIE_MAP[opts?.snakePosition] || 'r',
        wv: opts?.snakeRideWave === false ? 0 : 1,
        t: {
          h: st.header ? 1 : 0,
          c: st.cards ? 1 : 0,
          d: st.drawer ? 1 : 0,
          b: st.background ? 1 : 0,
          x: st.boombox ? 1 : 0,
        },
      },
    };
    const host = (window.location?.hostname || '').toLowerCase();
    const domainAttr = host === 'errl.wtf' || host.endsWith('.errl.wtf') ? '; Domain=.errl.wtf' : '';
    const secureAttr = window.location?.protocol === 'https:' ? '; Secure' : '';
    document.cookie = `${BORDER_FX_COOKIE}=${encodeURIComponent(JSON.stringify(compact))}; Path=/; Max-Age=31536000; SameSite=Lax${domainAttr}${secureAttr}`;
  } catch {
    // ignore
  }
}

export function readBorderFxOpts() {
  try {
    const raw = window.localStorage.getItem(FORUM_BORDER_FX_OPTS_KEY);
    if (!raw) {
      const ck = readBorderFxCookie();
      if (ck) {
        const merged = {
          ...DEFAULT_BORDER_FX_OPTS,
          targets: ck.t
            ? {
                header: ck.t.h !== 0,
                cards: ck.t.c !== 0,
                drawer: ck.t.d !== 0,
                divider: ck.t.v !== 0,
                background: Boolean(ck.t.b),
                boombox: ck.t.x !== 0,
              }
            : { ...DEFAULT_BORDER_FX_TARGETS },
          snakeTargets: ck.sk?.t
            ? {
                header: ck.sk.t.h !== 0,
                cards: Boolean(ck.sk.t.c),
                drawer: Boolean(ck.sk.t.d),
                background: Boolean(ck.sk.t.b),
                boombox: Boolean(ck.sk.t.x),
              }
            : { ...DEFAULT_SNAKE_TARGETS },
        };
        if (ck.aw && typeof ck.aw === 'object') {
          if (ck.aw.sh) merged.audioShape = ck.aw.sh;
          if (ck.aw.bd) merged.audioBand = ck.aw.bd;
          if (ck.aw.st) merged.audioStyle = ck.aw.st;
          if (ck.aw.col) merged.audioColor = ck.aw.col;
          if (Number.isFinite(Number(ck.aw.g))) merged.audioGain = Number(ck.aw.g);
          if (Number.isFinite(Number(ck.aw.f))) merged.audioFreq = Number(ck.aw.f);
          if (Number.isFinite(Number(ck.aw.w))) merged.audioWidth = Number(ck.aw.w);
          if (ck.aw.cp !== undefined) merged.audioPulseCorners = ck.aw.cp !== 0;
        }
        if (ck.st && typeof ck.st === 'object') {
          if (ck.st.crt !== undefined) merged.staticCrt = ck.st.crt === 1;
          if (ck.st.an !== undefined) merged.staticAnimated = ck.st.an === 1;
          if (Number.isFinite(Number(ck.st.sp))) merged.staticAnimSpeed = Number(ck.st.sp);
          if (Number.isFinite(Number(ck.st.w))) merged.staticWidth = Number(ck.st.w);
          merged.staticStyle = VALID_STATIC_STYLES.has(ck.st.ss) ? ck.st.ss : (ck.st.m === 0 ? 'color' : 'mono');
          merged.staticMono = merged.staticStyle === 'mono';
          if (ck.st.c) merged.staticColor = ck.st.c;
        }
        if (ck.sk && typeof ck.sk === 'object') {
          if (ck.sk.hd) merged.snakeHead = ck.sk.hd;
          if (VALID_GROWTH_MODES.has(ck.sk.gm)) merged.snakeGrowthMode = ck.sk.gm;
          if (Number.isFinite(Number(ck.sk.sp))) merged.snakeSpeed = Number(ck.sk.sp);
          if (Number.isFinite(Number(ck.sk.rw))) merged.snakeRailWidth = Number(ck.sk.rw);
          if (ck.sk.pos) merged.snakePosition = SNAKE_POS_FROM_COOKIE[ck.sk.pos] || 'rail';
          if (ck.sk.wv !== undefined) merged.snakeRideWave = ck.sk.wv !== 0;
        }
        return merged;
      }
      return {
        ...DEFAULT_BORDER_FX_OPTS,
        targets: { ...DEFAULT_BORDER_FX_TARGETS },
        snakeTargets: { ...DEFAULT_SNAKE_TARGETS },
      };
    }
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') {
      return {
        ...DEFAULT_BORDER_FX_OPTS,
        targets: { ...DEFAULT_BORDER_FX_TARGETS },
        snakeTargets: { ...DEFAULT_SNAKE_TARGETS },
      };
    }
    const merged = {
      ...DEFAULT_BORDER_FX_OPTS,
      ...parsed,
      targets: normalizeBorderFxTargets(parsed.targets, parsed.staticTarget),
      snakeTargets: normalizeSnakeTargets(parsed.snakeTargets),
    };
    if (!parsed.staticStyle) {
      merged.staticStyle = parsed.staticMono === false ? 'color' : 'mono';
    } else if (!VALID_STATIC_STYLES.has(parsed.staticStyle)) {
      merged.staticStyle = 'mono';
    }
    merged.staticMono = merged.staticStyle === 'mono';
    if (!parsed.snakeGrowthMode) {
      if (parsed.snakeHyperCycle) {
        merged.snakeGrowthMode = 'hyper60s';
      } else {
        merged.snakeGrowthMode = 'manual';
      }
    }
    if (!VALID_GROWTH_MODES.has(merged.snakeGrowthMode)) {
      merged.snakeGrowthMode = 'manual';
    }
    if (!VALID_SNAKE_POSITIONS.has(merged.snakePosition)) {
      merged.snakePosition = 'rail';
    }
    return merged;
  } catch {
    return {
      ...DEFAULT_BORDER_FX_OPTS,
      targets: { ...DEFAULT_BORDER_FX_TARGETS },
      snakeTargets: { ...DEFAULT_SNAKE_TARGETS },
    };
  }
}

export function saveBorderFxOpts(opts) {
  try {
    const normalized = {
      ...DEFAULT_BORDER_FX_OPTS,
      ...opts,
      targets: normalizeBorderFxTargets(opts?.targets, opts?.staticTarget),
      snakeTargets: normalizeSnakeTargets(opts?.snakeTargets),
    };
    window.localStorage.setItem(FORUM_BORDER_FX_OPTS_KEY, JSON.stringify(normalized));
    window.dispatchEvent(new Event(BORDER_FX_EVENT));
  } catch {
    // ignore
  }
}

function readBorderFx() {
  try {
    const raw = window.localStorage.getItem(FORUM_BORDER_FX_KEY);
    if (raw && VALID_MODES.has(raw)) return raw;
    const ck = readBorderFxCookie();
    if (ck && VALID_MODES.has(ck.m)) return ck.m;
    return 'off';
  } catch {
    return 'off';
  }
}

export function readHeaderSnakeEnabled() {
  try {
    const raw = window.localStorage.getItem(FORUM_HEADER_SNAKE_KEY);
    if (raw !== null) return raw === '1';
    const ck = readBorderFxCookie();
    return Boolean(ck?.sk?.on);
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

function makeNoiseTileDataUrl(roughness = 0.45, style = 'mono', tintHex = '#34e1ff') {
  if (typeof document === 'undefined') return '';
  const effStyle = VALID_STATIC_STYLES.has(style) ? style : 'mono';
  const key = `${Number(roughness).toFixed(2)}|${effStyle}|${effStyle === 'color' ? tintHex || '#34e1ff' : ''}`;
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
  const pal = STATIC_PALETTES[effStyle] ? STATIC_PALETTES[effStyle].map(parseHexRgb) : null;
  const customRgb = parseHexRgb(tintHex);

  for (let i = 0; i < data.length; i += 4) {
    const r = Math.random();
    if (r > density) {
      data[i] = 8;
      data[i + 1] = 16;
      data[i + 2] = 22;
      data[i + 3] = 80;
    } else if (effStyle === 'mono') {
      const v = Math.floor(135 + Math.random() * 120);
      data[i] = v;
      data[i + 1] = v;
      data[i + 2] = v;
      data[i + 3] = 230;
    } else {
      const [tr, tg, tb] = pal ? pal[Math.floor(Math.random() * pal.length)] : customRgb;
      const k = 0.58 + Math.random() * 0.42;
      data[i] = Math.min(255, Math.floor(tr * k + Math.random() * 36));
      data[i + 1] = Math.min(255, Math.floor(tg * k + Math.random() * 36));
      data[i + 2] = Math.min(255, Math.floor(tb * k + Math.random() * 36));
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

function getRoundedRectMetrics(w, h, r, shapeMode = 'closed') {
  const effR = Math.max(0, Math.min(r, w / 2, h / 2));
  if (shapeMode === 'bottom') {
    const len = Math.max(20, w - 4);
    return { w, h, r: 0, straightH: len, straightV: 0, arc: 0, total: len, shapeMode: 'bottom', closed: false };
  }
  if (shapeMode === 'drawer-3side') {
    const straightH = Math.max(0, w - effR);
    const straightV = Math.max(0, h - effR * 2);
    const arc = (Math.PI * effR) / 2;
    const total = straightH * 2 + straightV + arc * 2;
    return { w, h, r: effR, straightH, straightV, arc, total, shapeMode: 'drawer-3side', closed: false };
  }
  const straightH = Math.max(0, w - effR * 2);
  const straightV = Math.max(0, h - effR * 2);
  const arc = (Math.PI * effR) / 2;
  const total = straightH * 2 + straightV * 2 + arc * 4;
  return { w, h, r: effR, straightH, straightV, arc, total, shapeMode: 'closed', closed: true };
}

function pingPongDist(d, total) {
  if (total <= 0) return 0;
  const span = total * 2;
  const mod = ((d % span) + span) % span;
  return mod <= total ? mod : span - mod;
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
  const img = document.createElement('img');
  img.src = '/icons/errl-face-2.svg';
  img.alt = '';
  img.decoding = 'async';
  img.draggable = false;
  img.style.width = '100%';
  img.style.height = '100%';
  img.style.objectFit = 'cover';
  img.style.transform = 'scale(1.28)';
  img.style.display = 'block';
  wrap.appendChild(img);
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
  const audioOptsRef = useRef(DEFAULT_BORDER_FX_OPTS);
  const audioCtrlRef = useRef(null);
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
          ? {
              ...DEFAULT_BORDER_FX_OPTS,
              ...preview.borderFxOpts,
              targets: normalizeBorderFxTargets(preview.borderFxOpts.targets, preview.borderFxOpts.staticTarget),
              snakeTargets: normalizeSnakeTargets(preview.borderFxOpts.snakeTargets),
            }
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
    audioOptsRef.current = opts;
    if (syncSnakeRuntimeRef.current) {
      syncSnakeRuntimeRef.current();
    }
    if (audioCtrlRef.current) {
      audioCtrlRef.current.refresh();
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
        '--audio-wave-energy',
        ...(preserveJumperCenter ? [] : ['--border-fx-cx', '--border-fx-cy']),
      ].forEach((v) => root.style.removeProperty(v));
      root.removeAttribute('data-border-fx-target');
      root.removeAttribute('data-border-fx-anim');
      root.removeAttribute('data-border-fx-repeat');
      root.removeAttribute('data-border-fx-paused');
      ['header', 'cards', 'drawer', 'divider', 'background', 'boombox'].forEach((k) => {
        root.removeAttribute(`data-bfx-${k}`);
      });
    };

    if (!mode || mode === 'off') {
      root.removeAttribute('data-border-fx');
      clearVars(false);
      return undefined;
    }

    const preserveJumperCenter = mode === 'jumper' && Boolean(opts.jumpEnabled);
    clearVars(preserveJumperCenter);
    root.setAttribute('data-border-fx', mode);

    const targets = normalizeBorderFxTargets(opts.targets, opts.staticTarget);
    root.setAttribute('data-bfx-header', targets.header ? '1' : '0');
    root.setAttribute('data-bfx-cards', targets.cards ? '1' : '0');
    root.setAttribute('data-bfx-drawer', targets.drawer ? '1' : '0');
    root.setAttribute('data-bfx-divider', targets.divider ? '1' : '0');
    root.setAttribute('data-bfx-background', targets.background ? '1' : '0');
    root.setAttribute('data-bfx-boombox', targets.boombox ? '1' : '0');

    const isPaused =
      mode === 'diffraction'
        ? Boolean(opts.diffPaused)
        : mode === 'jumper'
          ? Boolean(opts.jumpPaused)
          : mode === 'static'
            ? !opts.staticAnimated
            : mode === 'snake-css'
              ? Boolean(opts.cssSnakePaused)
              : mode === 'audio'
                ? Boolean(opts.audioPaused)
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
      const stStyle = VALID_STATIC_STYLES.has(opts.staticStyle) ? opts.staticStyle : (opts.staticMono === false ? 'color' : 'mono');
      const dataUrl = makeNoiseTileDataUrl(opts.staticFreq, stStyle, opts.staticColor);
      const animSpeed = Number(opts.staticAnimSpeed ?? 30);
      const dur = Math.max(0.14, 0.56 - (animSpeed / 100) * 0.40);
      root.setAttribute('data-border-fx-crt', opts.staticCrt ? '1' : '0');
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

    if (mode === 'audio') {
      root.style.setProperty('--border-fx-width', `${opts.audioWidth || 2}px`);
      root.style.setProperty('--audio-wave-energy', '0.45');
      return undefined;
    }

    return undefined;
  }, [mode, opts]);

  // Shared SVG Audio Wave Border FX overlay controller (Header, Drawer, Background Frame)
  useEffect(() => {
    if (mode !== 'audio') return undefined;
    const root = document.documentElement;
    const ctrl = createAudioWaveController({
      getOpts: () => audioOptsRef.current,
      getTargetElements: () => {
        const t = normalizeBorderFxTargets(audioOptsRef.current.targets, audioOptsRef.current.staticTarget);
        const list = [];
        if (t.header) {
          const header = document.querySelector('header.site-header');
          if (header) list.push(header);
        }
        if (t.drawer) {
          const openDrawerSheet = document.querySelector('dialog.mobile-nav-drawer[open] .mobile-nav-drawer__sheet');
          if (openDrawerSheet) list.push(openDrawerSheet);
        }
        if (t.background) {
          const bgFrame = document.querySelector('.errl-bg-border-frame');
          if (bgFrame) list.push(bgFrame);
        }
        const popout = document.querySelector('.errl-style-popout:not(.is-collapsed)');
        if (popout) list.push(popout);
        return list;
      },
      onEnergyChange: (energy) => {
        root.style.setProperty('--audio-wave-energy', energy.toFixed(2));
      },
    });
    audioCtrlRef.current = ctrl;

    const onMicToggle = async () => {
      const res = await ctrl.toggleMic();
      window.dispatchEvent(new CustomEvent(BORDER_FX_MIC_STATUS_EVENT, { detail: res }));
    };
    window.addEventListener(BORDER_FX_MIC_TOGGLE_EVENT, onMicToggle);

    return () => {
      window.removeEventListener(BORDER_FX_MIC_TOGGLE_EVENT, onMicToggle);
      ctrl.destroy();
      if (audioCtrlRef.current === ctrl) audioCtrlRef.current = null;
      window.dispatchEvent(new CustomEvent(BORDER_FX_MIC_STATUS_EVENT, { detail: { active: false, error: null } }));
    };
  }, [mode]);

  // Multi-target Canvas Bubble Snake + GPU-composited head badge(s) across Header, Cards, Drawer, Viewport & Boombox
  useEffect(() => {
    const root = document.documentElement;
    if (!headerSnake) {
      root.removeAttribute('data-snake-bg');
      return undefined;
    }

    const isCompactDevice = Boolean(
      typeof window !== 'undefined' &&
        window.matchMedia &&
        window.matchMedia('(max-width: 640px), (pointer: coarse)').matches
    );
    const maxTrailCircles = isCompactDevice ? MAX_TRAIL_CIRCLES_MOBILE : MAX_TRAIL_CIRCLES_PER_HEAD;

    const entries = new Map();
    let isScrolling = false;
    let dialogOpen = Boolean(document.querySelector('dialog[open]:not(.mobile-nav-drawer):not(#errl-browse-drawer)'));
    let totalDist = 0;
    let hyperStart = null;
    let lastGrowthMode = VALID_GROWTH_MODES.has(snakeOptsRef.current.snakeGrowthMode)
      ? snakeOptsRef.current.snakeGrowthMode
      : 'manual';
    let lastAdvanceAt = performance.now();
    let lastDrawAt = 0;
    let rafId = null;
    let scrollResumeTimerId = null;
    const pt = { x: 0, y: 0 };

    const commitAndFlushSessionMs = () => {};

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

    const computeFillAndSpeed = (curOpts, hyperStartMs, nowMs) => {
      const modeName = VALID_GROWTH_MODES.has(curOpts.snakeGrowthMode)
        ? curOpts.snakeGrowthMode
        : 'manual';
      let effSpeed = Math.max(0.05, Number(curOpts.snakeSpeed ?? 0.22));
      let fillFrac = 0.25;

      if (modeName === 'perSecond') {
        const sec = new Date(nowMs).getSeconds();
        fillFrac = 0.04 + 0.96 * ((sec + 1) / 60);
      } else if (modeName === 'perMinute') {
        const min = new Date(nowMs).getMinutes();
        fillFrac = 0.04 + 0.96 * ((min + 1) / 60);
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
        const rawPct = Math.max(0, Math.min(100, Number(curOpts.snakeCount ?? 25)));
        fillFrac = rawPct <= 0 ? 0 : Math.max(0.015, rawPct / 100);
      }

      return { fillFrac, effSpeed };
    };

    const getRefreshIntervalMs = (modeName) => {
      if (modeName === 'hyper60s' || modeName === 'perSecond') return 250;
      if (modeName === 'perMinute') return 1000;
      if (modeName === 'manual') return Infinity;
      return 5000;
    };

    let sharedEffSpeed = 0.22;
    let sharedFillFrac = 0.25;
    let sharedComputedAt = 0;
    let sharedMetricsDirty = true;

    const ensureSharedFill = (curOpts, nowMs) => {
      const modeName = VALID_GROWTH_MODES.has(curOpts.snakeGrowthMode)
        ? curOpts.snakeGrowthMode
        : 'manual';
      if (modeName === 'hyper60s' && !hyperStart) {
        hyperStart = nowMs;
      }
      const refreshMs = getRefreshIntervalMs(modeName);
      if (sharedMetricsDirty || (refreshMs !== Infinity && nowMs - sharedComputedAt >= refreshMs)) {
        const res = computeFillAndSpeed(curOpts, hyperStart, nowMs);
        sharedFillFrac = res.fillFrac;
        sharedEffSpeed = res.effSpeed;
        sharedComputedAt = nowMs;
        sharedMetricsDirty = false;
      }
    };

    const resolveTargetSpecs = () => {
      const st = normalizeSnakeTargets(snakeOptsRef.current.snakeTargets);
      root.setAttribute('data-snake-bg', st.background ? '1' : '0');
      const specs = [];
      if (st.header) {
        const header = document.querySelector('header.site-header');
        if (header) {
          const hMode = getHeaderShapeMode();
          if (hMode === 'closed') {
            specs.push({ el: header, kind: 'header', shapeMode: 'closed', inset: 0, pad: CANVAS_PAD, padBottom: CANVAS_PAD });
          } else {
            specs.push({ el: header, kind: 'header', shapeMode: 'bottom', inset: 0, pad: 0, padBottom: 16 });
          }
        }
      }
      if (st.drawer) {
        const sheet = document.querySelector('dialog.mobile-nav-drawer[open] .mobile-nav-drawer__sheet');
        if (sheet) specs.push({ el: sheet, kind: 'drawer', shapeMode: 'drawer-3side', inset: 3, pad: 0, padRight: 16, padBottom: 0 });
      }
      if (st.cards) {
        const primaryCard = Array.from(document.querySelectorAll('main .card')).find(
          (el) => el.clientWidth > 120 && el.clientHeight > 40 && !el.parentElement?.closest('.card')
        );
        if (primaryCard) specs.push({ el: primaryCard, kind: 'cards', shapeMode: 'closed', inset: 0, pad: CANVAS_PAD, padBottom: CANVAS_PAD });
      }
      if (st.background) {
        const bgFrame = document.querySelector('.errl-bg-border-frame');
        if (bgFrame) specs.push({ el: bgFrame, kind: 'background', shapeMode: 'closed', inset: 6, pad: 0, padBottom: 0 });
      }
      if (st.boombox) {
        const dock = document.querySelector('.errl-boombox__dock');
        if (dock && dock.clientWidth > 40 && dock.clientHeight > 24) {
          specs.push({ el: dock, kind: 'boombox', shapeMode: 'closed', inset: 0, pad: CANVAS_PAD, padBottom: CANVAS_PAD });
        }
      }
      return specs;
    };

    const buildEntryHeads = (entry, nextHeadMode) => {
      const resolved = resolveEffectiveHeadState(nextHeadMode);
      entry.resolvedHeadKey = resolved.key;
      entry.trailCount = resolved.effectiveMode === 'both' ? 2 : 1;
      entry.headsContainer.innerHTML = '';
      entry.heads = [];
      if (resolved.effectiveMode === 'errl') {
        const el = createErrlHeadElement();
        entry.headsContainer.appendChild(el);
        entry.heads.push({ el, offsetFrac: 0 });
      } else if (resolved.effectiveMode === 'avatar') {
        const el = createAvatarHeadElement(resolved.avatarSrc);
        entry.headsContainer.appendChild(el);
        entry.heads.push({ el, offsetFrac: 0 });
      } else if (resolved.effectiveMode === 'both') {
        const errlEl = createErrlHeadElement();
        const avEl = createAvatarHeadElement(resolved.avatarSrc);
        entry.headsContainer.appendChild(errlEl);
        entry.headsContainer.appendChild(avEl);
        entry.heads.push({ el: errlEl, offsetFrac: 0 });
        entry.heads.push({ el: avEl, offsetFrac: 0.5 });
      }
    };

    const syncEntryRail = (entry) => {
      const railW = Math.max(0, Number(snakeOptsRef.current.snakeRailWidth ?? 1));
      // Hide DOM 4-sided rail on open paths (drawn directly on canvas) & viewport target
      if (entry.shapeMode !== 'closed' || entry.kind === 'background' || railW <= 0) {
        entry.railEl.style.display = 'none';
      } else {
        entry.railEl.style.display = 'block';
        entry.railEl.style.borderWidth = `${railW}px`;
        entry.railEl.style.borderRadius = `${entry.metrics.r}px`;
        const railOffset = entry.pad + entry.inset;
        entry.railEl.style.inset = `${railOffset}px`;
      }
    };

    const sampleWithNormal = (m, dist, out) => {
      out.nx = 0; out.ny = -1; out.c = false;
      const { w, h, r, straightH, straightV, arc, shapeMode } = m;
      if (shapeMode === 'bottom') {
        const s = Math.max(0, Math.min(m.total, dist));
        out.x = 2 + s; out.y = h - 1; out.nx = 0; out.ny = 1; return out;
      }
      if (shapeMode === 'drawer-3side') {
        let s = Math.max(0, Math.min(m.total, dist));
        if (s <= straightH) { out.x = s; out.y = 0; out.nx = 0; out.ny = -1; return out; } s -= straightH;
        if (s <= arc) { const a = -Math.PI / 2 + s / Math.max(1, r); out.x = w - r + Math.cos(a) * r; out.y = r + Math.sin(a) * r; out.nx = Math.cos(a); out.ny = Math.sin(a); out.c = true; return out; } s -= arc;
        if (s <= straightV) { out.x = w; out.y = r + s; out.nx = 1; out.ny = 0; return out; } s -= straightV;
        if (s <= arc) { const a = s / Math.max(1, r); out.x = w - r + Math.cos(a) * r; out.y = h - r + Math.sin(a) * r; out.nx = Math.cos(a); out.ny = Math.sin(a); out.c = true; return out; } s -= arc;
        out.x = w - r - s; out.y = h; out.nx = 0; out.ny = 1; return out;
      }
      sampleRoundedRect(m, dist, out);
      if (out.y <= 0.5) { out.nx = 0; out.ny = -1; }
      else if (out.y >= h - 0.5) { out.nx = 0; out.ny = 1; }
      else if (out.x <= 0.5) { out.nx = -1; out.ny = 0; }
      else if (out.x >= w - 0.5) { out.nx = 1; out.ny = 0; }
      else { out.c = true; }
      return out;
    };

    const renderEntry = (entry) => {
      const pathLen = entry.metrics.total;
      if (pathLen <= 0) return;

      const maxArcFrac = entry.trailCount === 2 ? 0.45 : 0.94;
      const targetLenPx = sharedFillFrac * pathLen * maxArcFrac;
      const spacing = targetLenPx <= 0.5 ? 3.2 : Math.max(3.2, targetLenPx / maxTrailCircles);
      const count = targetLenPx <= 0.5 ? 0 : Math.min(maxTrailCircles, Math.max(1, Math.round(targetLenPx / spacing)));

      const { ctx, canvasW, canvasH, metrics, heads, trailCount, inset, pad, kind } = entry;
      const curOpts = snakeOptsRef.current;
      const awLive = typeof window !== 'undefined' ? window.__errlAudioWaveLive : null;
      const targetMap = normalizeBorderFxTargets(curOpts.targets, curOpts.staticTarget);
      const targetAwOn = Boolean(
        curOpts.snakeRideWave !== false &&
        document.documentElement.getAttribute('data-border-fx') === 'audio' &&
        awLive?.active &&
        ((kind === 'header' && targetMap.header) ||
         (kind === 'drawer' && targetMap.drawer) ||
         (kind === 'background' && targetMap.background) ||
         (kind === 'boombox' && targetMap.boombox))
      );
      const cycles = targetAwOn ? Math.max(1, Math.round((pathLen * awLive.freq) / (2 * Math.PI))) : 1;
      const adjAwFreq = targetAwOn ? (cycles * 2 * Math.PI) / Math.max(1, pathLen) : 0;

      ctx.clearRect(0, 0, canvasW, canvasH);

      const headLead = heads.length > 0 ? 4.5 : 0;
      const emitRel = totalDist - headLead;
      const headSlot = Math.floor(emitRel / spacing);
      const startR = Math.min(11.0, Math.max(7.6, spacing * 0.6));
      const endR = Math.max(2.0, Math.min(4.4, spacing * 0.52));
      const ox = metrics.shapeMode === 'drawer-3side' ? pad : pad + inset;
      const oy = pad + inset;

      const snakePos = VALID_SNAKE_POSITIONS.has(curOpts.snakePosition) ? curOpts.snakePosition : 'rail';
      const basePosOff = snakePos === 'inside' ? -8 : snakePos === 'outside' ? 8 : 0;
      const resolvePt = (rawDist) => {
        const sDist = metrics.closed ? (((rawDist % pathLen) + pathLen) % pathLen) : pingPongDist(rawDist, pathLen);
        sampleWithNormal(metrics, sDist, pt);
        const effPosOff = kind === 'background' && snakePos === 'outside' ? 0 : basePosOff;
        let x = ox + pt.x + pt.nx * effPosOff;
        let y = oy + pt.y + pt.ny * effPosOff;
        if (targetAwOn) {
          const localAmp = !awLive.pulseCorners && pt.c ? 0 : awLive.amp;
          const waveOff = getWaveY(awLive.shape || 'sine', sDist * adjAwFreq + awLive.time, localAmp);
          x += pt.nx * waveOff;
          y += pt.ny * waveOff;
        }
        return [x, y];
      };

      // Draw optional rail directly on canvas for open paths
      if (!metrics.closed && Number(curOpts.snakeRailWidth ?? 1) > 0 && !targetAwOn) {
        ctx.save();
        ctx.strokeStyle = 'rgba(139, 92, 246, 0.45)';
        ctx.lineWidth = Number(curOpts.snakeRailWidth || 1);
        ctx.beginPath();
        const railSteps = Math.max(16, Math.round(pathLen / 16));
        for (let si = 0; si <= railSteps; si += 1) {
          const d = (si / railSteps) * pathLen;
          sampleWithNormal(metrics, d, pt);
          if (si === 0) ctx.moveTo(ox + pt.x, oy + pt.y);
          else ctx.lineTo(ox + pt.x, oy + pt.y);
        }
        ctx.stroke();
        ctx.restore();
      }

      if (count > 0 && emitRel >= 0) {
        for (let headIdx = 0; headIdx < trailCount; headIdx += 1) {
          const startOffset = heads[headIdx] ? heads[headIdx].offsetFrac * pathLen : 0;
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

            const [px, py] = resolvePt(startOffset + dotRel);
            const hue = (((slot * 4.5) + headIdx * 180) % 360 + 360) % 360;
            ctx.globalAlpha = opacity;
            ctx.fillStyle = HUE_FILLS[Math.floor(hue) % 360];
            ctx.beginPath();
            ctx.arc(px, py, r, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      ctx.globalAlpha = 1;
      for (let h = 0; h < heads.length; h += 1) {
        const head = heads[h];
        const [px, py] = resolvePt(head.offsetFrac * pathLen + totalDist);
        head.el.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0)`;
      }
    };

    const syncEntryGeom = (entry) => {
      const fullW = entry.el.clientWidth;
      const fullH = entry.el.clientHeight;
      if (fullW < 40 || fullH < 20) return;
      const innerW = entry.shapeMode === 'drawer-3side' ? Math.max(24, fullW - entry.inset) : Math.max(24, fullW - entry.inset * 2);
      const innerH = entry.shapeMode === 'bottom' ? fullH : Math.max(16, fullH - entry.inset * 2);
      const rawRadius = entry.kind === 'background'
        ? 6
        : entry.shapeMode === 'bottom'
          ? 0
          : Math.max(0, (parseFloat(window.getComputedStyle(entry.el).borderTopLeftRadius) || 18) - (entry.pad === 0 ? entry.inset * 0.5 : 0));
      entry.canvasW = fullW + entry.pad + (entry.padRight ?? entry.pad);
      entry.canvasH = fullH + entry.pad + (entry.padBottom ?? entry.pad);
      entry.canvas.width = Math.round(entry.canvasW);
      entry.canvas.height = Math.round(entry.canvasH);
      entry.canvas.style.width = `${entry.canvasW}px`;
      entry.canvas.style.height = `${entry.canvasH}px`;
      entry.ctx.setTransform(1, 0, 0, 1, 0, 0);
      entry.metrics = getRoundedRectMetrics(innerW, innerH, rawRadius, entry.shapeMode);
      syncEntryRail(entry);
    };

    const destroyEntry = (entry) => {
      if (entry.ro) entry.ro.disconnect();
      if (entry.resizeRaf) cancelAnimationFrame(entry.resizeRaf);
      if (entry.layer.parentNode) entry.layer.parentNode.removeChild(entry.layer);
    };

    const syncTargets = () => {
      const specs = resolveTargetSpecs();
      const wantSet = new Set(specs.map((s) => s.el));

      for (const [el, entry] of entries.entries()) {
        if (!wantSet.has(el) || !el.isConnected) {
          destroyEntry(entry);
          entries.delete(el);
        }
      }

      for (const spec of specs) {
        const existing = entries.get(spec.el);
        if (existing) {
          if (existing.kind === 'header' && existing.shapeMode !== spec.shapeMode) {
            existing.shapeMode = spec.shapeMode;
            existing.pad = spec.pad ?? CANVAS_PAD;
            existing.padRight = spec.padRight ?? spec.pad ?? CANVAS_PAD;
            existing.padBottom = spec.padBottom ?? spec.pad ?? CANVAS_PAD;
            existing.layer.classList.toggle('errl-snake-target--header-closed', spec.shapeMode === 'closed');
            syncEntryGeom(existing);
            renderEntry(existing);
          }
          continue;
        }
        const layer = document.createElement('div');
        const closedHeaderCls = spec.kind === 'header' && spec.shapeMode === 'closed' ? ' errl-snake-target--header-closed' : '';
        layer.className = `errl-header-snake-layer errl-snake-target--${spec.kind}${closedHeaderCls}`;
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
        if (!ctx) continue;

        const entry = {
          el: spec.el,
          kind: spec.kind,
          shapeMode: spec.shapeMode || 'closed',
          inset: spec.inset,
          pad: spec.pad ?? CANVAS_PAD,
          padRight: spec.padRight ?? spec.pad ?? CANVAS_PAD,
          padBottom: spec.padBottom ?? spec.pad ?? CANVAS_PAD,
          layer,
          railEl,
          canvas,
          ctx,
          headsContainer,
          heads: [],
          trailCount: 1,
          resolvedHeadKey: '',
          metrics: { w: 0, h: 0, r: 18, straightH: 0, straightV: 0, arc: 0, total: 0, shapeMode: spec.shapeMode || 'closed', closed: (spec.shapeMode || 'closed') === 'closed' },
          canvasW: 0,
          canvasH: 0,
          ro: null,
          resizeRaf: 0,
        };

        buildEntryHeads(entry, snakeOptsRef.current.snakeHead || 'auto');
        spec.el.appendChild(layer);
        syncEntryGeom(entry);

        if (typeof ResizeObserver !== 'undefined') {
          entry.ro = new ResizeObserver(() => {
            if (entry.resizeRaf) return;
            entry.resizeRaf = requestAnimationFrame(() => {
              entry.resizeRaf = 0;
              syncEntryGeom(entry);
              renderEntry(entry);
            });
          });
          entry.ro.observe(spec.el);
        }

        entries.set(spec.el, entry);
        renderEntry(entry);
      }
    };

    const renderAll = (advance = false, nowPerf = performance.now()) => {
      if (entries.size === 0) return;
      const curOpts = snakeOptsRef.current;
      const nowMs = Date.now();
      const dtMs = Math.min(64, Math.max(0, nowPerf - lastAdvanceAt));
      lastAdvanceAt = nowPerf;

      ensureSharedFill(curOpts, nowMs);
      if (advance) {
        totalDist += sharedEffSpeed * (dtMs / 16.67) * 1.9;
      }

      for (const entry of entries.values()) {
        renderEntry(entry);
      }
    };

    const seedPausedPose = () => {
      if (totalDist === 0 && entries.size > 0) {
        ensureSharedFill(snakeOptsRef.current, Date.now());
        const first = entries.values().next().value;
        if (first && first.metrics.total > 0) {
          totalDist = Math.max(40, Math.min(first.metrics.total * 0.5, sharedFillFrac * first.metrics.total + 12));
        }
      }
    };

    const stopLoop = () => {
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
      !dialogOpen &&
      entries.size > 0;

    const minFrameMs = isCompactDevice ? 32 : 16;

    const tick = (nowPerf) => {
      rafId = null;
      if (!shouldRun()) return;
      if (nowPerf - lastDrawAt >= minFrameMs) {
        lastDrawAt = nowPerf;
        renderAll(true, nowPerf);
      }
      rafId = requestAnimationFrame(tick);
    };

    const startLoop = () => {
      if (rafId !== null || !shouldRun()) return;
      lastAdvanceAt = performance.now();
      lastDrawAt = 0;
      rafId = requestAnimationFrame(tick);
    };

    syncTargets();

    let mutationObserver = null;
    if (typeof MutationObserver !== 'undefined') {
      mutationObserver = new MutationObserver(() => {
        const nextDialogOpen = Boolean(document.querySelector('dialog[open]:not(.mobile-nav-drawer):not(#errl-browse-drawer)'));
        syncTargets();
        if (nextDialogOpen !== dialogOpen) {
          dialogOpen = nextDialogOpen;
          if (dialogOpen) {
            stopLoop();
          } else {
            lastAdvanceAt = performance.now();
            startLoop();
          }
        } else if (shouldRun()) {
          startLoop();
        }
      });
      mutationObserver.observe(document.body, {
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
      if (document.hidden || event?.type === 'pagehide') {
        stopLoop();
      } else {
        lastAdvanceAt = performance.now();
        sharedMetricsDirty = true;
        renderAll(false);
        startLoop();
      }
    };
    let resizeTimerId = null;
    const onResize = () => {
      if (resizeTimerId !== null) window.clearTimeout(resizeTimerId);
      resizeTimerId = window.setTimeout(() => {
        resizeTimerId = null;
        syncTargets();
        for (const entry of entries.values()) {
          syncEntryGeom(entry);
          renderEntry(entry);
        }
      }, 100);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize, { passive: true });
    document.addEventListener('visibilitychange', onVisibilityOrPageHide);
    window.addEventListener('pagehide', onVisibilityOrPageHide);

    const syncRuntime = () => {
      const nextOpts = snakeOptsRef.current;
      const nextHeadMode = nextOpts.snakeHead || 'auto';
      const nextResolved = resolveEffectiveHeadState(nextHeadMode);
      const nextGrowthMode = VALID_GROWTH_MODES.has(nextOpts.snakeGrowthMode)
        ? nextOpts.snakeGrowthMode
        : 'manual';

      if (nextGrowthMode !== lastGrowthMode) {
        lastGrowthMode = nextGrowthMode;
        hyperStart = nextGrowthMode === 'hyper60s' ? Date.now() : null;
      }

      syncTargets();
      for (const entry of entries.values()) {
        if (nextResolved.key !== entry.resolvedHeadKey) {
          buildEntryHeads(entry, nextHeadMode);
        }
        syncEntryRail(entry);
      }

      sharedMetricsDirty = true;

      if (nextOpts.snakePaused || prefersReducedMotion()) {
        stopLoop();
        seedPausedPose();
        renderAll(false);
      } else {
        renderAll(false);
        startLoop();
      }
    };

    syncSnakeRuntimeRef.current = syncRuntime;

    if (snakeOptsRef.current.snakePaused || prefersReducedMotion()) {
      seedPausedPose();
      renderAll(false);
    } else {
      startLoop();
    }

    return () => {
      commitAndFlushSessionMs(Date.now());
      syncSnakeRuntimeRef.current = null;
      root.removeAttribute('data-snake-bg');
      stopLoop();
      if (scrollResumeTimerId !== null) {
        window.clearTimeout(scrollResumeTimerId);
        scrollResumeTimerId = null;
      }
      if (resizeTimerId !== null) {
        window.clearTimeout(resizeTimerId);
        resizeTimerId = null;
      }
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisibilityOrPageHide);
      window.removeEventListener('pagehide', onVisibilityOrPageHide);
      if (mutationObserver) mutationObserver.disconnect();
      for (const entry of entries.values()) {
        destroyEntry(entry);
      }
      entries.clear();
    };
  }, [headerSnake]);

  const targets = normalizeBorderFxTargets(opts.targets, opts.staticTarget);
  const snakeTargets = normalizeSnakeTargets(opts.snakeTargets);
  const showBgFrame = (mode !== 'off' && targets.background) || (headerSnake && snakeTargets.background);
  const showCrt = mode === 'static' && opts.staticCrt !== false;

  if (!showBgFrame && !showCrt) return null;

  return (
    <>
      {showBgFrame ? <div className="errl-bg-border-frame" aria-hidden="true" /> : null}
      {showCrt ? <div className="errl-forum-static-crt" aria-hidden="true" /> : null}
    </>
  );
}
