'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

export const OPEN_SPOT_A_BUG_EVENT = 'errl:open-spot-a-bug';
const MAX_ERRORS = 20;

function sanitizeText(raw) {
  return String(raw || '')
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[email]')
    .replace(/\b\+?1?[-.\s]?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}\b/g, '[phone]')
    .replace(/Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi, 'Bearer [redacted]')
    .slice(0, 260);
}

function buildSelector(el) {
  if (!el || el.nodeType !== 1) return '';
  if (el.id) return `#${el.id}`;
  const part = el.getAttribute('data-ui-part');
  if (part) return `${el.tagName.toLowerCase()}[data-ui-part="${part}"]`;
  const classes = typeof el.className === 'string'
    ? el.className.trim().split(/\s+/).filter(Boolean).slice(0, 3)
    : [];
  const cls = classes.length ? `.${classes.join('.')}` : '';
  return `${el.tagName.toLowerCase()}${cls}`;
}

function collectElementInfo(el) {
  const rect = el.getBoundingClientRect();
  const cs = window.getComputedStyle(el);
  return {
    selector: buildSelector(el),
    uiPart: el.getAttribute('data-ui-part') || el.closest('[data-ui-part]')?.getAttribute('data-ui-part') || null,
    bbox: { x: Math.round(rect.left), y: Math.round(rect.top), w: Math.round(rect.width), h: Math.round(rect.height) },
    overflowX: el.scrollWidth > el.clientWidth + 1,
    overflowY: el.scrollHeight > el.clientHeight + 1,
    styles: {
      display: cs.display,
      position: cs.position,
      fontSize: cs.fontSize,
      color: cs.color,
      backgroundColor: cs.backgroundColor,
      borderRadius: cs.borderRadius,
      zIndex: cs.zIndex,
    },
  };
}

function mountForumUiMap() {
  if (document.getElementById('errl-forum-ui-map-layer')) return;
  const layer = document.createElement('div');
  layer.id = 'errl-forum-ui-map-layer';
  layer.setAttribute('aria-hidden', 'true');
  Object.assign(layer.style, {
    position: 'fixed',
    inset: '0',
    pointerEvents: 'none',
    zIndex: '2147483640',
    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
  });
  const banner = document.createElement('div');
  banner.textContent = 'UI MAP (?inspect=1) · Click a badge to copy data-ui-part';
  Object.assign(banner.style, {
    position: 'fixed',
    bottom: '8px',
    left: '50%',
    transform: 'translateX(-50%)',
    background: 'rgba(2, 7, 14, 0.92)',
    color: '#34e1ff',
    border: '1px solid rgba(52, 225, 255, 0.65)',
    borderRadius: '999px',
    padding: '4px 12px',
    fontSize: '11px',
    pointerEvents: 'auto',
  });
  layer.appendChild(banner);
  const COLORS = ['#34e1ff', '#ff34f5', '#00f5a0', '#ffe95c', '#ff9f43', '#a855ff'];
  let idx = 0;
  document.querySelectorAll('[data-ui-part]').forEach((el) => {
    const r = el.getBoundingClientRect();
    if (r.width < 4 || r.height < 4) return;
    const part = el.getAttribute('data-ui-part');
    if (!part) return;
    const color = COLORS[idx++ % COLORS.length];
    const box = document.createElement('div');
    Object.assign(box.style, {
      position: 'fixed',
      left: `${Math.max(0, r.left)}px`,
      top: `${Math.max(0, r.top)}px`,
      width: `${Math.min(window.innerWidth, r.width)}px`,
      height: `${Math.min(window.innerHeight, r.height)}px`,
      outline: `1.5px dashed ${color}`,
      pointerEvents: 'none',
    });
    const badge = document.createElement('button');
    badge.type = 'button';
    badge.textContent = part;
    Object.assign(badge.style, {
      position: 'absolute',
      top: '2px',
      left: '2px',
      background: 'rgba(2, 7, 14, 0.9)',
      color,
      border: `1px solid ${color}`,
      borderRadius: '4px',
      padding: '1px 5px',
      fontSize: '10px',
      pointerEvents: 'auto',
      cursor: 'pointer',
    });
    badge.addEventListener('click', (e) => {
      e.stopPropagation();
      navigator.clipboard?.writeText(part).catch(() => {});
      badge.textContent = `copied: ${part}`;
      window.setTimeout(() => { badge.textContent = part; }, 900);
    });
    box.appendChild(badge);
    layer.appendChild(box);
  });
  document.body.appendChild(layer);
}

