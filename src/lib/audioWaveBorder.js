/**
 * Shared Safari-safe SVG Audio Wave perimeter engine for forum.errl.wtf.
 * Uses a single ~30fps rAF loop, 16px expanded SVG viewBox so wave crests never clip,
 * optional Web Audio mic reactivity, and automatic pauses on hidden tab, scroll,
 * or prefers-reduced-motion.
 */

const SVG_NS = 'http://www.w3.org/2000/svg';
const CANVAS_PAD = 16;
const FRAME_MIN_MS = 33;

export function getWaveY(type, val, amp) {
  if (type === 'triangle') return (2 / Math.PI) * Math.asin(Math.sin(val)) * amp;
  if (type === 'square') return Math.sign(Math.sin(val)) * amp;
  if (type === 'sawtooth') {
    const t = Math.tan(val / 2);
    if (Math.abs(t) < 1e-4) return 0;
    return (-2 / Math.PI) * Math.atan(1.0 / t) * amp;
  }
  if (type === 'pulse') {
    const s = Math.sin(val);
    return (s > 0.45 ? 1 : -0.35) * amp;
  }
  return Math.sin(val) * amp;
}

function buildPerimeterPoints(w, h, r, step, shapeMode = 'closed') {
  const pts = [];
  const dists = [0];
  let totalDist = 0;
  if (w <= 20 || h <= 20) return { pts, dists, totalDist, closed: shapeMode === 'closed' };

  const effR = Math.max(0, Math.min(r, w / 2, h / 2));

  if (shapeMode === 'bottom') {
    for (let x = 2; x <= w - 2; x += step) {
      pts.push({ x, y: h - 1, nx: 0, ny: 1, c: false });
    }
    if (pts[pts.length - 1]?.x < w - 2) {
      pts.push({ x: w - 2, y: h - 1, nx: 0, ny: 1, c: false });
    }
  } else if (shapeMode === 'drawer-3side') {
    const inset = 3;
    const iw = Math.max(20, w - inset);
    const ih = Math.max(20, h - inset * 2);
    const dr = Math.max(0, Math.min(effR, iw / 2, ih / 2));
    for (let x = 0; x <= iw - dr; x += step) pts.push({ x, y: inset, nx: 0, ny: -1, c: false });
    for (let a = -90; a <= 0; a += 20) {
      const rad = (a * Math.PI) / 180;
      pts.push({ x: iw - dr + dr * Math.cos(rad), y: inset + dr + dr * Math.sin(rad), nx: Math.cos(rad), ny: Math.sin(rad), c: true });
    }
    for (let y = inset + dr; y <= inset + ih - dr; y += step) pts.push({ x: iw, y, nx: 1, ny: 0, c: false });
    for (let a = 0; a <= 90; a += 20) {
      const rad = (a * Math.PI) / 180;
      pts.push({ x: iw - dr + dr * Math.cos(rad), y: inset + ih - dr + dr * Math.sin(rad), nx: Math.cos(rad), ny: Math.sin(rad), c: true });
    }
    for (let x = iw - dr; x >= 0; x -= step) pts.push({ x, y: inset + ih, nx: 0, ny: 1, c: false });
  } else {
    for (let x = effR; x <= w - effR; x += step) pts.push({ x, y: 0, nx: 0, ny: -1, c: false });
    const trC = { x: w - effR, y: effR };
    for (let a = -90; a <= 0; a += 20) {
      const rad = (a * Math.PI) / 180;
      pts.push({ x: trC.x + effR * Math.cos(rad), y: trC.y + effR * Math.sin(rad), nx: Math.cos(rad), ny: Math.sin(rad), c: true });
    }
    for (let y = effR; y <= h - effR; y += step) pts.push({ x: w, y, nx: 1, ny: 0, c: false });
    const brC = { x: w - effR, y: h - effR };
    for (let a = 0; a <= 90; a += 20) {
      const rad = (a * Math.PI) / 180;
      pts.push({ x: brC.x + effR * Math.cos(rad), y: brC.y + effR * Math.sin(rad), nx: Math.cos(rad), ny: Math.sin(rad), c: true });
    }
    for (let x = w - effR; x >= effR; x -= step) pts.push({ x, y: h, nx: 0, ny: 1, c: false });
    const blC = { x: effR, y: h - effR };
    for (let a = 90; a <= 180; a += 20) {
      const rad = (a * Math.PI) / 180;
      pts.push({ x: blC.x + effR * Math.cos(rad), y: blC.y + effR * Math.sin(rad), nx: Math.cos(rad), ny: Math.sin(rad), c: true });
    }
    for (let y = h - effR; y >= effR; y -= step) pts.push({ x: 0, y, nx: -1, ny: 0, c: false });
    const tlC = { x: effR, y: effR };
    for (let a = 180; a < 270; a += 20) {
      const rad = (a * Math.PI) / 180;
      pts.push({ x: tlC.x + effR * Math.cos(rad), y: tlC.y + effR * Math.sin(rad), nx: Math.cos(rad), ny: Math.sin(rad), c: true });
    }
  }

  for (let i = 1; i < pts.length; i += 1) {
    totalDist += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    dists.push(totalDist);
  }
  return { pts, dists, totalDist, closed: shapeMode === 'closed' };
}

