/**
 * Self-contained Canvas 2D Bubble Lab renderer for forum.errl.wtf.
 * Supports all 8 forms, 8 blendable interior fills (including cached Errl face & user avatar),
 * 4 optical finishes, 12 palettes, 5 interaction modes, trails, splash bursts, and ripples.
 * Pauses automatically on hidden tab, active scroll, open modal <dialog>, or prefers-reduced-motion.
 */
import { DEFAULT_BUBBLE_LAB_CONFIG, PALETTES } from './bubbleLabConfig';

let nextBubbleId = 1;
const colorInfoCache = new Map();

function getColorInfo(hex) {
  const key = String(hex || '#ffffff');
  let info = colorInfoCache.get(key);
  if (info) return info;
  const clean = key.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) || 255;
  const g = parseInt(clean.slice(2, 4), 16) || 255;
  const b = parseInt(clean.slice(4, 6), 16) || 255;
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) / 6;
    else if (max === gn) h = ((bn - rn) / d + 2) / 6;
    else h = ((rn - gn) / d + 4) / 6;
  }
  info = [r, g, b, h * 360, s * 100, l * 100];
  colorInfoCache.set(key, info);
  return info;
}

function colorWithShift(hex, hueOffsetDeg, alpha) {
  const info = getColorInfo(hex);
  if (Math.abs(hueOffsetDeg) < 0.5) {
    return `rgba(${info[0]}, ${info[1]}, ${info[2]}, ${alpha.toFixed(3)})`;
  }
  const shifted = (info[3] + hueOffsetDeg + 3600) % 360;
  return `hsla(${shifted.toFixed(1)}, ${info[4].toFixed(1)}%, ${info[5].toFixed(1)}%, ${alpha.toFixed(3)})`;
}

let cachedErrlFaceSprite = null;
function getCanonicalErrlFaceSprite() {
  if (cachedErrlFaceSprite) return cachedErrlFaceSprite;
  if (typeof document === 'undefined' || typeof Path2D === 'undefined') return null;
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const sctx = c.getContext('2d');
  if (!sctx) return null;

  sctx.save();
  const scale = 104 / 120;
  sctx.translate(size / 2, size / 2);
  sctx.scale(scale, scale);
  sctx.translate(-112, -102);

  const face = new Path2D('M111 48 C83 47, 62 67, 61 98 C60 128, 78 153, 106 156 C136 159, 162 135, 163 102 C164 70, 141 49, 111 48 Z');
  const eyeL = new Path2D('M91 77 C83 78, 79 90, 81 101 C83 111, 90 113, 95 107 C100 100, 101 87, 97 80 C95 77, 93 77, 91 77 Z');
  const eyeR = new Path2D('M126 78 C119 79, 115 92, 118 103 C120 111, 128 112, 134 105 C140 97, 140 86, 135 80 C132 77, 129 77, 126 78 Z');
  const mouth = new Path2D('M107 125 C98 125, 92 130, 93 135 C94 140, 102 142, 111 141 C120 140, 125 135, 123 130 C121 126, 115 125, 107 125 Z');

  sctx.fillStyle = 'rgba(248, 252, 255, 0.94)';
  sctx.strokeStyle = 'rgba(52, 225, 255, 0.85)';
  sctx.lineWidth = 3.2;
  sctx.lineCap = 'round';
  sctx.lineJoin = 'round';
  sctx.fill(face);
  sctx.stroke(face);

  sctx.fillStyle = '#070a12';
  sctx.fill(eyeL);
  sctx.fill(eyeR);
  sctx.fill(mouth);
  sctx.restore();

  cachedErrlFaceSprite = c;
  return cachedErrlFaceSprite;
}

function createBubble(width, height, scatter = true, isRain = false) {
  const depth = 0.36 + Math.random() * 0.64;
  const baseRadius = 18 + Math.random() * 14;
  const varianceFactor = 0.32 + Math.pow(Math.random(), 1.55) * 2.15;
  return {
    id: nextBubbleId++,
    x: Math.random() * Math.max(width, 200),
    y: scatter
      ? Math.random() * Math.max(height, 200)
      : isRain
        ? -baseRadius * 3 - Math.random() * 140
        : height + baseRadius * 3 + Math.random() * 140,
    vx: (Math.random() - 0.5) * 0.45,
    vy: (0.4 + Math.random() * 0.85) * depth,
    baseRadius,
    varianceFactor,
    phase: Math.random() * Math.PI * 2,
    spin: Math.random() * Math.PI * 2,
    spinSpeed: (Math.random() - 0.5) * 0.016,
    colorIndex: Math.floor(Math.random() * 4),
    depth,
    wobbleFreq: 0.65 + Math.random() * 1.15,
    trail: [],
    fillSlot: Math.floor(Math.random() * 1000),
    paletteSlot: Math.floor(Math.random() * 1000),
    formSlot: Math.floor(Math.random() * 1000),
    finishSlot: Math.floor(Math.random() * 1000),
    baseSizeNorm: Math.random(),
    jumboRoll: Math.random(),
    avatarRoll: Math.random(),
  };
}

