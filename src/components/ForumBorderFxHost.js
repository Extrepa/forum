'use client';

import { useEffect, useRef, useState } from 'react';

export const FORUM_BORDER_FX_KEY = 'errl_forum_border_fx';
export const FORUM_HEADER_SNAKE_KEY = 'errl_forum_header_snake';
export const FORUM_BORDER_FX_OPTS_KEY = 'errl_forum_border_fx_opts_v1';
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

export const DEFAULT_BORDER_FX_OPTS = {
  // Diffraction
  diffPalette: 0,
  diffWidth: 2,
  diffSpeed: 3,
  diffMirror: false,
  diffDiffract: true,
  diffReverse: false,
  // Gradient Jumper
  jumpPalette: 'cool',
  jumpWidth: 2,
  jumpSpeed: 3,
  jumpMirror: false,
  jumpDiffract: true,
  jumpEnabled: true,
  jumpIntervalSec: 2.5,
  // Static Noise
  staticFreq: 0.65,
  staticWidth: 3,
  staticBrightness: 1.3,
  staticColor: '#ffffff',
  staticMono: true,
  staticAnimated: true,
  staticAnimSpeed: 50,
  // CSS Neon Snake
  cssSnakeWidth: 2,
  cssSnakeSpeed: 3,
  cssSnakeReverse: false,
  // Header SVG Bubble Snake
  snakeHead: 'errl', // 'errl' | 'avatar' | 'both' | 'bubbles'
  snakeCount: 24,
  snakeSpeed: 1.6,
  snakeRailWidth: 2,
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

function createForumErrlHeadBadge(defsEl, radiusPx = 11) {
  const g = document.createElementNS(SVG_NS, 'g');
  const face = document.createElementNS(SVG_NS, 'circle');
  face.setAttribute('r', String(radiusPx));
  face.setAttribute('fill', '#041017');
  face.setAttribute('stroke', '#34e1ff');
  face.setAttribute('stroke-width', '1.8');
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
  mouth.setAttribute('stroke-width', String((1.65 * s).toFixed(2)));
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

/**
 * Global opt-in host for experimental Forum Border FX:
 * - Applies data-border-fx & CSS custom properties on <html> for CSS-only modes.
 * - Mounts one shared SVG turbulence filter when 'static' is active.
 * - Updates --border-fx-cx / --border-fx-cy on :root when 'jumper' is active.
 * - Optionally attaches a single true SVG Bubble Snake (with Errl / Avatar head) to header.site-header.
 */
export default function ForumBorderFxHost() {
  const [mode, setMode] = useState('off');
  const [headerSnake, setHeaderSnake] = useState(false);
  const [opts, setOpts] = useState(DEFAULT_BORDER_FX_OPTS);
  const turbRef = useRef(null);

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

  // Apply data-border-fx attribute & CSS variables on <html> + optional jumper/static timers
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
      ].forEach((v) => root.style.removeProperty(v));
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
      const dur = Math.max(1.2, 16 / Math.max(0.5, Number(opts.diffSpeed || 3)));
      root.style.setProperty('--border-fx-width', `${opts.diffWidth || 2}px`);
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
      const dur = Math.max(1.2, 16 / Math.max(0.5, Number(opts.jumpSpeed || 3)));
      root.style.setProperty('--border-fx-width', `${opts.jumpWidth || 2}px`);
      root.style.setProperty('--border-fx-dur', `${dur.toFixed(2)}s`);
      root.style.setProperty('--border-fx-bg', `${type}(from var(--errl-border-angle) at var(--border-fx-cx, 50%) var(--border-fx-cy, 50%), ${colors})`);
      root.style.setProperty('--border-fx-filter', 'none');

      if (opts.jumpEnabled && !prefersReducedMotion()) {
        const ms = Math.max(600, Math.round(Number(opts.jumpIntervalSec || 2.5) * 1000));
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
      const dur = Math.max(0.25, 5 - (Number(opts.staticAnimSpeed || 50) / 100) * 4.7);
      root.style.setProperty('--border-fx-width', `${opts.staticWidth || 3}px`);
      root.style.setProperty('--border-fx-dur', opts.staticAnimated ? `${dur.toFixed(2)}s` : '0s');
      root.style.setProperty(
        '--border-fx-bg',
        opts.staticAnimated
          ? 'linear-gradient(120deg, #00ffff, #ff00ff, #ffff00, #00ffff)'
          : (opts.staticColor || '#ffffff')
      );
      root.style.setProperty('--border-fx-filter', `url(#errl-forum-static-filter) brightness(${opts.staticBrightness || 1.3})`);

      if (!prefersReducedMotion()) {
        const id = window.setInterval(() => {
          if (document.hidden || !turbRef.current) return;
          turbRef.current.setAttribute('seed', String(Math.floor(Math.random() * 100)));
        }, 110);
        return () => window.clearInterval(id);
      }
      return undefined;
    }

    if (mode === 'snake-css') {
      const dur = Math.max(1.0, 10 / Math.max(0.5, Number(opts.cssSnakeSpeed || 3)));
      root.style.setProperty('--border-fx-width', `${opts.cssSnakeWidth || 2}px`);
      root.style.setProperty('--border-fx-dur', `${dur.toFixed(2)}s`);
      root.style.setProperty('--border-fx-dir', opts.cssSnakeReverse ? 'reverse' : 'normal');
      root.style.setProperty('--border-fx-filter', 'none');
      return undefined;
    }

    return undefined;
  }, [mode, opts]);

  // Optional true SVG Bubble Snake on the single .site-header element (with Errl / Avatar head!)
  useEffect(() => {
    if (!headerSnake || prefersReducedMotion()) return undefined;
    const header = document.querySelector('header.site-header');
    if (!header) return undefined;

    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.classList.add('errl-header-snake-svg');
    svg.setAttribute('aria-hidden', 'true');
    const defs = document.createElementNS(SVG_NS, 'defs');
    defs.innerHTML = `<filter id="errl-hdr-snake-glow"><feGaussianBlur stdDeviation="2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`;
    svg.appendChild(defs);

    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke', '#8b5cf6');
    path.setAttribute('stroke-width', String(opts.snakeRailWidth || 2));
    path.setAttribute('opacity', '0.45');
    path.setAttribute('filter', 'url(#errl-hdr-snake-glow)');
    svg.appendChild(path);

    const group = document.createElementNS(SVG_NS, 'g');
    svg.appendChild(group);

    const headsGroup = document.createElementNS(SVG_NS, 'g');
    svg.appendChild(headsGroup);

    let currentCount = Math.max(1, Math.min(100, Math.round(opts.snakeCount || 24)));
    let circles = [];
    const buildCircles = (n) => {
      group.innerHTML = '';
      circles = [];
      for (let i = n - 1; i >= 0; i -= 1) {
        const c = document.createElementNS(SVG_NS, 'circle');
        const r = 4.2 - (i / Math.max(n, 1)) * 2.2;
        c.setAttribute('r', r.toFixed(2));
        c.setAttribute('fill', `hsl(${(i * 15) % 360}, 100%, 62%)`);
        c.setAttribute('opacity', '0.85');
        group.appendChild(c);
        circles.push({ el: c, index: i });
      }
    };
    buildCircles(currentCount);

    const headMode = opts.snakeHead || 'errl';
    const heads = [];
    if (headMode === 'errl') {
      const el = createForumErrlHeadBadge(defs, 10);
      headsGroup.appendChild(el);
      heads.push({ el, offsetFrac: 0 });
    } else if (headMode === 'avatar') {
      const el = createForumAvatarHeadBadge(defs, 'errl-hdr-av-clip', 10);
      headsGroup.appendChild(el);
      heads.push({ el, offsetFrac: 0 });
    } else if (headMode === 'both') {
      const errlEl = createForumErrlHeadBadge(defs, 10);
      const avEl = createForumAvatarHeadBadge(defs, 'errl-hdr-av-clip-both', 10);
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
      svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
      const radius = parseFloat(window.getComputedStyle(header).borderTopLeftRadius) || 18;
      path.setAttribute('d', buildRoundedRectPath(w, h, 3, radius));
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
        let effSpeed = Number(opts.snakeSpeed || 1.6);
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

        phase = (phase + effSpeed * 2.1) % pathLen;
        const spacing = Math.min(12, (pathLen * 0.42) / Math.max(circles.length, 1));
        const headLead = heads.length > 0 ? 11 : 0;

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

  if (mode !== 'static') return null;

  return (
    <svg
      width="0"
      height="0"
      aria-hidden="true"
      style={{ position: 'fixed', width: 0, height: 0, pointerEvents: 'none' }}
    >
      <defs>
        <filter id="errl-forum-static-filter">
          <feTurbulence
            ref={turbRef}
            type="fractalNoise"
            baseFrequency={String(opts.staticFreq || 0.65)}
            numOctaves="2"
            seed="1"
          />
          {opts.staticMono ? <feColorMatrix type="saturate" values="0" /> : null}
        </filter>
      </defs>
    </svg>
  );
}
