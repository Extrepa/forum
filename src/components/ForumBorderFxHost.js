'use client';

import { useEffect, useState } from 'react';

export const FORUM_BORDER_FX_KEY = 'errl_forum_border_fx';
export const FORUM_HEADER_SNAKE_KEY = 'errl_forum_header_snake';
export const FORUM_BORDER_FX_OPTS_KEY = 'errl_forum_border_fx_opts_v2';
export const BORDER_FX_EVENT = 'errl:border-fx-changed';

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

export const JUMPER_PALETTES = {
  rainbow: '#ff0000 0deg, #00ff00 60deg, #0000ff 120deg, #00ff00 180deg, #ff0000 240deg, #ff0000 360deg',
  cool: '#0ea5e9 0deg, #8b5cf6 90deg, #ec4899 180deg, #8b5cf6 270deg, #0ea5e9 360deg',
  warm: '#ef4444 0deg, #f59e0b 90deg, #ef4444 180deg, #f59e0b 270deg, #ef4444 360deg',
  cyber: '#02070a 0deg, #22d3ee 45deg, #02070a 90deg, #e879f9 135deg, #02070a 180deg, #22d3ee 225deg, #02070a 270deg, #e879f9 315deg, #02070a 360deg',
};

// Minimal, low-intensity defaults
export const DEFAULT_BORDER_FX_OPTS = {
  // Diffraction
  diffPalette: 0,
  diffWidth: 1.5,
  diffSpeed: 1,
  diffMirror: false,
  diffDiffract: false,
  diffReverse: false,
  // Gradient Jumper
  jumpPalette: 'cool',
  jumpWidth: 1.5,
  jumpSpeed: 1,
  jumpMirror: false,
  jumpDiffract: false,
  jumpEnabled: false,
  jumpIntervalSec: 6.0,
  // Static Noise (lightweight canvas grain tile — Safari-safe, zero feTurbulence)
  staticTarget: 'border', // 'border' | 'header' | 'border-crt'
  staticFreq: 0.45,
  staticWidth: 2,
  staticBrightness: 1.0,
  staticColor: '#34e1ff',
  staticMono: true,
  staticAnimated: false,
  staticAnimSpeed: 30,
  // CSS Neon Snake
  cssSnakeWidth: 1.5,
  cssSnakeSpeed: 1.2,
  cssSnakeReverse: false,
  // Header SVG Bubble Snake
  snakeHead: 'errl', // 'errl' | 'avatar' | 'both' | 'bubbles'
  snakeCount: 12,
  snakeSpeed: 0.7,
  snakeRailWidth: 1,
  snakeAutoGrow: false,
  snakeHyperCycle: false,
};