function getEffectiveRadius(b, cfg, t, motionReduced) {
  const minR = Math.max(4, (cfg.minSize || 14) * 0.5);
  const maxR = Math.max(minR + 2, (cfg.maxSize || 36) * 0.5);
  const sizedR = minR + (b.baseSizeNorm ?? 0.5) * (maxR - minR);
  const mix = Math.min(1.5, Math.max(0, cfg.sizeVariance ?? 0.85));
  const scaledVar = 1 + (b.varianceFactor - 1) * mix;
  const isJumbo = (cfg.jumboPct || 0) > 0.005 && (b.jumboRoll ?? 1) < cfg.jumboPct;
  const jumboMult = isJumbo ? Math.max(1, cfg.jumboScale || 1.85) : 1;
  const pulseHz = cfg.sizePulseHz || 0;
  const pulseMult = (pulseHz > 0.01 && !motionReduced)
    ? 1 + Math.sin(t * pulseHz * Math.PI * 2 + b.phase) * 0.14
    : 1;
  return Math.max(4, sizedR * scaledVar * jumboMult * pulseMult * (0.62 + b.depth * 0.48) * (cfg.scale ?? 1));
}

function getBubblePalette(b, cfg) {
  const pool = cfg.mixPalettes && Array.isArray(cfg.activePalettes) && cfg.activePalettes.length > 0
    ? cfg.activePalettes
    : [cfg.palette];
  const pid = pool[(b.paletteSlot || 0) % pool.length];
  return PALETTES[pid] || PALETTES[cfg.palette] || PALETTES['soap-pearl'];
}

function getBubbleForm(b, cfg) {
  const pool = cfg.mixForms && Array.isArray(cfg.activeForms) && cfg.activeForms.length > 0
    ? cfg.activeForms
    : [cfg.form];
  return pool[(b.formSlot || 0) % pool.length] || cfg.form;
}

function getBubbleFinish(b, cfg) {
  const pool = cfg.mixFinishes && Array.isArray(cfg.activeFinishes) && cfg.activeFinishes.length > 0
    ? cfg.activeFinishes
    : [cfg.finish];
  return pool[(b.finishSlot || 0) % pool.length] || cfg.finish;
}

function getAvatarBlend(b, cfg) {
  if ((cfg.avatarFrequency || 0) >= 0.995) return 1;
  if ((cfg.avatarFrequency || 0) <= 0.005) return 0;
  const band = 0.1;
  const edge = (cfg.avatarFrequency - b.avatarRoll + band * 0.5) / band;
  const clamped = Math.max(0, Math.min(1, edge));
  return clamped * clamped * (3 - 2 * clamped);
}

function getBubbleFillStack(b, cfg) {
  const stack = [];
  const rawPool = Array.isArray(cfg.activeFills) && cfg.activeFills.length > 0 ? cfg.activeFills : [cfg.fillStyle];
  const pool = rawPool.filter((f) => f !== 'hollow');
  if (cfg.blendFills && pool.length > 0) {
    const primary = pool[b.fillSlot % pool.length];
    stack.push(primary);
    if (pool.length > 1) {
      const secondary = pool[(b.fillSlot + 1) % pool.length];
      if (secondary !== primary) stack.push(secondary);
    }
  } else if (pool.length > 0) {
    stack.push(pool[b.fillSlot % pool.length]);
  }
  const avatarAlpha = getAvatarBlend(b, cfg);
  if (avatarAlpha > 0.01 && !stack.includes('errl-avatar')) {
    stack.push('errl-avatar');
  }
  return stack;
}