function unmountForumUiMap() {
  document.getElementById('errl-forum-ui-map-layer')?.remove();
}

export default function SpotABugTool({ role = null }) {
  const dialogRef = useRef(null);
  const errorsRef = useRef([]);
  const [note, setNote] = useState('');
  const [picked, setPicked] = useState(null);
  const [screenshot, setScreenshot] = useState(null);
  const [statusMsg, setStatusMsg] = useState('');
  const [uiMapOn, setUiMapOn] = useState(false);
  const [reportText, setReportText] = useState('');
  const [copyLabel, setCopyLabel] = useState('Copy Report');
  const [showUiMap, setShowUiMap] = useState(false);

  useEffect(() => {
    try {
      const q = new URLSearchParams(window.location.search);
      const r = String(role || '').toLowerCase();
      setShowUiMap(q.get('debug') === '1' || q.get('inspect') === '1' || r === 'admin' || r === 'drip_nomad');
    } catch {
      setShowUiMap(false);
    }
  }, [role]);

  const isAllowed = useCallback(() => true, []);

  const buildReport = useCallback((nextPicked = picked, nextNote = note) => {
    if (typeof window === 'undefined') return '';
    const root = document.documentElement;
    const mode = root.getAttribute('data-ui-color-mode') || '0';
    const bfx = root.getAttribute('data-border-fx') || 'off';
    const targets = ['header', 'cards', 'drawer', 'divider', 'background', 'boombox']
      .filter((k) => root.getAttribute(`data-bfx-${k}`) === '1')
      .join(', ') || 'none';
    const lines = [
      '## Spot-a-Bug Report — forum.errl.wtf (Forum)',
      '',
      `- **Route:** \`${window.location.pathname}\``,
      `- **Viewport:** \`${window.innerWidth}×${window.innerHeight}\` (DPR \`${window.devicePixelRatio || 1}\`)`,
      `- **Color Mode:** \`${mode}\``,
      `- **Border FX:** \`${bfx}\` (${targets})`,
      `- **UA:** \`${navigator.userAgent.slice(0, 120)}\``,
    ];
    if (nextNote.trim()) lines.push('', '### Note', nextNote.trim());
    if (nextPicked) {
      lines.push('', '### Picked Element', '```json', JSON.stringify(nextPicked, null, 2), '```');
    }
    if (errorsRef.current.length) {
      lines.push('', `### Recent Console Errors (${errorsRef.current.length})`, ...errorsRef.current.map((e) => `- \`${e.ts}\` ${e.msg}`));
    }
    return lines.join('\n');
  }, [picked, note]);

  const openModal = useCallback(() => {
    setReportText(buildReport());
    if (dialogRef.current && !dialogRef.current.open) {
      dialogRef.current.showModal();
    }
  }, [buildReport]);

  useEffect(() => {
    const onError = (ev) => {
      errorsRef.current.push({ ts: new Date().toISOString().slice(11, 19), msg: sanitizeText(ev.message || 'Error') });
      if (errorsRef.current.length > MAX_ERRORS) errorsRef.current.shift();
    };
    const onRejection = (ev) => {
      errorsRef.current.push({ ts: new Date().toISOString().slice(11, 19), msg: sanitizeText(`UnhandledRejection: ${ev.reason?.message || ev.reason || 'unknown'}`) });
      if (errorsRef.current.length > MAX_ERRORS) errorsRef.current.shift();
    };
    const onOpen = () => openModal();
    const onKey = (ev) => {
      if (ev.altKey && ev.shiftKey && (ev.key === 'B' || ev.key === 'b') && isAllowed()) {
        ev.preventDefault();
        openModal();
      }
    };
    window.addEventListener('error', onError);
    window.addEventListener('unhandledrejection', onRejection);
    window.addEventListener(OPEN_SPOT_A_BUG_EVENT, onOpen);
    window.addEventListener('keydown', onKey);

    try {
      const p = new URLSearchParams(window.location.search);
      if (p.get('inspect') === '1') {
        mountForumUiMap();
        setUiMapOn(true);
      }
    } catch {
      // ignore
    }

    return () => {
      window.removeEventListener('error', onError);
      window.removeEventListener('unhandledrejection', onRejection);
      window.removeEventListener(OPEN_SPOT_A_BUG_EVENT, onOpen);
      window.removeEventListener('keydown', onKey);
      unmountForumUiMap();
    };
  }, [isAllowed, openModal]);

  const startPicker = () => {
    dialogRef.current?.close();
    const hoverBox = document.createElement('div');
    Object.assign(hoverBox.style, {
      position: 'fixed',
      pointerEvents: 'none',
      zIndex: '2147483644',
      border: '2px solid #ff34f5',
      background: 'rgba(255, 52, 245, 0.12)',
      borderRadius: '4px',
    });
    document.body.appendChild(hoverBox);

    const cleanup = () => {
      document.removeEventListener('pointermove', onMove, true);
      document.removeEventListener('click', onClick, true);
      document.removeEventListener('keydown', onKey, true);
      hoverBox.remove();
    };
    const onMove = (ev) => {
      const t = ev.target;
      if (!t || t === hoverBox) return;
      const r = t.getBoundingClientRect();
      Object.assign(hoverBox.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
    };
    const onClick = (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      const target = ev.target;
      cleanup();
      const info = target && target.nodeType === 1 ? collectElementInfo(target) : null;
      if (info) setPicked(info);
      setReportText(buildReport(info || picked, note));
      dialogRef.current?.showModal();
    };
    const onKey = (ev) => {
      if (ev.key === 'Escape') {
        cleanup();
        dialogRef.current?.showModal();
      }
    };
    document.addEventListener('pointermove', onMove, true);
    document.addEventListener('click', onClick, true);
    document.addEventListener('keydown', onKey, true);
  };

  const captureScreenshot = async () => {
    dialogRef.current?.close();
    if (!navigator.mediaDevices?.getDisplayMedia) {
      setStatusMsg('Screen capture unavailable in this browser.');
      dialogRef.current?.showModal();
      return;
    }
    let stream = null;
    try {
      stream = await navigator.mediaDevices.getDisplayMedia({
        video: { displaySurface: 'browser' },
        preferCurrentTab: true,
      });
      const video = document.createElement('video');
      video.srcObject = stream;
      video.muted = true;
      await video.play();
      await new Promise((r) => setTimeout(r, 120));
      const srcCanvas = document.createElement('canvas');
      srcCanvas.width = video.videoWidth || window.innerWidth;
      srcCanvas.height = video.videoHeight || window.innerHeight;
      srcCanvas.getContext('2d')?.drawImage(video, 0, 0, srcCanvas.width, srcCanvas.height);
      stream.getTracks().forEach((t) => t.stop());
      stream = null;

      const scaleX = srcCanvas.width / window.innerWidth;
      const scaleY = srcCanvas.height / window.innerHeight;
      const pad = 24;
      const hint = picked?.bbox || null;
      let crop = hint
        ? {
            x: Math.max(0, hint.x - pad),
            y: Math.max(0, hint.y - pad),
            w: Math.min(window.innerWidth, hint.w + pad * 2),
            h: Math.min(window.innerHeight, hint.h + pad * 2),
          }
        : { x: 40, y: 40, w: Math.max(200, window.innerWidth - 80), h: Math.max(160, window.innerHeight - 80) };

      const overlay = document.createElement('div');
      Object.assign(overlay.style, {
        position: 'fixed',
        inset: '0',
        zIndex: '2147483645',
        backgroundColor: 'rgba(0,0,0,0.55)',
        backgroundImage: `url("${srcCanvas.toDataURL('image/png')}")`,
        backgroundSize: '100% 100%',
        cursor: 'crosshair',
      });
      const box = document.createElement('div');
      Object.assign(box.style, {
        position: 'fixed',
        border: '2px solid #34e1ff',
        boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.5)',
        pointerEvents: 'none',
      });
      const bar = document.createElement('div');
      Object.assign(bar.style, {
        position: 'fixed',
        bottom: '16px',
        left: '50%',
        transform: 'translateX(-50%)',
        display: 'flex',
        gap: '8px',
        padding: '6px 12px',
        borderRadius: '999px',
        background: 'rgba(4, 12, 22, 0.95)',
        border: '1px solid rgba(52, 225, 255, 0.55)',
        zIndex: '2147483646',
      });
      const applyBtn = document.createElement('button');
      applyBtn.type = 'button';
      applyBtn.className = 'errl-sab__btn errl-sab__btn--primary';
      applyBtn.textContent = 'Use Crop';
      const fullBtn = document.createElement('button');
      fullBtn.type = 'button';
      fullBtn.className = 'errl-sab__btn';
      fullBtn.textContent = 'Full View';
      const cancelBtn = document.createElement('button');
      cancelBtn.type = 'button';
      cancelBtn.className = 'errl-sab__btn';
      cancelBtn.textContent = 'Cancel';
      bar.append(applyBtn, fullBtn, cancelBtn);
      overlay.append(box, bar);
      document.body.appendChild(overlay);

      const paintBox = () => {
        Object.assign(box.style, {
          left: `${crop.x}px`,
          top: `${crop.y}px`,
          width: `${crop.w}px`,
          height: `${crop.h}px`,
        });
      };
      paintBox();

      let start = null;
      overlay.addEventListener('pointerdown', (ev) => {
        if (bar.contains(ev.target)) return;
        start = { x: ev.clientX, y: ev.clientY };
      });
      overlay.addEventListener('pointermove', (ev) => {
        if (!start) return;
        crop = {
          x: Math.min(start.x, ev.clientX),
          y: Math.min(start.y, ev.clientY),
          w: Math.max(24, Math.abs(ev.clientX - start.x)),
          h: Math.max(24, Math.abs(ev.clientY - start.y)),
        };
        paintBox();
      });
      overlay.addEventListener('pointerup', () => { start = null; });

      await new Promise((resolve) => {
        const finish = (useFull) => {
          overlay.remove();
          const target = useFull ? { x: 0, y: 0, w: window.innerWidth, h: window.innerHeight } : crop;
          const out = document.createElement('canvas');
          out.width = Math.max(1, Math.round(target.w * scaleX));
          out.height = Math.max(1, Math.round(target.h * scaleY));
          out.getContext('2d')?.drawImage(
            srcCanvas,
            target.x * scaleX,
            target.y * scaleY,
            target.w * scaleX,
            target.h * scaleY,
            0,
            0,
            out.width,
            out.height,
          );
          setScreenshot(out.toDataURL('image/png'));
          setStatusMsg(useFull ? 'Full view screenshot captured.' : 'Cropped screenshot captured.');
          resolve();
        };
        applyBtn.addEventListener('click', () => finish(false));
        fullBtn.addEventListener('click', () => finish(true));
        cancelBtn.addEventListener('click', () => {
          overlay.remove();
          setStatusMsg('Capture canceled.');
          resolve();
        });
      });
    } catch {
      if (stream) stream.getTracks().forEach((t) => t.stop());
      setStatusMsg('Screenshot permission declined — report still includes full DOM/FX diagnostics.');
    } finally {
      setReportText(buildReport());
      dialogRef.current?.showModal();
    }
  };

  const toggleUiMap = () => {
    if (uiMapOn) {
      unmountForumUiMap();
      setUiMapOn(false);
    } else {
      mountForumUiMap();
      setUiMapOn(true);
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(buildReport());
      setCopyLabel('Copied!');
      window.setTimeout(() => setCopyLabel('Copy Report'), 1600);
    } catch {
      setCopyLabel('Copy failed');
    }
  };

  return (
    <dialog
      ref={dialogRef}
      id="errl-forum-spot-a-bug-dialog"
      className="errl-sab-dialog"
      aria-label="Spot a Bug feedback reporter"
      onClick={(ev) => {
        if (ev.target === dialogRef.current) dialogRef.current?.close();
      }}
    >
      <div className="errl-sab__sheet">
        <div className="errl-sab__head">
          <div>
            <span className="errl-sab__kicker">Errl Feedback</span>
            <h2 className="errl-sab__title">Spot a Bug</h2>
          </div>
          <button type="button" className="errl-cl__close" aria-label="Close Spot a Bug" onClick={() => dialogRef.current?.close()}>
            ✕
          </button>
        </div>

        <p className="errl-sab__intro">
          Hey, see something that you&apos;d like to report? Use the quick tools below to point at the spot, grab a screenshot if helpful, and copy the report to share with us.
        </p>

        <div className="errl-sab__tool-grid">
          <button type="button" className="errl-sab__tool-card" onClick={startPicker}>
            <strong>Pick Element</strong>
            <span>Tap anything on the page that looks weird so we know the exact spot.</span>
          </button>
          <button type="button" className="errl-sab__tool-card" onClick={captureScreenshot}>
            <strong>Capture Screenshot</strong>
            <span>Snap &amp; crop the current screen to show what you&apos;re seeing (optional).</span>
          </button>
          {showUiMap ? (
            <button type="button" className="errl-sab__tool-card" onClick={toggleUiMap}>
              <strong>{uiMapOn ? 'Hide UI Map' : 'Toggle UI Map'}</strong>
              <span>Admin/dev overlay showing layout part labels.</span>
            </button>
          ) : null}
        </div>

        {picked ? (
          <div className="errl-sab__picked-pill">Selected: {picked.selector || 'element'}</div>
        ) : null}

        <label className="errl-sab__note-label" htmlFor="errl-forum-sab-note">
          <span>What happened, or what did you expect?</span>
          <textarea
            id="errl-forum-sab-note"
            className="errl-sab__note"
            placeholder="Tell us what looks off or what you were trying to do…"
            value={note}
            onChange={(e) => {
              setNote(e.target.value);
              setReportText(buildReport(picked, e.target.value));
            }}
          />
        </label>

        {screenshot ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={screenshot} alt="Captured tab screenshot" className="errl-sab__shot-preview" />
        ) : null}

        {statusMsg ? <p className="errl-sab__status">{statusMsg}</p> : null}

        <div className="errl-sab__actions">
          <button type="button" className="errl-sab__btn errl-sab__btn--primary" onClick={handleCopy}>{copyLabel}</button>
          <button
            type="button"
            className="errl-sab__btn"
            disabled={!screenshot}
            onClick={() => {
              if (!screenshot) return;
              const a = document.createElement('a');
              a.href = screenshot;
              a.download = `errl-forum-bug-${Date.now()}.png`;
              a.click();
            }}
          >
            Download Screenshot
          </button>
        </div>

        <details className="errl-sab__tech">
          <summary>Technical details (auto-collected, no private info)</summary>
          <pre className="errl-sab__pre">{reportText}</pre>
        </details>

        <p className="errl-sab__future-note">
          Direct one-click send to the Errl team is coming next — for now, Copy Report saves everything cleanly for sharing.
        </p>
      </div>
    </dialog>
  );
}
