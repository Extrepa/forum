'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { detectProviderFromUrl, safeEmbedFromUrl } from '../../lib/embeds';
import { getSongProviderMeta } from '../../lib/songProviders';
import {
  BOOMBOX_WAVE_EVENT,
  BOOMBOX_WAVE_KEY,
  BOOMBOX_WAVE_OPTS_KEY,
  DEFAULT_WAVE_OPTS,
  loadBoomboxState,
  readBoomboxWavePrefs,
  saveBoomboxState,
} from './storage';
import { STYLE_PREVIEW_EVENT, getStylePreview } from '../../lib/stylePreviewBus';
import { MobileSliderLockGroup } from '../MobileSliderGuard';
import './BoomboxWidget.css';

const DEFAULT_STATE = {
  pos: { x: 16, y: 120 },
  minimized: false,
  queue: [],
  activeIndex: 0,
};

function getWaveY(type, val, amp) {
  if (type === 'sine') return Math.sin(val) * amp;
  if (type === 'triangle') return (2 / Math.PI) * Math.asin(Math.sin(val)) * amp;
  if (type === 'square') return Math.sign(Math.sin(val)) * amp;
  if (type === 'sawtooth') {
    const t = Math.tan(val / 2);
    if (Math.abs(t) < 1e-4) return 0;
    return (-2 / Math.PI) * Math.atan(1.0 / t) * amp;
  }
  if (type === 'noise') return (Math.random() - 0.5) * 2 * amp;
  return Math.sin(val) * amp;
}

function clamp(n, min, max) {
  return Math.max(min, Math.min(max, n));
}

/** Parse URL into track using forum's embeds.js; returns { id, provider, sourceUrl, embedUrl, addedAt } or null. */
function parseTrackUrl(input) {
  const trimmed = (input || '').trim();
  if (!trimmed) return null;
  const provider = detectProviderFromUrl(trimmed);
  if (!provider) return null;
  const embed = safeEmbedFromUrl(provider, trimmed, 'auto', false);
  if (!embed || !embed.src) return null;
  return {
    id: (typeof crypto !== 'undefined' && crypto?.randomUUID?.()) ?? String(Date.now()),
    provider: provider === 'youtube-music' ? 'youtube' : provider,
    sourceUrl: trimmed,
    embedUrl: embed.src,
    addedAt: Date.now(),
  };
}