function traceOrganicBlob(ctx, r, t, phase, wobble, stretchY) {
  const steps = 22;
  ctx.beginPath();
  for (let i = 0; i <= steps; i += 1) {
    const angle = (i / steps) * Math.PI * 2;
    const wave =
      Math.sin(angle * 3 + t * 1.6 + phase) * 0.08 * wobble +
      Math.cos(angle * 2 - t * 1.1 + phase * 1.4) * 0.07 * wobble;
    const rad = r * (1 + wave);
    const px = Math.cos(angle) * rad * (1 / Math.sqrt(stretchY));
    const py = Math.sin(angle) * rad * stretchY;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function traceDroplet(ctx, r, pointDown) {
  const dir = pointDown ? 1 : -1;
  ctx.beginPath();
  ctx.moveTo(0, -r * 1.38 * dir * -1);
  ctx.bezierCurveTo(r * 0.92, -r * 0.35 * dir * -1, r * 0.98, r * 0.72 * dir * -1, 0, r * 0.98 * dir * -1);
  ctx.bezierCurveTo(-r * 0.98, r * 0.72 * dir * -1, -r * 0.92, -r * 0.35 * dir * -1, 0, -r * 1.38 * dir * -1);
  ctx.closePath();
}

function traceHex(ctx, r) {
  ctx.beginPath();
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2 - Math.PI / 6;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function traceCapsule(ctx, r) {
  const w = r * 0.76;
  const h = r * 1.52;
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(-w, -h, w * 2, h * 2, w);
  } else {
    ctx.rect(-w, -h, w * 2, h * 2);
  }
}

function traceDripBell(ctx, r, t, phase, wobble) {
  const sway = Math.sin(t * 2.2 + phase) * r * 0.14 * wobble;
  ctx.beginPath();
  ctx.moveTo(-r, r * 0.18);
  ctx.bezierCurveTo(-r * 1.05, -r * 0.92, r * 1.05, -r * 0.92, r, r * 0.18);
  ctx.quadraticCurveTo(r * 0.55, r * (0.45 + Math.sin(t * 2 + phase) * 0.15 * wobble), r * 0.25, r * 0.14);
  ctx.quadraticCurveTo(sway, r * 0.55, -r * 0.25, r * 0.14);
  ctx.quadraticCurveTo(-r * 0.55, r * (0.45 - Math.cos(t * 2 + phase) * 0.15 * wobble), -r, r * 0.18);
  ctx.closePath();
}

function drawInteriorFill(ctx, r, fillStyle, colorA, colorB, colorC, hueShift, t, phase, sheen, sprite, avatarAlpha) {
  if (fillStyle === 'hollow') return;
  ctx.save();
  ctx.clip();

  if (fillStyle === 'gradient') {
    const g = ctx.createRadialGradient(-r * 0.28, -r * 0.28, r * 0.05, 0, 0, r * 1.2);
    g.addColorStop(0, colorWithShift(colorA, hueShift, 0.52 * sheen));
    g.addColorStop(0.55, colorWithShift(colorB, hueShift + 18, 0.34 * sheen));
    g.addColorStop(1, colorWithShift(colorC, hueShift + 36, 0.18));
    ctx.fillStyle = g;
    ctx.fillRect(-r * 1.6, -r * 1.6, r * 3.2, r * 3.2);
  } else if (fillStyle === 'swirl') {
    ctx.rotate(t * 0.65 + phase);
    for (let k = 0; k < 3; k += 1) {
      ctx.save();
      ctx.rotate((k / 3) * Math.PI * 2);
      ctx.beginPath();
      ctx.moveTo(-r * 1.2, 0);
      ctx.bezierCurveTo(-r * 0.4, -r * 0.85, r * 0.4, r * 0.85, r * 1.2, 0);
      ctx.strokeStyle = colorWithShift(
        k === 0 ? colorA : k === 1 ? colorB : colorC,
        hueShift + k * 28,
        0.58 * Math.min(1.4, sheen),
      );
      ctx.lineWidth = Math.max(2, r * 0.34);
      ctx.lineCap = 'round';
      ctx.stroke();
      ctx.restore();
    }
  } else if (fillStyle === 'stipple') {
    const specks = 10;
    for (let s = 0; s < specks; s += 1) {
      const ang = s * 2.39996 + phase;
      const dist = ((s + 0.7) / specks) * r * 0.86;
      const sx = Math.cos(ang + t * 0.25) * dist;
      const sy = Math.sin(ang - t * 0.2) * dist;
      const twinkle = 0.5 + 0.5 * Math.sin(t * 2.6 + s * 1.9 + phase);
      ctx.fillStyle = colorWithShift(
        s % 3 === 0 ? '#ffffff' : s % 2 === 0 ? colorA : colorB,
        hueShift,
        (0.35 + twinkle * 0.65) * Math.min(1.2, sheen),
      );
      ctx.beginPath();
      ctx.arc(sx, sy, Math.max(1.2, r * (0.045 + (s % 3) * 0.025)), 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (fillStyle === 'stripe') {
    ctx.rotate(-0.62);
    const drift = ((t * 14 + phase * 10) % (r * 0.9)) - r * 0.45;
    for (let b = -3; b <= 3; b += 1) {
      ctx.fillStyle = colorWithShift(
        b % 2 === 0 ? colorA : colorB,
        hueShift + b * 14,
        0.44 * Math.min(1.3, sheen),
      );
      ctx.fillRect(-r * 1.6, b * r * 0.42 + drift, r * 3.2, r * 0.2);
    }
  } else if (fillStyle === 'rings-inside') {
    for (let k = 1; k <= 3; k += 1) {
      const pulse = (k * 0.3 + t * 0.28 + phase * 0.1) % 1;
      ctx.strokeStyle = colorWithShift(
        k % 2 === 0 ? colorB : colorA,
        hueShift + k * 24,
        (1 - pulse * 0.55) * 0.62 * Math.min(1.3, sheen),
      );
      ctx.lineWidth = Math.max(1.2, r * 0.09);
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(2, r * (0.15 + pulse * 0.85)), 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (fillStyle === 'caustic') {
    ctx.lineWidth = Math.max(1.5, r * 0.12);
    for (let c = 0; c < 3; c += 1) {
      const ang = t * 0.55 + phase + c * 2.1;
      ctx.strokeStyle = colorWithShift(
        c === 0 ? '#ffffff' : c === 1 ? colorA : colorB,
        hueShift + c * 22,
        0.44 * Math.min(1.3, sheen),
      );
      ctx.beginPath();
      ctx.arc(Math.cos(ang) * r * 0.28, Math.sin(ang) * r * 0.28, r * 0.52, ang, ang + 2.3);
      ctx.stroke();
    }
  } else if (fillStyle === 'errl-avatar' && avatarAlpha > 0.01) {
    ctx.globalAlpha *= avatarAlpha;
    ctx.rotate(Math.sin(t * 1.4 + phase) * 0.08);
    ctx.fillStyle = 'rgba(4, 6, 14, 0.52)';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.8, 0, Math.PI * 2);
    ctx.fill();
    if (sprite) {
      const drawSize = r * 1.62;
      ctx.drawImage(sprite, -drawSize * 0.5, -drawSize * 0.5, drawSize, drawSize);
    }
  }

  ctx.restore();
}

function applyFinish(ctx, r, colorA, colorB, hueShift, palette, finish, sheen, rimThickness, isHollowRing, skipBaseFill) {
  const lwBase = Math.max(0.8, r * 0.055 * rimThickness);
  if (isHollowRing) {
    const grad = ctx.createLinearGradient(-r, -r, r, r);
    grad.addColorStop(0, colorWithShift(colorA, hueShift, Math.min(1, 0.92 * sheen)));
    grad.addColorStop(0.5, colorWithShift(colorB, hueShift + 22, Math.min(1, 0.6 * sheen)));
    grad.addColorStop(1, palette.rimHighlight);
    ctx.strokeStyle = grad;
    ctx.lineWidth = Math.max(1, r * 0.085 * rimThickness);
    ctx.stroke();
    return;
  }
  if (finish === 'thin-film') {
    if (!skipBaseFill) {
      const fill = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r * 1.15);
      fill.addColorStop(0, 'rgba(255,255,255,0.08)');
      fill.addColorStop(0.65, colorWithShift(colorA, hueShift, 0.08 * sheen));
      fill.addColorStop(1, colorWithShift(colorB, hueShift + 18, 0.45 * sheen));
      ctx.fillStyle = fill;
      ctx.fill();
    }
    const stroke = ctx.createLinearGradient(-r, -r, r, r);
    stroke.addColorStop(0, colorWithShift(colorA, hueShift, 0.9));
    stroke.addColorStop(0.5, palette.rimHighlight);
    stroke.addColorStop(1, colorWithShift(colorB, hueShift + 25, 0.9));
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lwBase;
    ctx.stroke();
    return;
  }
  if (finish === 'frosted-pearl') {
    if (!skipBaseFill) {
      const grad = ctx.createRadialGradient(-r * 0.32, -r * 0.32, r * 0.08, r * 0.08, r * 0.15, r * 1.15);
      grad.addColorStop(0, palette.rimHighlight);
      grad.addColorStop(0.45, colorWithShift(colorA, hueShift, 0.72));
      grad.addColorStop(0.85, colorWithShift(colorB, hueShift + 16, 0.56));
      grad.addColorStop(1, colorWithShift(colorA, hueShift, 0.2));
      ctx.fillStyle = grad;
      ctx.fill();
    }
    ctx.strokeStyle = colorWithShift(colorB, hueShift, 0.45 * sheen);
    ctx.lineWidth = Math.max(0.8, 1.2 * rimThickness);
    ctx.stroke();
    return;
  }
  if (finish === 'chrome-mercury') {
    if (!skipBaseFill) {
      const grad = ctx.createLinearGradient(-r * 0.4, -r, r * 0.4, r);
      grad.addColorStop(0, '#f8fafc');
      grad.addColorStop(0.28, colorWithShift(colorA, hueShift, 0.8));
      grad.addColorStop(0.5, '#0f121e');
      grad.addColorStop(0.72, colorWithShift(colorB, hueShift + 16, 0.72));
      grad.addColorStop(1, '#e2e8f0');
      ctx.fillStyle = grad;
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = lwBase;
    ctx.stroke();
    return;
  }
  if (!skipBaseFill) {
    const wash = ctx.createRadialGradient(0, 0, r * 0.1, 0, 0, r);
    wash.addColorStop(0, 'rgba(5, 5, 10, 0.45)');
    wash.addColorStop(1, colorWithShift(colorA, hueShift, 0.2 * sheen));
    ctx.fillStyle = wash;
    ctx.fill();
  }
  const inkGrad = ctx.createLinearGradient(-r, -r, r, r);
  inkGrad.addColorStop(0, colorWithShift(colorA, hueShift, 0.96));
  inkGrad.addColorStop(0.5, palette.rimHighlight);
  inkGrad.addColorStop(1, colorWithShift(colorB, hueShift + 24, 0.96));
  ctx.strokeStyle = inkGrad;
  ctx.lineWidth = Math.max(1.2, 2.0 * rimThickness);
  ctx.stroke();
}

function rasterizeAvatarUrl(url) {
  return new Promise((resolve) => {
    if (!url || typeof url !== 'string' || typeof document === 'undefined') {
      resolve(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const size = 128;
        const c = document.createElement('canvas');
        c.width = size;
        c.height = size;
        const ctx = c.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.save();
        ctx.beginPath();
        ctx.arc(size / 2, size / 2, size / 2 - 4, 0, Math.PI * 2);
        ctx.clip();
        ctx.drawImage(img, 0, 0, size, size);
        ctx.restore();
        resolve(c);
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

export function createForumBubbleLabEngine({
  canvas,
  ignoreTarget = null,
  userAvatarUrl = null,
  maxCount = 42,
  maxDpr = 1.25,
}) {
  const ctx = canvas ? canvas.getContext('2d', { alpha: true }) : null;
  let cfg = { ...DEFAULT_BUBBLE_LAB_CONFIG };
  let running = false;
  let isScrolling = false;
  let rafId = 0;
  let frameTimerId = 0;
  let scrollResumeTimerId = 0;
  let dialogPauseTimerId = 0;
  let lastTime = 0;
  let colorPhaseAcc = 0;
  let width = 800;
  let height = 600;
  let bubbles = [];
  const particles = [];
  const ripples = [];
  const pointer = { x: 0, y: 0, vx: 0, vy: 0, active: false };
  const FRAME_MIN_MS = 33;

  let loadedAvatarUrl = null;
  let userAvatarSprite = null;

  function ensureUserAvatarSprite(url) {
    if (!url || url === loadedAvatarUrl) return;
    loadedAvatarUrl = url;
    rasterizeAvatarUrl(url).then((sprite) => {
      if (loadedAvatarUrl === url && sprite) userAvatarSprite = sprite;
    });
  }

  function effectiveCount() {
    const isSmallOrTouch = width < 640 || Boolean(window.matchMedia?.('(pointer: coarse)').matches);
    const cap = isSmallOrTouch ? Math.min(14, maxCount) : Math.min(22, maxCount);
    return Math.max(4, Math.min(cap, Math.round(cfg.count || 14)));
  }

  function isMotionReduced() {
    try {
      return Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    } catch {
      return false;
    }
  }

  function resize() {
    if (!canvas || !ctx) return;
    width = Math.max(300, Math.floor(window.innerWidth));
    height = Math.max(300, Math.floor(window.innerHeight));
    const rawDpr = window.devicePixelRatio || 1;
    const isSmallOrTouch = width < 640 || Boolean(window.matchMedia?.('(pointer: coarse)').matches);
    const targetDprCap = isSmallOrTouch ? 1.0 : Math.min(1.25, maxDpr);
    const dpr = cfg.blur > 0.05 ? 1 : Math.min(rawDpr, targetDprCap);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function stopLoop() {
    if (frameTimerId) {
      window.clearTimeout(frameTimerId);
      frameTimerId = 0;
    }
    if (dialogPauseTimerId) {
      window.clearTimeout(dialogPauseTimerId);
      dialogPauseTimerId = 0;
    }
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
  }

  function scheduleNextFrame() {
    if (!running || document.hidden || isScrolling || rafId || frameTimerId) return;
    frameTimerId = window.setTimeout(() => {
      frameTimerId = 0;
      if (running && !document.hidden && !isScrolling && !rafId) {
        rafId = window.requestAnimationFrame(tick);
      }
    }, FRAME_MIN_MS);
  }

  function startLoop() {
    if (running && !rafId && !frameTimerId && !document.hidden && !isScrolling) {
      lastTime = performance.now();
      rafId = window.requestAnimationFrame(tick);
    }
  }

  function onPointerMove(e) {
    const nx = e.clientX;
    const ny = e.clientY;
    pointer.vx = (nx - pointer.x) * 0.55;
    pointer.vy = (ny - pointer.y) * 0.55;
    pointer.x = nx;
    pointer.y = ny;
    pointer.active = true;
  }

  function onPointerLeave() {
    pointer.active = false;
  }

  function onPointerDown(e) {
    if (!running) return;
    if (typeof ignoreTarget === 'function' && ignoreTarget(e.target)) return;
    const mx = e.clientX;
    const my = e.clientY;
    const tNow = performance.now() * 0.001;
    const motionRed = isMotionReduced();

    if (cfg.interaction === 'fling') {
      for (let i = bubbles.length - 1; i >= 0; i -= 1) {
        const b = bubbles[i];
        const drawR = getEffectiveRadius(b, cfg, tNow, motionRed);
        const dx = mx - b.x;
        const dy = my - b.y;
        if (dx * dx + dy * dy <= (drawR + 14) * (drawR + 14)) {
          const bPalette = getBubblePalette(b, cfg);
          const burstColor = bPalette.colors[b.colorIndex];
          for (let k = 0; k < 8; k += 1) {
            const ang = (k / 8) * Math.PI * 2 + Math.random() * 0.3;
            const spd = 1.6 + Math.random() * 2.6;
            particles.push({
              x: b.x + Math.cos(ang) * drawR * 0.4,
              y: b.y + Math.sin(ang) * drawR * 0.4,
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd,
              r: 2 + Math.random() * 3.2,
              life: 1,
              maxLife: 0.45 + Math.random() * 0.3,
              color: burstColor,
            });
          }
          bubbles[i] = createBubble(width, height, false, cfg.interaction === 'rain');
          return;
        }
      }
    }

    if (cfg.ripples !== false && (cfg.rippleIntensity ?? 1) > 0.01) {
      const palette = PALETTES[cfg.palette] || PALETTES['soap-pearl'];
      const rPower = Math.max(0.2, cfg.rippleIntensity ?? 1);
      ripples.push({
        x: mx,
        y: my,
        r: 8,
        maxR: 130 * (0.7 + 0.5 * rPower),
        alpha: Math.min(0.9, 0.5 + 0.25 * rPower),
        color: palette.colors[Math.floor(Math.random() * palette.colors.length)],
      });
      const reach = 140 + rPower * 45;
      for (const b of bubbles) {
        const dx = b.x - mx;
        const dy = b.y - my;
        const dist = Math.hypot(dx, dy) || 1;
        if (dist < reach) {
          const push = ((reach - dist) / reach) * 3.0 * rPower;
          b.vx += (dx / dist) * push;
          b.vy += (dy / dist) * push;
        }
      }
    }
  }

  function onScroll() {
    if (!isScrolling) {
      isScrolling = true;
      stopLoop();
    }
    if (scrollResumeTimerId) window.clearTimeout(scrollResumeTimerId);
    scrollResumeTimerId = window.setTimeout(() => {
      scrollResumeTimerId = 0;
      isScrolling = false;
      startLoop();
    }, 140);
  }

  function onVisibility() {
    if (document.hidden) stopLoop();
    else startLoop();
  }

  function tick(now) {
    rafId = 0;
    if (!running || !ctx || document.hidden || isScrolling) return;

    if (document.querySelector('dialog[open]:not(.mobile-nav-drawer):not(#errl-browse-drawer)')) {
      if (!dialogPauseTimerId) {
        dialogPauseTimerId = window.setTimeout(() => {
          dialogPauseTimerId = 0;
          startLoop();
        }, 250);
      }
      return;
    }

    const dt = Math.min(0.055, Math.max(0.008, (now - lastTime) / 1000));
    lastTime = now;
    const t = now * 0.001;
    const motionReduced = isMotionReduced();
    const motionMult = motionReduced ? 0.2 : 1;
    colorPhaseAcc += dt * (cfg.colorShift ?? 0.25) * 0.9 * motionMult;

    const targetCount = effectiveCount();
    while (bubbles.length < targetCount) {
      bubbles.push(createBubble(width, height, true, cfg.interaction === 'rain'));
    }
    if (bubbles.length > targetCount) {
      bubbles.length = targetCount;
    }

    ctx.clearRect(0, 0, width, height);

    for (let i = ripples.length - 1; i >= 0; i -= 1) {
      const rip = ripples[i];
      rip.r += (rip.maxR - rip.r) * 0.08 + 1.1;
      rip.alpha *= 0.94;
      if (rip.alpha < 0.02 || rip.r >= rip.maxR) {
        ripples.splice(i, 1);
        continue;
      }
      ctx.save();
      ctx.strokeStyle = colorWithShift(rip.color, 0, rip.alpha * 0.52);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(rip.x, rip.y, rip.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    const maxTrail = Math.round((cfg.trail || 0) * 10);
    const blendMode = cfg.blendMode || 'screen';
    const hasBlur = (cfg.blur || 0) > 0.05;
    ctx.save();
    ctx.globalCompositeOperation = blendMode;
    if (hasBlur) ctx.filter = `blur(${cfg.blur.toFixed(2)}px)`;

    const activeSprite =
      cfg.avatarSource !== 'canonical' && userAvatarSprite
        ? userAvatarSprite
        : getCanonicalErrlFaceSprite();

    for (let i = 0; i < bubbles.length; i += 1) {
      const b = bubbles[i];
      const drawR = getEffectiveRadius(b, cfg, t, motionReduced);
      const bPalette = getBubblePalette(b, cfg);
      const form = getBubbleForm(b, cfg);
      const finish = getBubbleFinish(b, cfg);
      const fillStack = getBubbleFillStack(b, cfg);
      const hasCustomFill = fillStack.length > 0;
      const avatarAlpha =
        Array.isArray(cfg.activeFills) && cfg.activeFills.includes('errl-avatar') && (!cfg.blendFills || cfg.activeFills.length === 1)
          ? 1
          : getAvatarBlend(b, cfg);
      const effSpeed = cfg.riseSpeed ?? 0.45;
      const wobble = cfg.wobble ?? 0.35;
      const sheen = cfg.sheen ?? 1.05;
      const rimThickness = cfg.rimThickness ?? 1.15;

      if (cfg.interaction === 'zero-g') {
        b.y += Math.sin(t * 0.6 + b.phase) * 0.28 * effSpeed * motionMult;
        b.x += Math.cos(t * 0.45 + b.phase) * 0.34 * effSpeed * motionMult;
      } else if (cfg.interaction === 'rain') {
        b.y += (0.9 + b.depth * 0.95) * effSpeed * motionMult * 55 * dt;
      } else {
        b.y -= (0.85 + b.depth * 0.95) * effSpeed * motionMult * 46 * dt;
      }
      b.x += Math.sin(t * b.wobbleFreq * (cfg.wobbleFreq ?? 1.0) + b.phase) * 0.38 * wobble * b.depth * motionMult;

      if (pointer.active) {
        const dx = b.x - pointer.x;
        const dy = b.y - pointer.y;
        const dist = Math.hypot(dx, dy) || 1;
        const reach = 155;
        if (dist < reach) {
          const strength = (reach - dist) / reach;
          if (cfg.interaction === 'repel') {
            b.vx += (dx / dist) * strength * 0.72;
            b.vy += (dy / dist) * strength * 0.72;
          } else if (cfg.interaction === 'fling') {
            b.vx += pointer.vx * strength * 0.14;
            b.vy += pointer.vy * strength * 0.14;
          } else if (cfg.attract !== false && (cfg.attractIntensity ?? 0.6) > 0.01) {
            const aPow = (cfg.attractIntensity ?? 0.6) / 0.6;
            b.vx -= (dx / dist) * strength * 0.09 * aPow;
            b.vy -= (dy / dist) * strength * 0.06 * aPow;
          }
        }
      }
      b.x += b.vx * motionMult;
      b.y += b.vy * motionMult;
      b.vx *= 0.94;
      b.vy *= 0.94;
      b.spin += b.spinSpeed * (1 + wobble * 0.4) * motionMult;

      if (maxTrail > 0) {
        b.trail.unshift({ x: b.x, y: b.y });
        if (b.trail.length > maxTrail) b.trail.length = maxTrail;
      } else if (b.trail.length > 0) {
        b.trail.length = 0;
      }

      const pad = drawR * 2.2 + 30;
      if (cfg.interaction === 'rain' && b.y > height + pad) {
        bubbles[i] = createBubble(width, height, false, true);
        continue;
      }
      if (cfg.interaction !== 'rain' && cfg.interaction !== 'zero-g' && b.y < -pad) {
        bubbles[i] = createBubble(width, height, false, false);
        continue;
      }
      if (b.x < -pad) { b.x = width + pad * 0.6; b.trail = []; }
      if (b.x > width + pad) { b.x = -pad * 0.6; b.trail = []; }
      if (cfg.interaction === 'zero-g') {
        if (b.y < -pad) { b.y = height + pad * 0.6; b.trail = []; }
        if (b.y > height + pad) { b.y = -pad * 0.6; b.trail = []; }
      }

      const colorA = bPalette.colors[b.colorIndex];
      const colorB = bPalette.colors[(b.colorIndex + 1) % 4];
      const colorC = bPalette.colors[(b.colorIndex + 2) % 4];
      const hueShift = (cfg.colorShift || 0) > 0.001
        ? Math.sin(colorPhaseAcc + b.phase) * 90 * Math.min(1.6, cfg.colorShift)
        : 0;
      const speedStretch = 1 + Math.min(0.28, Math.abs(b.vy) * 0.08 + wobble * 0.05);
      const baseAlpha = Math.max(0.08, Math.min(1, (cfg.opacity ?? 0.52) * (0.34 + b.depth * 0.66)));

      if (b.trail.length > 1) {
        for (let ti = 1; ti < b.trail.length; ti += 1) {
          const pt = b.trail[ti];
          const ratio = 1 - ti / b.trail.length;
          ctx.fillStyle = colorWithShift(colorA, hueShift + ti * 6, baseAlpha * ratio * 0.24 * (cfg.trail || 0));
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, drawR * (0.28 + ratio * 0.42), 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.globalAlpha = baseAlpha;

      const renderStack = (radius) => {
        for (const f of fillStack) {
          drawInteriorFill(ctx, radius, f, colorA, colorB, colorC, hueShift, t, b.phase, sheen, activeSprite, f === 'errl-avatar' ? avatarAlpha : 1);
        }
      };

      if (form === 'rings') {
        const trace = () => { ctx.beginPath(); ctx.arc(0, 0, drawR, 0, Math.PI * 2); };
        ctx.rotate(b.spin);
        ctx.scale(1 + Math.sin(t * 1.6 + b.phase) * 0.08 * wobble, 1 + Math.cos(t * 1.3 + b.phase) * 0.08 * wobble);
        trace();
        if (hasCustomFill) { renderStack(drawR); trace(); }
        applyFinish(ctx, drawR, colorA, colorB, hueShift, bPalette, finish, sheen, rimThickness, true, false);
      } else if (form === 'double-ring') {
        const trace = () => { ctx.beginPath(); ctx.arc(0, 0, drawR, 0, Math.PI * 2); };
        ctx.rotate(b.spin);
        trace();
        if (hasCustomFill) { renderStack(drawR); trace(); }
        applyFinish(ctx, drawR, colorA, colorB, hueShift, bPalette, finish, sheen, rimThickness, true, false);
        ctx.scale(0.62 + Math.sin(t * 1.8 + b.phase) * 0.06, 0.62 + Math.cos(t * 1.5 + b.phase) * 0.06);
        trace();
        applyFinish(ctx, drawR * 0.72, colorB, colorA, hueShift + 35, bPalette, finish, sheen * 0.85, rimThickness * 0.85, true, false);
      } else if (form === 'spheres') {
        const trace = () => { ctx.beginPath(); ctx.arc(0, 0, drawR, 0, Math.PI * 2); };
        trace();
        if (hasCustomFill) { renderStack(drawR); trace(); }
        applyFinish(ctx, drawR, colorA, colorB, hueShift, bPalette, finish, sheen, rimThickness, false, hasCustomFill);
        ctx.fillStyle = bPalette.rimHighlight;
        ctx.globalAlpha *= 0.65;
        ctx.beginPath();
        ctx.ellipse(-drawR * 0.34, -drawR * 0.34, drawR * 0.24, drawR * 0.13, -0.7, 0, Math.PI * 2);
        ctx.fill();
      } else if (form === 'blobs') {
        const trace = () => traceOrganicBlob(ctx, drawR, t, b.phase, wobble, speedStretch);
        trace();
        if (hasCustomFill) { renderStack(drawR * 1.15); trace(); }
        applyFinish(ctx, drawR, colorA, colorB, hueShift, bPalette, finish, sheen, rimThickness, false, hasCustomFill);
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.beginPath();
        ctx.ellipse(-drawR * 0.28, -drawR * 0.32, drawR * 0.2, drawR * 0.1, -0.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (form === 'droplet') {
        const trace = () => traceDroplet(ctx, drawR * 0.88, cfg.interaction === 'rain');
        ctx.rotate(Math.sin(t * 1.5 + b.phase) * 0.18 * wobble);
        trace();
        if (hasCustomFill) { renderStack(drawR * 1.18); trace(); }
        applyFinish(ctx, drawR, colorA, colorB, hueShift, bPalette, finish, sheen, rimThickness, false, hasCustomFill);
        ctx.fillStyle = 'rgba(255,255,255,0.52)';
        ctx.beginPath();
        ctx.ellipse(-drawR * 0.22, -drawR * 0.12, drawR * 0.12, drawR * 0.22, 0.25, 0, Math.PI * 2);
        ctx.fill();
      } else if (form === 'hex') {
        const trace = () => traceHex(ctx, drawR);
        ctx.rotate(b.spin * 1.4);
        trace();
        if (hasCustomFill) { renderStack(drawR); trace(); }
        applyFinish(ctx, drawR, colorA, colorB, hueShift, bPalette, finish, sheen, rimThickness, false, hasCustomFill);
        ctx.strokeStyle = colorWithShift('#ffffff', 0, 0.32 * sheen);
        ctx.lineWidth = Math.max(0.8, rimThickness * 0.85);
        traceHex(ctx, drawR * 0.56);
        ctx.stroke();
      } else if (form === 'capsules') {
        const trace = () => traceCapsule(ctx, drawR * 0.68);
        ctx.rotate(Math.sin(t * 1.4 + b.phase) * 0.25 * wobble);
        trace();
        if (hasCustomFill) { renderStack(drawR * 1.15); trace(); }
        applyFinish(ctx, drawR * 0.8, colorA, colorB, hueShift, bPalette, finish, sheen, rimThickness, false, hasCustomFill);
        ctx.beginPath();
        ctx.arc(Math.sin(t * 3 + b.phase) * 4, drawR * 1.38, drawR * 0.18, 0, Math.PI * 2);
        ctx.fillStyle = colorWithShift(colorB, hueShift, 0.62);
        ctx.fill();
      } else if (form === 'jelly') {
        const trace = () => traceDripBell(ctx, drawR, t, b.phase, wobble);
        const pulse = 1 + Math.sin(t * 2.4 + b.phase) * 0.08 * wobble;
        ctx.scale(pulse, 1 / pulse);
        trace();
        if (hasCustomFill) { renderStack(drawR * 1.05); trace(); }
        applyFinish(ctx, drawR, colorA, colorB, hueShift, bPalette, finish, sheen, rimThickness, false, hasCustomFill);
        ctx.strokeStyle = colorWithShift(colorA, hueShift, 0.48);
        ctx.lineWidth = Math.max(1, 1.2 * rimThickness);
        for (let j = -1; j <= 1; j += 1) {
          const tx = j * drawR * 0.42;
          const wave = Math.sin(t * 3.1 + b.phase + j) * drawR * 0.18 * wobble;
          ctx.beginPath();
          ctx.moveTo(tx, drawR * 0.2);
          ctx.quadraticCurveTo(tx + wave, drawR * 0.72, tx - wave * 0.5, drawR * 1.25);
          ctx.stroke();
        }
      }

      ctx.restore();
    }

    if (hasBlur) ctx.filter = 'none';
    ctx.restore();

    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const pt = particles[i];
      pt.x += pt.vx;
      pt.y += pt.vy;
      pt.vx *= 0.94;
      pt.vy *= 0.94;
      pt.life -= dt / pt.maxLife;
      if (pt.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.life);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.r * pt.life, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    pointer.vx *= 0.86;
    pointer.vy *= 0.86;
    scheduleNextFrame();
  }

  function start() {
    if (!canvas || !ctx || running) return;
    running = true;
    resize();
    if (userAvatarUrl) ensureUserAvatarSprite(userAvatarUrl);
    if (bubbles.length === 0) {
      bubbles = Array.from({ length: effectiveCount() }, () => createBubble(width, height, true, cfg.interaction === 'rain'));
    }
    window.addEventListener('resize', resize, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    document.addEventListener('pointerleave', onPointerLeave, { passive: true });
    document.addEventListener('visibilitychange', onVisibility);
    startLoop();
  }

  function stop() {
    if (!running) return;
    running = false;
    stopLoop();
    if (scrollResumeTimerId) {
      window.clearTimeout(scrollResumeTimerId);
      scrollResumeTimerId = 0;
    }
    window.removeEventListener('resize', resize);
    window.removeEventListener('scroll', onScroll);
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerdown', onPointerDown);
    document.removeEventListener('pointerleave', onPointerLeave);
    document.removeEventListener('visibilitychange', onVisibility);
  }

  return {
    start,
    stop,
    isRunning: () => running,
    setConfig(next) {
      const prevBlur = (cfg.blur || 0) > 0.05;
      cfg = { ...DEFAULT_BUBBLE_LAB_CONFIG, ...(next || {}) };
      const nowBlur = (cfg.blur || 0) > 0.05;
      if (running && prevBlur !== nowBlur) resize();
    },
    setUserAvatarUrl(url) {
      if (url) ensureUserAvatarSprite(url);
    },
  };
}
