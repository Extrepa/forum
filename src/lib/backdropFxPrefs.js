export const FX_COOKIE_NAME = 'errl_fx_v1';
export const PORTAL_SETTINGS_STORAGE_KEY = 'errl_portal_settings_v1';
export const FX_SESSION_CACHE_KEY = 'errl_portal_fx_cache_v1';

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
};

export const THEME_STUDIO_PRESETS = [
  {
    id: 'rainbow',
    label: 'Errl Rainbow',
    colorMode: 0,
    borderColor: '#34e1ff',
    invertColors: false,
    hueEnabled: false,
    hueDeg: 0,
    satPct: 100,
    stars: true,
    vignette: true,
    rbEnabled: true,
    rbMode: 'ambient',
    rbDensity: 1.0,
    rbSpeed: 1.0,
  },
  {
    id: 'mono',
    label: 'Calm Mono',
    colorMode: 1,
    borderColor: '#e5eef7',
    invertColors: false,
    hueEnabled: false,
    hueDeg: 0,
    satPct: 80,
    stars: true,
    vignette: true,
    rbEnabled: true,
    rbMode: 'ambient',
    rbDensity: 0.7,
    rbSpeed: 0.8,
  },
  {
    id: 'cyber-cyan',
    label: 'Cyber Cyan',
    colorMode: 2,
    borderColor: '#34e1ff',
    invertColors: false,
    hueEnabled: true,
    hueDeg: 185,
    satPct: 120,
    stars: true,
    vignette: true,
    rbEnabled: true,
    rbMode: 'ambient',
    rbDensity: 1.1,
    rbSpeed: 1.1,
  },
  {
    id: 'ultraviolet',
    label: 'Ultraviolet',
    colorMode: 2,
    borderColor: '#b026ff',
    invertColors: false,
    hueEnabled: true,
    hueDeg: 270,
    satPct: 135,
    stars: true,
    vignette: true,
    rbEnabled: true,
    rbMode: 'classic',
    rbDensity: 1.2,
    rbSpeed: 1.0,
  },
  {
    id: 'acid-lime',
    label: 'Acid Lime',
    colorMode: 2,
    borderColor: '#00f5a0',
    invertColors: false,
    hueEnabled: true,
    hueDeg: 115,
    satPct: 130,
    stars: true,
    vignette: true,
    rbEnabled: true,
    rbMode: 'pop',
    rbDensity: 1.2,
    rbSpeed: 1.25,
  },
  {
    id: 'sunset-ember',
    label: 'Sunset Ember',
    colorMode: 2,
    borderColor: '#ff6b00',
    invertColors: false,
    hueEnabled: true,
    hueDeg: 35,
    satPct: 140,
    stars: true,
    vignette: true,
    rbEnabled: true,
    rbMode: 'ambient',
    rbDensity: 1.0,
    rbSpeed: 0.9,
  },
  {
    id: 'inverted',
    label: 'Inverted Light',
    colorMode: 0,
    borderColor: '#34e1ff',
    invertColors: true,
    hueEnabled: false,
    hueDeg: 0,
    satPct: 100,
    stars: true,
    vignette: false,
    rbEnabled: true,
    rbMode: 'ambient',
    rbDensity: 0.9,
    rbSpeed: 1.0,
  },
];

function readCookie(name) {
  if (typeof document === 'undefined') return null;
  const parts = document.cookie ? document.cookie.split('; ') : [];
  for (const part of parts) {
    const idx = part.indexOf('=');
    if (idx > 0 && part.slice(0, idx) === name) {
      try {
        return decodeURIComponent(part.slice(idx + 1));
      } catch {
        return null;
      }
    }
  }
  return null;
}

function normalizeBackdropFx(raw) {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_BACKDROP_FX };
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

  return {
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
}

export function readBackdropFxPrefs() {
  if (typeof window === 'undefined') return { ...DEFAULT_BACKDROP_FX };
  try {
    const cookieRaw = readCookie(FX_COOKIE_NAME);
    if (cookieRaw) {
      const parsed = JSON.parse(cookieRaw);
      if (parsed && typeof parsed === 'object') {
        return normalizeBackdropFx(parsed);
      }
    }
  } catch {
    // ignore malformed cookie
  }
  return { ...DEFAULT_BACKDROP_FX };
}