export default function BoomboxWidget() {
  const panelRef = useRef(null);
  const innerPanelRef = useRef(null);
  const waveSvgRef = useRef(null);
  const wavePathRef = useRef(null);
  const micRef = useRef({ active: false, ctx: null, analyser: null, stream: null, data: null });
  const dragRef = useRef({
    dragging: false,
    pointerId: null,
    startX: 0,
    startY: 0,
    startPosX: 0,
    startPosY: 0,
  });

  const [state, setState] = useState(DEFAULT_STATE);
  const [input, setInput] = useState('');
  const [error, setError] = useState(null);
  const [waveEnabled, setWaveEnabled] = useState(false);
  const [waveTuneOpen, setWaveTuneOpen] = useState(false);
  const [waveOpts, setWaveOpts] = useState(DEFAULT_WAVE_OPTS);
  const [micActive, setMicActive] = useState(false);
  const waveOptsRef = useRef(DEFAULT_WAVE_OPTS);

  useEffect(() => {
    waveOptsRef.current = waveOpts;
  }, [waveOpts]);

  useEffect(() => {
    const syncWave = () => {
      const next = readBoomboxWavePrefs();
      const preview = getStylePreview();
      const globalAudioOn =
        typeof document !== 'undefined' &&
        document.documentElement.getAttribute('data-border-fx') === 'audio' &&
        document.documentElement.getAttribute('data-bfx-boombox') === '1';
      const localEnabled =
        preview?.boomboxWaveEnabled !== undefined ? Boolean(preview.boomboxWaveEnabled) : next.enabled;
      setWaveEnabled(Boolean(localEnabled || globalAudioOn));
      setWaveOpts(
        preview?.boomboxWaveOpts ? { ...DEFAULT_WAVE_OPTS, ...preview.boomboxWaveOpts } : next.opts
      );
    };
    syncWave();
    window.addEventListener(BOOMBOX_WAVE_EVENT, syncWave);
    window.addEventListener('errl:border-fx-changed', syncWave);
    window.addEventListener(STYLE_PREVIEW_EVENT, syncWave);
    window.addEventListener('storage', syncWave);
    return () => {
      window.removeEventListener(BOOMBOX_WAVE_EVENT, syncWave);
      window.removeEventListener('errl:border-fx-changed', syncWave);
      window.removeEventListener(STYLE_PREVIEW_EVENT, syncWave);
      window.removeEventListener('storage', syncWave);
    };
  }, []);

  const patchWaveOpts = (patch) => {
    setWaveOpts((prev) => {
      const next = { ...prev, ...patch };
      try {
        window.localStorage.setItem(BOOMBOX_WAVE_OPTS_KEY, JSON.stringify(next));
        window.dispatchEvent(new Event(BOOMBOX_WAVE_EVENT));
      } catch {}
      return next;
    });
  };

  const stopMic = () => {
    const m = micRef.current;
    m.active = false;
    if (m.stream) {
      try { m.stream.getTracks().forEach((t) => t.stop()); } catch {}
      m.stream = null;
    }
    if (m.ctx) {
      try { m.ctx.close(); } catch {}
      m.ctx = null;
    }
    m.analyser = null;
    m.data = null;
    setMicActive(false);
  };

  const toggleWave = () => {
    setWaveEnabled((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(BOOMBOX_WAVE_KEY, next ? '1' : '0');
        window.dispatchEvent(new Event(BOOMBOX_WAVE_EVENT));
      } catch {}
      if (!next) stopMic();
      return next;
    });
  };

  const toggleMic = async () => {
    if (micRef.current.active) {
      stopMic();
      return;
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setError('Microphone API unavailable in this browser.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const AudioContextCtor = window.AudioContext || window.webkitAudioContext;
      const ctx = new AudioContextCtor();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      const source = ctx.createMediaStreamSource(stream);
      source.connect(analyser);
      micRef.current = {
        active: true,
        ctx,
        analyser,
        stream,
        data: new Uint8Array(analyser.frequencyBinCount),
      };
      setMicActive(true);
      setError(null);
    } catch {
      setError('Mic permission declined — using simulated wave.');
      stopMic();
    }
  };

  useEffect(() => () => stopMic(), []);

  useEffect(() => {
    if (!waveEnabled || state.minimized) return undefined;
    if (typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return undefined;
    }
    const box = innerPanelRef.current;
    const svg = waveSvgRef.current;
    const path = wavePathRef.current;
    if (!box || !svg || !path) return undefined;

    let boxW = box.clientWidth;
    let boxH = box.clientHeight;
    let boxR = parseFloat(window.getComputedStyle(box).borderTopLeftRadius) || 18;
    let pts = [];
    let dists = [];
    let totalDist = 0;

    const rebuildPerimeter = () => {
      pts = [];
      dists = [0];
      totalDist = 0;
      if (boxW <= 20 || boxH <= 20) return;

      const pX = 0;
      const pY = 0;
      const pW = Math.max(12, boxW);
      const pH = Math.max(12, boxH);
      const effR = Math.max(0, Math.min(boxR, pW / 2, pH / 2));
      const step = 9;

      for (let x = pX + effR; x <= pX + pW - effR; x += step) pts.push({ x, y: pY, nx: 0, ny: -1, c: false });
      const trC = { x: pX + pW - effR, y: pY + effR };
      for (let a = -90; a <= 0; a += 18) {
        const rad = (a * Math.PI) / 180;
        pts.push({ x: trC.x + effR * Math.cos(rad), y: trC.y + effR * Math.sin(rad), nx: Math.cos(rad), ny: Math.sin(rad), c: true });
      }
      for (let y = pY + effR; y <= pY + pH - effR; y += step) pts.push({ x: pX + pW, y, nx: 1, ny: 0, c: false });
      const brC = { x: pX + pW - effR, y: pY + pH - effR };
      for (let a = 0; a <= 90; a += 18) {
        const rad = (a * Math.PI) / 180;
        pts.push({ x: brC.x + effR * Math.cos(rad), y: brC.y + effR * Math.sin(rad), nx: Math.cos(rad), ny: Math.sin(rad), c: true });
      }
      for (let x = pX + pW - effR; x >= pX + effR; x -= step) pts.push({ x, y: pY + pH, nx: 0, ny: 1, c: false });
      const blC = { x: pX + effR, y: pY + pH - effR };
      for (let a = 90; a <= 180; a += 18) {
        const rad = (a * Math.PI) / 180;
        pts.push({ x: blC.x + effR * Math.cos(rad), y: blC.y + effR * Math.sin(rad), nx: Math.cos(rad), ny: Math.sin(rad), c: true });
      }
      for (let y = pY + pH - effR; y >= pY + effR; y -= step) pts.push({ x: pX, y, nx: -1, ny: 0, c: false });
      const tlC = { x: pX + effR, y: pY + effR };
      for (let a = 180; a < 270; a += 18) {
        const rad = (a * Math.PI) / 180;
        pts.push({ x: tlC.x + effR * Math.cos(rad), y: tlC.y + effR * Math.sin(rad), nx: Math.cos(rad), ny: Math.sin(rad), c: true });
      }

      for (let i = 1; i < pts.length; i += 1) {
        totalDist += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
        dists.push(totalDist);
      }
    };

    const syncGeom = () => {
      boxW = box.clientWidth;
      boxH = box.clientHeight;
      boxR = parseFloat(window.getComputedStyle(box).borderTopLeftRadius) || 18;
      if (boxW > 20 && boxH > 20) {
        const pad = 16;
        svg.setAttribute('viewBox', `${-pad} ${-pad} ${boxW + pad * 2} ${boxH + pad * 2}`);
      }
      rebuildPerimeter();
    };
    syncGeom();

    let ro = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(syncGeom);
      ro.observe(box);
    }

    let time = 0;
    let rafId = null;
    let lastDrawAt = 0;
    const FRAME_MIN_MS = 33; // ~30fps cap for smooth low-CPU wave border

    const stopLoop = () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    };

    const tick = (now) => {
      rafId = null;
      if (document.hidden) return;
      if (now - lastDrawAt >= FRAME_MIN_MS && pts.length > 1) {
        lastDrawAt = now;
        const opts = waveOptsRef.current;
        const band = opts.band || 'mid';
        time += band === 'bass' ? 0.08 : band === 'treble' ? 0.3 : 0.18;

        let amp = band === 'bass' ? 3.8 : band === 'treble' ? 2.0 : 2.6;
        const m = micRef.current;
        if (m.active && m.analyser && m.data) {
          m.analyser.getByteFrequencyData(m.data);
          let sum = 0;
          for (let i = 0; i < m.data.length; i += 1) sum += m.data[i];
          amp = Math.max(0.8, (sum / m.data.length / 255) * 9.5);
        } else {
          amp += Math.sin(time * 0.65) * 0.9 + (band === 'treble' ? Math.random() * 1.4 : 0);
        }
        amp = Math.min(9.5, amp * Number(opts.gain || 1));

        const baseFreq = band === 'bass' ? 0.035 : band === 'treble' ? 0.14 : 0.075;
        const rawFreq = baseFreq * Number(opts.freq || 1);
        const cycles = Math.max(1, Math.round((totalDist * rawFreq) / (2 * Math.PI)));
        const adjFreq = (cycles * 2 * Math.PI) / Math.max(1, totalDist);

        let d = '';
        for (let i = 0; i < pts.length; i += 1) {
          const localAmp = !opts.pulseCorners && pts[i].c ? 0 : amp;
          const w = getWaveY(opts.shape || 'sine', dists[i] * adjFreq + time, localAmp);
          const fx = pts[i].x + pts[i].nx * w;
          const fy = pts[i].y + pts[i].ny * w;
          d += i === 0 ? `M ${fx.toFixed(1)},${fy.toFixed(1)} ` : `L ${fx.toFixed(1)},${fy.toFixed(1)} `;
        }
        d += 'Z';
        path.setAttribute('d', d);
      }
      rafId = requestAnimationFrame(tick);
    };

    const startLoop = () => {
      if (rafId === null && !document.hidden) {
        rafId = requestAnimationFrame(tick);
      }
    };

    const onVisibility = () => {
      if (document.hidden) stopLoop();
      else {
        lastDrawAt = 0;
        startLoop();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    startLoop();

    return () => {
      stopLoop();
      document.removeEventListener('visibilitychange', onVisibility);
      if (ro) ro.disconnect();
    };
  }, [waveEnabled, state.minimized]);

  useEffect(() => {
    const saved = loadBoomboxState();
    if (saved && typeof saved === 'object') {
      const queue = Array.isArray(saved.queue) ? saved.queue.filter(t => t && t.embedUrl && t.provider) : [];
      const activeIndex = Math.max(0, Math.min(Number(saved.activeIndex) || 0, Math.max(0, queue.length - 1)));
      setState({
        pos: { x: Number(saved.pos?.x) || DEFAULT_STATE.pos.x, y: Number(saved.pos?.y) || DEFAULT_STATE.pos.y },
        minimized: Boolean(saved.minimized),
        queue,
        activeIndex,
      });
    }
  }, []);

  useEffect(() => {
    saveBoomboxState(state);
  }, [state]);

  useEffect(() => {
    function onResize() {
      const el = panelRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const maxX = window.innerWidth - rect.width - 8;
      const maxY = window.innerHeight - rect.height - 8;
      setState((s) => ({
        ...s,
        pos: {
          x: clamp(s.pos.x, 8, Math.max(8, maxX)),
          y: clamp(s.pos.y, 8, Math.max(8, maxY)),
        },
      }));
    }
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const activeTrack = useMemo(
    () => state.queue[state.activeIndex] || null,
    [state.queue, state.activeIndex]
  );

  function addTrackFromInput() {
    setError(null);
    const track = parseTrackUrl(input);
    if (!track) {
      setError("That link doesn't look like YouTube, SoundCloud, or Spotify (yet).");
      return;
    }
    setState((s) => ({
      ...s,
      queue: [...s.queue, track],
      activeIndex: s.queue.length === 0 ? 0 : s.activeIndex,
    }));
    setInput('');
  }

  function removeTrack(idx) {
    setState((s) => {
      const nextQueue = s.queue.filter((_, i) => i !== idx);
      let nextActive = s.activeIndex;
      if (idx < s.activeIndex) nextActive = Math.max(0, s.activeIndex - 1);
      if (idx === s.activeIndex) nextActive = Math.min(nextQueue.length - 1, s.activeIndex);
      if (nextQueue.length === 0) nextActive = 0;
      return { ...s, queue: nextQueue, activeIndex: nextActive };
    });
  }

  function setActive(idx) {
    setState((s) => ({
      ...s,
      activeIndex: clamp(idx, 0, Math.max(0, s.queue.length - 1)),
    }));
  }

  function toggleMin() {
    setState((s) => ({ ...s, minimized: !s.minimized }));
  }

  function onPointerDown(e) {
    if (e.button !== 0 && e.pointerType !== 'touch') return;
    if (!panelRef.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current.dragging = true;
    dragRef.current.pointerId = e.pointerId;
    dragRef.current.startX = e.clientX;
    dragRef.current.startY = e.clientY;
    dragRef.current.startPosX = state.pos.x;
    dragRef.current.startPosY = state.pos.y;
  }

  function onPointerMove(e) {
    if (!dragRef.current.dragging || dragRef.current.pointerId !== e.pointerId) return;
    if (!panelRef.current) return;
    const rect = panelRef.current.getBoundingClientRect();
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    const nextX = dragRef.current.startPosX + dx;
    const nextY = dragRef.current.startPosY + dy;
    const maxX = window.innerWidth - rect.width - 8;
    const maxY = window.innerHeight - rect.height - 8;
    setState((s) => ({
      ...s,
      pos: {
        x: clamp(nextX, 8, Math.max(8, maxX)),
        y: clamp(nextY, 8, Math.max(8, maxY)),
      },
    }));
  }

  function onPointerUp(e) {
    if (dragRef.current.pointerId !== e.pointerId) return;
    dragRef.current.dragging = false;
    dragRef.current.pointerId = null;
  }

  const providerLabel = (track) =>
    track ? (getSongProviderMeta(track.provider).label || '') : '';

  return (
    <div
      ref={panelRef}
      className={`errl-boombox ${state.minimized ? 'errl-boombox--minimized' : ''}`}
      style={{ left: state.pos.x, top: state.pos.y }}
      aria-label="Errl Boombox"
    >
      <div
        ref={innerPanelRef}
        className={`errl-boombox__panel neon-outline-card${waveEnabled && !state.minimized ? ' errl-boombox__panel--wave' : ''}`}
      >
        {waveEnabled && !state.minimized && (
          <svg ref={waveSvgRef} className="errl-boombox__wave-svg" aria-hidden="true">
            <defs>
              <linearGradient id="errl-boombox-wave-neon" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#ec4899" />
                <stop offset="50%" stopColor="#8b5cf6" />
                <stop offset="100%" stopColor="#06b6d4" />
              </linearGradient>
              <linearGradient id="errl-boombox-wave-heat" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#ff2a2a" />
                <stop offset="50%" stopColor="#facc15" />
                <stop offset="100%" stopColor="#00f5a0" />
              </linearGradient>
              <linearGradient id="errl-boombox-wave-rainbow" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#ff0055" />
                <stop offset="25%" stopColor="#f5ffb7" />
                <stop offset="50%" stopColor="#00f5a0" />
                <stop offset="75%" stopColor="#34e1ff" />
                <stop offset="100%" stopColor="#ff34f5" />
              </linearGradient>
            </defs>
            <path
              ref={wavePathRef}
              fill="none"
              stroke={
                waveOpts.style === 'neon'
                  ? 'url(#errl-boombox-wave-neon)'
                  : waveOpts.style === 'heat'
                  ? 'url(#errl-boombox-wave-heat)'
                  : waveOpts.style === 'rainbow'
                  ? 'url(#errl-boombox-wave-rainbow)'
                  : waveOpts.color
              }
              strokeWidth={waveOpts.thickness}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        )}
        <div
          className="errl-boombox__dragbar"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
        >
          <div className="errl-boombox__title">
            <span aria-hidden="true">&#x1F50A;</span>
            <span>Errl Boombox</span>
            {activeTrack ? (
              <span className="errl-boombox__title-meta">
                &mdash; {providerLabel(activeTrack)}
              </span>
            ) : (
              <span className="errl-boombox__title-meta errl-boombox__title-meta--idle">
                &mdash; idle drip
              </span>
            )}
          </div>
          <div className="errl-boombox__btns">
            {!state.minimized && (
              <button
                className={`errl-boombox__btn${waveEnabled ? ' errl-boombox__btn--active' : ''}`}
                onClick={toggleWave}
                onPointerDown={(e) => e.stopPropagation()}
                type="button"
                title="Toggle experimental Audio Wave border"
              >
                Wave
              </button>
            )}
            {waveEnabled && !state.minimized && (
              <>
                <button
                  className={`errl-boombox__btn${waveTuneOpen ? ' errl-boombox__btn--active' : ''}`}
                  onClick={() => setWaveTuneOpen((v) => !v)}
                  onPointerDown={(e) => e.stopPropagation()}
                  type="button"
                  title="Tune Wave border controls"
                >
                  Tune
                </button>
                <button
                  className={`errl-boombox__btn${micActive ? ' errl-boombox__btn--active' : ''}`}
                  onClick={toggleMic}
                  onPointerDown={(e) => e.stopPropagation()}
                  type="button"
                  title="Optional: drive Wave border with live microphone"
                >
                  {micActive ? 'Mic On' : 'Mic'}
                </button>
              </>
            )}
            <button
              className="errl-boombox__btn"
              onClick={toggleMin}
              onPointerDown={(e) => e.stopPropagation()}
              type="button"
            >
              {state.minimized ? 'Open' : 'Min'}
            </button>
          </div>
        </div>

        <div className="errl-boombox__body">
          {waveEnabled && waveTuneOpen && (
            <div className="errl-boombox__wave-tune">
              <div className="errl-boombox__wave-row">
                <span>Shape</span>
                <select value={waveOpts.shape} onChange={(e) => patchWaveOpts({ shape: e.target.value })}>
                  <option value="sine">Sine</option>
                  <option value="triangle">Triangle</option>
                  <option value="square">Square</option>
                  <option value="sawtooth">Sawtooth</option>
                  <option value="noise">Noise</option>
                </select>
                <span>Band</span>
                <select value={waveOpts.band} onChange={(e) => patchWaveOpts({ band: e.target.value })}>
                  <option value="bass">Bass</option>
                  <option value="mid">Mid</option>
                  <option value="treble">High</option>
                </select>
              </div>
              <div className="errl-boombox__wave-row">
                <span>Style</span>
                <select value={waveOpts.style} onChange={(e) => patchWaveOpts({ style: e.target.value })}>
                  <option value="neon">Neon</option>
                  <option value="rainbow">Rainbow</option>
                  <option value="heat">Heat</option>
                  <option value="color">Custom</option>
                </select>
                {waveOpts.style === 'color' && (
                  <input type="color" value={waveOpts.color} onChange={(e) => patchWaveOpts({ color: e.target.value })} />
                )}
                <label className="errl-boombox__wave-check">
                  <input type="checkbox" checked={waveOpts.pulseCorners} onChange={(e) => patchWaveOpts({ pulseCorners: e.target.checked })} />
                  <span>Corners</span>
                </label>
              </div>
              <MobileSliderLockGroup label="Wave sliders" compact>
              <label className="errl-boombox__wave-row">
                <span>Gain ({waveOpts.gain})</span>
                <input type="range" min="0.1" max="3" step="0.1" value={waveOpts.gain} onChange={(e) => patchWaveOpts({ gain: Number(e.target.value) })} />
              </label>
              <label className="errl-boombox__wave-row">
                <span>Freq ({waveOpts.freq})</span>
                <input type="range" min="0.1" max="3" step="0.1" value={waveOpts.freq} onChange={(e) => patchWaveOpts({ freq: Number(e.target.value) })} />
              </label>
              <label className="errl-boombox__wave-row">
                <span>Thick ({waveOpts.thickness}px)</span>
                <input type="range" min="1" max="8" step="0.5" value={waveOpts.thickness} onChange={(e) => patchWaveOpts({ thickness: Number(e.target.value) })} />
              </label>
              </MobileSliderLockGroup>
            </div>
          )}
          <div className="errl-boombox__add">
            <input
              className="errl-boombox__input"
              placeholder="Paste a YouTube / SoundCloud / Spotify link..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') addTrackFromInput();
              }}
            />
            <button
              className="errl-boombox__btn"
              onClick={addTrackFromInput}
              type="button"
            >
              Add
            </button>
          </div>

          {error && (
            <div className="errl-boombox__error">&#x26A0;&#xFE0F; {error}</div>
          )}

          <div className="errl-boombox__queue">
            {state.queue.length === 0 ? (
              <div className="errl-boombox__queue-empty">
                Queue is empty. Feed the boombox a link. It hungers.
              </div>
            ) : (
              state.queue.map((t, idx) => (
                <div
                  key={t.id}
                  className={`errl-boombox__track ${idx === state.activeIndex ? 'errl-boombox__track--active' : ''}`}
                >
                  <div
                    className="errl-boombox__trackLeft"
                    role="button"
                    tabIndex={0}
                    onClick={() => setActive(idx)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setActive(idx);
                      }
                    }}
                    aria-label={idx === state.activeIndex ? `Now playing: ${t.title || t.sourceUrl}` : `Play: ${t.title || t.sourceUrl}`}
                  >
                    <div className="errl-boombox__trackName">
                      {t.title || t.sourceUrl}
                    </div>
                    <div className="errl-boombox__trackMeta">
                      {providerLabel(t)}
                      {idx === state.activeIndex ? ' \u2022 Now' : ''}
                    </div>
                  </div>
                  <div className="errl-boombox__trackActions">
                    <button
                      className="errl-boombox__btn"
                      onClick={() => setActive(idx)}
                      type="button"
                    >
                      Play
                    </button>
                    <button
                      className="errl-boombox__btn"
                      onClick={() => removeTrack(idx)}
                      type="button"
                    >
                      &#xD7;
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          {activeTrack && (
            <iframe
              className="errl-boombox__player"
              src={activeTrack.embedUrl}
              allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
              loading="lazy"
              title={`Player - ${providerLabel(activeTrack)}`}
            />
          )}
        </div>
      </div>
    </div>
  );
}