const GRADIENT_STOPS = {
  rainbow: [
    ['0%', '#34e1ff'],
    ['33%', '#ff34f5'],
    ['66%', '#f5ffb7'],
    ['100%', '#00f5a0'],
  ],
  neon: [
    ['0%', '#00f5d4'],
    ['50%', '#818cf8'],
    ['100%', '#ff2e97'],
  ],
  heat: [
    ['0%', '#f97316'],
    ['50%', '#ef4444'],
    ['100%', '#fbbf24'],
  ],
};

function getStrokeColor(style, gradId, customColor) {
  if (style === 'cyan') return '#34e1ff';
  if (style === 'magenta') return '#ff34f5';
  if (style === 'color') return customColor || '#ec4899';
  return `url(#${gradId})`;
}

let uidCounter = 1;

export function createAudioWaveController({ getTargetElements, getOpts, onEnergyChange }) {
  const isCompact = Boolean(
    typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(max-width: 640px), (pointer: coarse)').matches,
  );
  const step = isCompact ? 14 : 10;

  const entries = new Map();
  let rafId = null;
  let scrollResumeTimerId = null;
  let isScrolling = false;
  let lastDrawAt = 0;
  let time = 0;
  let destroyed = false;

  const mic = { active: false, ctx: null, analyser: null, stream: null, data: null };

  const stopMic = () => {
    try {
      if (mic.stream) mic.stream.getTracks().forEach((tr) => tr.stop());
      if (mic.ctx) mic.ctx.close().catch(() => {});
    } catch {
      // ignore
    }
    mic.active = false;
    mic.ctx = null;
    mic.analyser = null;
    mic.stream = null;
    mic.data = null;
  };

  const toggleMic = async () => {
    if (mic.active) {
      stopMic();
      return { active: false, error: null };
    }
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      return { active: false, error: 'Mic API unavailable — using ambient wave.' };
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const AudioContextCtor = window.AudioContext || window.webkitAudioContext;
      const ctx = new AudioContextCtor();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      const source = ctx.createMediaStreamSource(stream);
      source.connect(analyser);
      mic.active = true;
      mic.ctx = ctx;
      mic.analyser = analyser;
      mic.stream = stream;
      mic.data = new Uint8Array(analyser.frequencyBinCount);
      return { active: true, error: null };
    } catch {
      stopMic();
      return { active: false, error: 'Mic declined — using ambient wave.' };
    }
  };

  const getShapeModeForTarget = (el) => {
    if (el?.classList?.contains('site-header')) {
      return typeof window !== 'undefined' && window.innerWidth > 640 ? 'closed' : 'bottom';
    }
    if (el?.classList?.contains('errl-header')) return 'bottom';
    if (el?.classList?.contains('mobile-nav-drawer__sheet') || el?.classList?.contains('errl-browse-drawer__sheet')) return 'drawer-3side';
    return 'closed';
  };

  const getInsetForTarget = (el) => {
    if (el?.classList?.contains('errl-bg-border-frame') || el?.classList?.contains('errl-portal-bg-border-frame')) return 6;
    return 0;
  };

  const measureEntry = (entry) => {
    const el = entry.el;
    const nextShapeMode = getShapeModeForTarget(el);
    if (nextShapeMode !== entry.shapeMode) {
      entry.shapeMode = nextShapeMode;
      entry.inset = nextShapeMode === 'closed' ? getInsetForTarget(el) : 0;
      const nextSvgClass = nextShapeMode === 'bottom'
        ? 'errl-audio-wave-svg errl-audio-wave-svg--header'
        : nextShapeMode === 'drawer-3side' || entry.inset > 0
          ? 'errl-audio-wave-svg errl-audio-wave-svg--inset'
          : 'errl-audio-wave-svg';
      entry.svg.setAttribute('class', nextSvgClass);
    }
    const w = el.clientWidth;
    const h = el.clientHeight;
    const r = parseFloat(window.getComputedStyle(el).borderTopLeftRadius) || 0;
    entry.w = w;
    entry.h = h;
    if (entry.shapeMode === 'bottom') {
      if (w > 20 && h > 20) entry.svg.setAttribute('viewBox', `0 0 ${w} ${h + CANVAS_PAD}`);
      entry.geom = buildPerimeterPoints(w, h, 0, step, 'bottom');
    } else if (entry.shapeMode === 'drawer-3side') {
      if (w > 20 && h > 20) entry.svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
      entry.geom = buildPerimeterPoints(w, h, r, step, 'drawer-3side');
    } else if (entry.inset > 0) {
      const iw = Math.max(20, w - entry.inset * 2);
      const ih = Math.max(20, h - entry.inset * 2);
      if (w > 20 && h > 20) {
        entry.svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
      }
      entry.geom = buildPerimeterPoints(iw, ih, Math.max(0, r - entry.inset * 0.5), step, 'closed');
    } else {
      if (w > 20 && h > 20) {
        entry.svg.setAttribute('viewBox', `${-CANVAS_PAD} ${-CANVAS_PAD} ${w + CANVAS_PAD * 2} ${h + CANVAS_PAD * 2}`);
      }
      entry.geom = buildPerimeterPoints(w, h, r, step, 'closed');
    }
  };

  const createEntry = (el) => {
    const shapeMode = getShapeModeForTarget(el);
    const inset = shapeMode === 'closed' ? getInsetForTarget(el) : 0;
    const gradId = `errl-aw-grad-${uidCounter++}`;
    const svg = document.createElementNS(SVG_NS, 'svg');
    const svgClass = shapeMode === 'bottom'
      ? 'errl-audio-wave-svg errl-audio-wave-svg--header'
      : shapeMode === 'drawer-3side' || inset > 0
        ? 'errl-audio-wave-svg errl-audio-wave-svg--inset'
        : 'errl-audio-wave-svg';
    svg.setAttribute('class', svgClass);
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');

    const defs = document.createElementNS(SVG_NS, 'defs');
    const grad = document.createElementNS(SVG_NS, 'linearGradient');
    grad.setAttribute('id', gradId);
    grad.setAttribute('x1', '0%');
    grad.setAttribute('y1', '0%');
    grad.setAttribute('x2', '100%');
    grad.setAttribute('y2', '100%');
    const stops = GRADIENT_STOPS.rainbow;
    for (const [offset, color] of stops) {
      const stop = document.createElementNS(SVG_NS, 'stop');
      stop.setAttribute('offset', offset);
      stop.setAttribute('stop-color', color);
      grad.appendChild(stop);
    }
    defs.appendChild(grad);
    svg.appendChild(defs);

    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke-linejoin', 'round');
    path.setAttribute('stroke-linecap', 'round');
    svg.appendChild(path);

    const entry = { el, svg, path, grad, gradId, gradStyle: 'rainbow', shapeMode, inset, w: 0, h: 0, geom: { pts: [], dists: [], totalDist: 0, closed: true }, ro: null };
    el.appendChild(svg);
    measureEntry(entry);

    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(() => measureEntry(entry));
      ro.observe(el);
      entry.ro = ro;
    }
    return entry;
  };

  const removeEntry = (el, entry) => {
    if (entry.ro) entry.ro.disconnect();
    if (entry.svg.parentNode) entry.svg.parentNode.removeChild(entry.svg);
    entries.delete(el);
  };

  const syncTargets = () => {
    if (destroyed) return;
    const desired = new Set((getTargetElements() || []).filter(Boolean));
    for (const [el, entry] of entries.entries()) {
      if (!desired.has(el) || !el.isConnected) {
        removeEntry(el, entry);
      } else if (!entry.svg.isConnected || !el.contains(entry.svg)) {
        el.appendChild(entry.svg);
        measureEntry(entry);
      }
    }
    for (const el of desired) {
      if (!entries.has(el) && el.isConnected) {
        entries.set(el, createEntry(el));
      }
    }
  };

  const reducedMotion = () =>
    Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  const stopLoop = () => {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  };

  const drawFrame = (opts, energyNorm) => {
    const band = opts.audioBand || 'mid';
    const shape = opts.audioShape || 'sine';
    const style = opts.audioStyle || 'rainbow';
    const gain = Math.max(0.25, Math.min(2.5, Number(opts.audioGain ?? 1)));
    const freqMult = Math.max(0.3, Math.min(2.6, Number(opts.audioFreq ?? 1)));
    const strokeW = Math.max(1, Math.min(5, Number(opts.audioWidth ?? 2)));
    const pulseCorners = opts.audioPulseCorners !== false;
    const baseAmp = (band === 'bass' ? 4.0 : band === 'treble' ? 2.2 : 2.9) * (0.55 + energyNorm * 0.9) * gain;
    const amp = Math.min(11, baseAmp);
    const baseFreq = (band === 'bass' ? 0.032 : band === 'treble' ? 0.12 : 0.068) * freqMult;
    const angle = (time * 32) % 360;
    window.__errlAudioWaveLive = {
      active: !opts.audioPaused,
      time,
      amp,
      freq: baseFreq,
      shape,
      pulseCorners,
    };

    for (const entry of entries.values()) {
      const { pts, dists, totalDist, closed } = entry.geom;
      if (pts.length < 2) continue;
      if (GRADIENT_STOPS[style] && entry.gradStyle !== style) {
        entry.gradStyle = style;
        while (entry.grad.firstChild) entry.grad.removeChild(entry.grad.firstChild);
        for (const [offset, color] of GRADIENT_STOPS[style]) {
          const stop = document.createElementNS(SVG_NS, 'stop');
          stop.setAttribute('offset', offset);
          stop.setAttribute('stop-color', color);
          entry.grad.appendChild(stop);
        }
      }
      entry.path.setAttribute('stroke', getStrokeColor(style, entry.gradId, opts.audioColor));
      entry.path.setAttribute('stroke-width', String(strokeW));
      if (GRADIENT_STOPS[style]) {
        entry.grad.setAttribute('gradientTransform', `rotate(${angle.toFixed(1)} 0.5 0.5)`);
      }
      const cycles = Math.max(1, Math.round((totalDist * baseFreq) / (2 * Math.PI)));
      const adjFreq = (cycles * 2 * Math.PI) / Math.max(1, totalDist);
      const off = entry.inset || 0;
      let d = '';
      for (let i = 0; i < pts.length; i += 1) {
        const localAmp = !pulseCorners && pts[i].c ? 0 : amp;
        const w = getWaveY(shape, dists[i] * adjFreq + time, localAmp);
        const fx = off + pts[i].x + pts[i].nx * w;
        const fy = off + pts[i].y + pts[i].ny * w;
        d += i === 0 ? `M ${fx.toFixed(1)},${fy.toFixed(1)} ` : `L ${fx.toFixed(1)},${fy.toFixed(1)} `;
      }
      entry.path.setAttribute('d', closed === false ? d.trim() : `${d}Z`);
    }
  };

  const tick = (now) => {
    rafId = null;
    if (destroyed || document.hidden || isScrolling) return;
    const opts = getOpts() || {};
    if (opts.audioPaused || reducedMotion()) return;

    if (now - lastDrawAt >= FRAME_MIN_MS) {
      lastDrawAt = now;
      const band = opts.audioBand || 'mid';
      time += band === 'bass' ? 0.08 : band === 'treble' ? 0.28 : 0.16;

      let energyNorm = 0.45 + Math.sin(time * 0.65) * 0.25 + (band === 'treble' ? Math.random() * 0.25 : Math.sin(time * 1.9) * 0.12);
      if (mic.active && mic.analyser && mic.data) {
        mic.analyser.getByteFrequencyData(mic.data);
        let sum = 0;
        for (let i = 0; i < mic.data.length; i += 1) sum += mic.data[i];
        energyNorm = Math.min(1, (sum / mic.data.length / 255) * 2.2);
      }
      energyNorm = Math.max(0.08, Math.min(1, energyNorm));
      if (typeof onEnergyChange === 'function') onEnergyChange(energyNorm);

      syncTargets();
      drawFrame(opts, energyNorm);
    }

    rafId = requestAnimationFrame(tick);
  };

  const startLoop = () => {
    if (destroyed || rafId !== null || document.hidden || isScrolling) return;
    const opts = getOpts() || {};
    if (opts.audioPaused || reducedMotion()) {
      syncTargets();
      drawFrame(opts, 0.35);
      return;
    }
    rafId = requestAnimationFrame(tick);
  };

  const onScroll = () => {
    if (!isScrolling) {
      isScrolling = true;
      stopLoop();
    }
    if (scrollResumeTimerId) window.clearTimeout(scrollResumeTimerId);
    scrollResumeTimerId = window.setTimeout(() => {
      scrollResumeTimerId = null;
      isScrolling = false;
      startLoop();
    }, 140);
  };

  const onVisibility = () => {
    if (document.hidden) stopLoop();
    else {
      lastDrawAt = 0;
      startLoop();
    }
  };

  let dialogObserver = null;
  if (typeof MutationObserver !== 'undefined') {
    dialogObserver = new MutationObserver(() => {
      if (!destroyed) syncTargets();
    });
    dialogObserver.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['open'] });
  }

  window.addEventListener('scroll', onScroll, { passive: true });
  document.addEventListener('visibilitychange', onVisibility);
  syncTargets();
  startLoop();

  return {
    syncTargets,
    refresh() {
      stopLoop();
      syncTargets();
      startLoop();
    },
    toggleMic,
    isMicActive: () => mic.active,
    destroy() {
      destroyed = true;
      stopLoop();
      stopMic();
      window.__errlAudioWaveLive = { active: false, time: 0, amp: 0, freq: 0.068, shape: 'sine', pulseCorners: true };
      if (scrollResumeTimerId) window.clearTimeout(scrollResumeTimerId);
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('visibilitychange', onVisibility);
      if (dialogObserver) dialogObserver.disconnect();
      for (const [el, entry] of entries.entries()) {
        removeEntry(el, entry);
      }
    },
  };
}