export function readBorderFxOpts() {
  try {
    const raw = window.localStorage.getItem(FORUM_BORDER_FX_OPTS_KEY);
    if (!raw) return { ...DEFAULT_BORDER_FX_OPTS };
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? { ...DEFAULT_BORDER_FX_OPTS, ...parsed } : { ...DEFAULT_BORDER_FX_OPTS };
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

function readHeaderSnake() {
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

function createForumAvatarHeadBadge(defsEl, clipId, radiusPx = 10) {
  const src = getHeaderAvatarSrc();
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

export default function ForumBorderFxHost() {
  const [mode, setMode] = useState('off');
  const [headerSnake, setHeaderSnake] = useState(false);
  const [opts, setOpts] = useState(DEFAULT_BORDER_FX_OPTS);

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
    const root = document.documentElement;
    const clearVars = () => {
      [
        '--border-fx-width',
        '--border-fx-dur',
        '--border-fx-dir',
        '--border-fx-bg',
        '--border-fx-filter',
        '--border-fx-cx',
        '--border-fx-cy',
        '--border-fx-noise-url',
      ].forEach((v) => root.style.removeProperty(v));
      root.removeAttribute('data-border-fx-target');
      root.removeAttribute('data-border-fx-anim');
    };

    if (!mode || mode === 'off') {
      root.removeAttribute('data-border-fx');
      clearVars();
      return undefined;
    }

    root.setAttribute('data-border-fx', mode);

    if (mode === 'diffraction') {
      const pal = DIFFRACTION_PALETTES[opts.diffPalette] || DIFFRACTION_PALETTES[0];
      const stops = opts.diffMirror
        ? [...pal.stops, ...[...pal.stops].reverse().slice(1)]
        : pal.stops;
      const dur = Math.max(1.5, 18 / Math.max(0.4, Number(opts.diffSpeed || 1)));
      root.style.setProperty('--border-fx-width', `${opts.diffWidth || 1.5}px`);
      root.style.setProperty('--border-fx-dur', `${dur.toFixed(2)}s`);
      root.style.setProperty('--border-fx-dir', opts.diffReverse ? 'reverse' : 'normal');
      root.style.setProperty('--border-fx-bg', `conic-gradient(from var(--errl-border-angle), ${stops.join(', ')})`);
      root.style.setProperty('--border-fx-filter', opts.diffDiffract ? 'contrast(1.3) saturate(1.4)' : 'none');
      return undefined;
    }

    if (mode === 'jumper') {
      const type = opts.jumpDiffract ? 'repeating-conic-gradient' : 'conic-gradient';
      const base = JUMPER_PALETTES[opts.jumpPalette] || JUMPER_PALETTES.cool;
      const colors = opts.jumpMirror ? `${base}, ${base}` : base;
      const dur = Math.max(1.5, 18 / Math.max(0.4, Number(opts.jumpSpeed || 1)));
      root.style.setProperty('--border-fx-width', `${opts.jumpWidth || 1.5}px`);
      root.style.setProperty('--border-fx-dur', `${dur.toFixed(2)}s`);
      root.style.setProperty('--border-fx-bg', `${type}(from var(--errl-border-angle) at var(--border-fx-cx, 50%) var(--border-fx-cy, 50%), ${colors})`);
      root.style.setProperty('--border-fx-filter', 'none');

      if (opts.jumpEnabled && !prefersReducedMotion()) {
        const ms = Math.max(800, Math.round(Number(opts.jumpIntervalSec || 6) * 1000));
        const id = window.setInterval(() => {
          if (document.hidden) return;
          root.style.setProperty('--border-fx-cx', `${(22 + Math.random() * 56).toFixed(1)}%`);
          root.style.setProperty('--border-fx-cy', `${(22 + Math.random() * 56).toFixed(1)}%`);
        }, ms);
        return () => window.clearInterval(id);
      }
      root.style.setProperty('--border-fx-cx', '50%');
      root.style.setProperty('--border-fx-cy', '50%');
      return undefined;
    }

    if (mode === 'static') {
      const dataUrl = makeNoiseTileDataUrl(opts.staticFreq, opts.staticMono, opts.staticColor);
      const dur = Math.max(0.35, 2.2 - (Number(opts.staticAnimSpeed || 30) / 100) * 1.8);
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
    if (!headerSnake || prefersReducedMotion()) return undefined;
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
    path.setAttribute('stroke-width', String(opts.snakeRailWidth || 1));
    path.setAttribute('opacity', '0.45');
    path.setAttribute('filter', 'url(#errl-hdr-snake-glow)');
    svg.appendChild(path);

    const group = document.createElementNS(SVG_NS, 'g');
    svg.appendChild(group);

    const headsGroup = document.createElementNS(SVG_NS, 'g');
    svg.appendChild(headsGroup);

    let currentCount = Math.max(1, Math.min(100, Math.round(opts.snakeCount || 12)));
    let circles = [];
    const buildCircles = (n) => {
      group.innerHTML = '';
      circles = [];
      for (let i = n - 1; i >= 0; i -= 1) {
        const c = document.createElementNS(SVG_NS, 'circle');
        const r = 3.8 - (i / Math.max(n, 1)) * 2.0;
        c.setAttribute('r', r.toFixed(2));
        c.setAttribute('fill', `hsl(${(i * 18) % 360}, 100%, 62%)`);
        c.setAttribute('opacity', '0.85');
        group.appendChild(c);
        circles.push({ el: c, index: i });
      }
    };
    buildCircles(currentCount);

    const headMode = opts.snakeHead || 'errl';
    const heads = [];
    if (headMode === 'errl') {
      const el = createForumErrlHeadBadge(defs, 9.5);
      headsGroup.appendChild(el);
      heads.push({ el, offsetFrac: 0 });
    } else if (headMode === 'avatar') {
      const el = createForumAvatarHeadBadge(defs, 'errl-hdr-av-clip', 9.5);
      headsGroup.appendChild(el);
      heads.push({ el, offsetFrac: 0 });
    } else if (headMode === 'both') {
      const errlEl = createForumErrlHeadBadge(defs, 9.5);
      const avEl = createForumAvatarHeadBadge(defs, 'errl-hdr-av-clip-both', 9.5);
      headsGroup.appendChild(errlEl);
      headsGroup.appendChild(avEl);
      heads.push({ el: errlEl, offsetFrac: 0 });
      heads.push({ el: avEl, offsetFrac: 0.5 });
    }

    header.appendChild(svg);

    let pathLen = 0;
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
    };
    syncGeom();

    let ro = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(syncGeom);
      ro.observe(header);
    }

    let phase = 0;
    let hyperStart = null;
    let rafId = null;
    const tick = () => {
      if (!document.hidden && pathLen > 0) {
        let effSpeed = Number(opts.snakeSpeed || 0.7);
        if (opts.snakeHyperCycle) {
          if (!hyperStart) hyperStart = Date.now();
          const progress = ((Date.now() - hyperStart) % 60000) / 60000;
          if (progress <= 0.5) {
            const nextCount = 1 + Math.floor(progress * 2 * 99);
            if (nextCount !== currentCount) {
              currentCount = nextCount;
              buildCircles(currentCount);
            }
            effSpeed = 0.3;
          } else {
            if (currentCount !== 100) {
              currentCount = 100;
              buildCircles(100);
            }
            effSpeed = 0.3 + (progress - 0.5) * 2 * 4.7;
          }
        } else if (opts.snakeAutoGrow && currentCount < 100 && Math.random() < 0.04) {
          currentCount += 1;
          buildCircles(currentCount);
        }

        phase = (phase + effSpeed * 1.9) % pathLen;
        const spacing = Math.min(11, (pathLen * 0.4) / Math.max(circles.length, 1));
        const headLead = heads.length > 0 ? 10 : 0;

        for (let k = 0; k < circles.length; k += 1) {
          const item = circles[k];
          let d = (phase - headLead - item.index * spacing) % pathLen;
          if (d < 0) d += pathLen;
          const pt = path.getPointAtLength(d);
          item.el.setAttribute('cx', pt.x.toFixed(1));
          item.el.setAttribute('cy', pt.y.toFixed(1));
        }

        for (let h = 0; h < heads.length; h += 1) {
          const head = heads[h];
          let d = (phase + head.offsetFrac * pathLen) % pathLen;
          if (d < 0) d += pathLen;
          const pt = path.getPointAtLength(d);
          head.el.setAttribute('transform', `translate(${pt.x.toFixed(1)}, ${pt.y.toFixed(1)})`);
        }
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);

    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      if (ro) ro.disconnect();
      if (svg.parentNode) svg.parentNode.removeChild(svg);
    };
  }, [headerSnake, opts.snakeHead, opts.snakeCount, opts.snakeSpeed, opts.snakeRailWidth, opts.snakeAutoGrow, opts.snakeHyperCycle]);

  // Subtle CRT grain veil only when user explicitly chooses Static -> Border + CRT
  if (mode === 'static' && opts.staticTarget === 'border-crt') {
    return <div className="errl-forum-static-crt" aria-hidden="true" />;
  }

  return null;
}
