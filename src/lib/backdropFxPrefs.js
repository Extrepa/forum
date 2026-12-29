import {
  DEFAULT_BUBBLE_LAB_CONFIG,
  deserializeCompactBubbleLab,
  normalizeBubbleLabConfig,
} from './bubbleLabConfig';

export const FORUM_BACKDROP_FX_KEY = 'errl_forum_backdrop_fx_v1';

export const DEFAULT_BACKDROP_FX = {
  hueDeg: 0,
  satPct: 100,
  brightPct: 104,
  hueEnabled: false,
  vignette: true,
  stars: true,
  rbEnabled: true,
  rbMode: 'ambient',
  rbSpeed: 1.0,
  rbDensity: 1.0,
  rbAlpha: 0.95,
  rbWobble: 1.0,
  rbAttract: true,
  rbRipples: true,
  preset: 'atmospheric',
  bubbleLab: { ...DEFAULT_BUBBLE_LAB_CONFIG },
};

export function normalizeBackdropFx(raw) {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_BACKDROP_FX, bubbleLab: { ...DEFAULT_BUBBLE_LAB_CONFIG } };
  }
  const mode = raw.rbMode === 'pop' || raw.rbm === 'pop'
    ? 'pop'
    : (raw.rbMode === 'classic' || raw.rbm === 'classic' ? 'classic' : 'ambient');

  const hueRaw = raw.hueDeg ?? raw.h;
  const satRaw = raw.satPct ?? raw.s;
  const brightRaw = raw.brightPct ?? raw.b;
  const speedRaw = raw.rbSpeed ?? raw.rbs;
  const densityRaw = raw.rbDensity ?? raw.rbd;
  const alphaRaw = raw.rbAlpha ?? raw.rba;
  const wobbleRaw = raw.rbWobble ?? raw.rbw;

  const base = {
    hueDeg: Number.isFinite(Number(hueRaw)) ? ((Math.round(Number(hueRaw)) % 360) + 360) % 360 : DEFAULT_BACKDROP_FX.hueDeg,
    satPct: Number.isFinite(Number(satRaw)) ? Math.max(0, Math.min(200, Math.round(Number(satRaw)))) : DEFAULT_BACKDROP_FX.satPct,
    brightPct: Number.isFinite(Number(brightRaw)) ? Math.max(60, Math.min(160, Math.round(Number(brightRaw)))) : DEFAULT_BACKDROP_FX.brightPct,
    hueEnabled: raw.hueEnabled !== undefined ? Boolean(raw.hueEnabled) : Boolean(raw.he),
    vignette: raw.vignette !== undefined ? Boolean(raw.vignette) : raw.vg !== 0,
    stars: raw.stars !== undefined ? Boolean(raw.stars) : raw.st !== 0,
    rbEnabled: raw.rbEnabled !== undefined ? Boolean(raw.rbEnabled) : raw.rb !== 0,
    rbMode: mode,
    rbSpeed: Number.isFinite(Number(speedRaw)) ? Math.max(0.25, Math.min(2.5, Number(speedRaw))) : DEFAULT_BACKDROP_FX.rbSpeed,
    rbDensity: Number.isFinite(Number(densityRaw)) ? Math.max(0.3, Math.min(2.0, Number(densityRaw))) : DEFAULT_BACKDROP_FX.rbDensity,
    rbAlpha: Number.isFinite(Number(alphaRaw)) ? Math.max(0.15, Math.min(1, Number(alphaRaw))) : DEFAULT_BACKDROP_FX.rbAlpha,
    rbWobble: Number.isFinite(Number(wobbleRaw)) ? Math.max(0, Math.min(2.5, Number(wobbleRaw))) : DEFAULT_BACKDROP_FX.rbWobble,
    rbAttract: raw.rbAttract !== undefined ? Boolean(raw.rbAttract) : raw.rbat !== 0,
    rbRipples: raw.rbRipples !== undefined ? Boolean(raw.rbRipples) : raw.rbrip !== 0,
    preset: typeof raw.preset === 'string' ? raw.preset : (typeof raw.pr === 'string' ? raw.pr : 'atmospheric'),
  };

  const bubbleLab = (raw.bubbleLab && typeof raw.bubbleLab === 'object')
    ? normalizeBubbleLabConfig(raw.bubbleLab)
    : (raw.bl && typeof raw.bl === 'object')
      ? deserializeCompactBubbleLab(raw.bl, base)
      : deserializeCompactBubbleLab(null, base);

  return {
    ...base,
    bubbleLab,
  };
}

/**
 * Forum-only backdrop preferences (`localStorage.errl_forum_backdrop_fx_v1`).
 * Intentionally decoupled from errl.wtf's `errl_fx_v1` cookie and
 * `errl_portal_settings_v1` so Forum tweaks never overwrite main Portal settings.
 */
export function readBackdropFxPrefs() {
  if (typeof window === 'undefined') return { ...DEFAULT_BACKDROP_FX };
  try {
    const raw = window.localStorage.getItem(FORUM_BACKDROP_FX_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        return normalizeBackdropFx(parsed);
      }
    }
  } catch {
    // ignore malformed storage
  }
  return { ...DEFAULT_BACKDROP_FX };
}

export function saveBackdropFxPrefs(input) {
  if (typeof window === 'undefined') return;
  const next = normalizeBackdropFx(input);
  try {
    window.localStorage.setItem(FORUM_BACKDROP_FX_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  try {
    window.dispatchEvent(new Event('errl:fx-changed'));
  } catch {
    // ignore
  }
}

export function resetForumBackdropFxPrefs() {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(FORUM_BACKDROP_FX_KEY);
  } catch {
    // ignore storage errors
  }
  try {
    window.dispatchEvent(new Event('errl:fx-changed'));
  } catch {
    // ignore
  }
}
