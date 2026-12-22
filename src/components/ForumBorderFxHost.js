'use client';

import { useEffect, useRef, useState } from 'react';

export const FORUM_BORDER_FX_KEY = 'errl_forum_border_fx';
export const FORUM_HEADER_SNAKE_KEY = 'errl_forum_header_snake';
export const BORDER_FX_EVENT = 'errl:border-fx-changed';

const VALID_MODES = new Set(['off', 'diffraction', 'jumper', 'static', 'snake-css']);
const SVG_NS = 'http://www.w3.org/2000/svg';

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

/**
 * Global opt-in host for experimental Forum Border FX:
 * - Applies data-border-fx on <html> for CSS-only modes (diffraction, jumper, static, snake-css).
 * - Mounts one shared SVG turbulence filter when 'static' is active.
 * - Updates shared CSS custom properties (--border-fx-cx / --border-fx-cy) when 'jumper' is active.
 * - Optionally attaches a single true SVG Bubble Snake overlay to header.site-header.
 */
export default function ForumBorderFxHost() {
  const [mode, setMode] = useState('off');
  const [headerSnake, setHeaderSnake] = useState(false);
  const turbRef = useRef(null);

  useEffect(() => {
    const sync = () => {
      setMode(readBorderFx());
      setHeaderSnake(readHeaderSnake());
    };
    sync();
    window.addEventListener(BORDER_FX_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(BORDER_FX_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  // Apply data-border-fx attribute on <html> + optional jumper/static timers
  useEffect(() => {
    const root = document.documentElement;
    if (mode && mode !== 'off') {
      root.setAttribute('data-border-fx', mode);
    } else {
      root.removeAttribute('data-border-fx');
      root.style.removeProperty('--border-fx-cx');
      root.style.removeProperty('--border-fx-cy');
    }

    if (mode === 'jumper' && !prefersReducedMotion()) {
      const id = window.setInterval(() => {
        if (document.hidden) return;
        const cx = (22 + Math.random() * 56).toFixed(1) + '%';
        const cy = (22 + Math.random() * 56).toFixed(1) + '%';
        root.style.setProperty('--border-fx-cx', cx);
        root.style.setProperty('--border-fx-cy', cy);
      }, 2400);
      return () => window.clearInterval(id);
    }

    if (mode === 'static' && !prefersReducedMotion()) {
      const id = window.setInterval(() => {
        if (document.hidden || !turbRef.current) return;
        turbRef.current.setAttribute('seed', String(Math.floor(Math.random() * 100)));
      }, 110);
      return () => window.clearInterval(id);
    }

    return undefined;
  }, [mode]);

  // Optional true SVG Bubble Snake on the single .site-header element
  useEffect(() => {
    if (!headerSnake || prefersReducedMotion()) return undefined;
    const header = document.querySelector('header.site-header');
    if (!header) return undefined;

    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.classList.add('errl-header-snake-svg');
    svg.setAttribute('aria-hidden', 'true');
    svg.innerHTML = `<defs><filter id="errl-hdr-snake-glow"><feGaussianBlur stdDeviation="2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>`;

    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke', '#8b5cf6');
    path.setAttribute('stroke-width', '1.8');
    path.setAttribute('opacity', '0.45');
    path.setAttribute('filter', 'url(#errl-hdr-snake-glow)');
    svg.appendChild(path);

    const group = document.createElementNS(SVG_NS, 'g');
    const count = 24;
    const circles = [];
    for (let i = count - 1; i >= 0; i -= 1) {
      const c = document.createElementNS(SVG_NS, 'circle');
      const r = 4.2 - (i / count) * 2.2;
      c.setAttribute('r', r.toFixed(2));
      c.setAttribute('fill', `hsl(${(i * 15) % 360}, 100%, 62%)`);
      c.setAttribute('opacity', '0.85');
      group.appendChild(c);
      circles.push({ el: c, index: i });
    }
    svg.appendChild(group);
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
    let rafId = null;
    const tick = () => {
      if (!document.hidden && pathLen > 0) {
        phase = (phase + 3.2) % pathLen;
        const spacing = Math.min(12, (pathLen * 0.35) / count);
        for (let k = 0; k < circles.length; k += 1) {
          const item = circles[k];
          let d = (phase - item.index * spacing) % pathLen;
          if (d < 0) d += pathLen;
          const pt = path.getPointAtLength(d);
          item.el.setAttribute('cx', pt.x.toFixed(1));
          item.el.setAttribute('cy', pt.y.toFixed(1));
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
  }, [headerSnake]);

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
            baseFrequency="0.65"
            numOctaves="2"
            seed="1"
          />
          <feColorMatrix type="saturate" values="0" />
        </filter>
      </defs>
    </svg>
  );
}