export function saveBackdropFxPrefs(input) {
  if (typeof window === 'undefined') return;
  const next = normalizeBackdropFx(input);

  const compact = {
    h: next.hueDeg,
    s: next.satPct,
    b: next.brightPct,
    he: next.hueEnabled ? 1 : 0,
    vg: next.vignette ? 1 : 0,
    st: next.stars ? 1 : 0,
    rb: next.rbEnabled ? 1 : 0,
    rbm: next.rbMode,
    rbs: next.rbSpeed,
    rbd: next.rbDensity,
    rba: next.rbAlpha,
    rbw: next.rbWobble,
    rbat: next.rbAttract ? 1 : 0,
    rbrip: next.rbRipples ? 1 : 0,
    pr: next.preset || 'atmospheric',
  };

  try {
    const host = window.location.hostname.toLowerCase();
    const domainAttr = host === 'errl.wtf' || host.endsWith('.errl.wtf') ? '; Domain=.errl.wtf' : '';
    const secureAttr = window.location.protocol === 'https:' ? '; Secure' : '';
    document.cookie = `${FX_COOKIE_NAME}=${encodeURIComponent(JSON.stringify(compact))}; Path=/; Max-Age=31536000; SameSite=Lax${domainAttr}${secureAttr}`;
  } catch {
    // ignore cookie errors
  }

  try {
    let existing = {};
    const raw = window.localStorage.getItem(PORTAL_SETTINGS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') existing = parsed;
    }
    const merged = {
      ...existing,
      flags: { ...(existing.flags || {}), risingBubbles: next.rbEnabled },
      ui: {
        ...(existing.ui || {}),
        bgStars: next.stars ? '1' : '0',
        bgVignette: next.vignette ? '1' : '0',
      },
      rb: {
        ...(existing.rb || {}),
        interactionMode: next.rbMode,
        density: next.rbDensity,
        speed: next.rbSpeed,
        alpha: next.rbAlpha,
        wobble: next.rbWobble,
        attract: next.rbAttract,
        ripples: next.rbRipples,
      },
      hue: {
        ...(existing.hue || {}),
        layers: {
          ...(existing.hue?.layers || {}),
          background: {
            ...(existing.hue?.layers?.background || {}),
            enabled: next.hueEnabled,
            hue: next.hueDeg,
            saturation: next.satPct / 100,
            intensity: 1,
          },
        },
      },
    };
    window.localStorage.setItem(PORTAL_SETTINGS_STORAGE_KEY, JSON.stringify(merged));
  } catch {
    // ignore storage errors
  }

  try {
    window.sessionStorage.removeItem(FX_SESSION_CACHE_KEY);
  } catch {
    // ignore
  }

  try {
    window.dispatchEvent(new Event('errl:fx-changed'));
  } catch {
    // ignore
  }
}

export function detectThemeStudioPreset(uiState, backdropFx) {
  const mode = Number(uiState?.colorTheme ?? 0);
  const border = String(uiState?.borderColor || '#34e1ff').toLowerCase();
  const invert = Boolean(uiState?.invertColors);
  const fx = normalizeBackdropFx(backdropFx);

  for (const preset of THEME_STUDIO_PRESETS) {
    const borderMatches = mode !== 2 || preset.borderColor.toLowerCase() === border;
    if (
      preset.colorMode === mode &&
      borderMatches &&
      preset.invertColors === invert &&
      preset.hueEnabled === fx.hueEnabled &&
      (!preset.hueEnabled || (preset.hueDeg === fx.hueDeg && preset.satPct === fx.satPct)) &&
      preset.stars === fx.stars &&
      preset.vignette === fx.vignette &&
      preset.rbEnabled === fx.rbEnabled &&
      preset.rbMode === fx.rbMode &&
      Math.abs(preset.rbDensity - fx.rbDensity) < 0.05 &&
      Math.abs(preset.rbSpeed - fx.rbSpeed) < 0.05
    ) {
      return preset.id;
    }
  }
  return 'custom';
}
