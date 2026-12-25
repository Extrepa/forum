const KEY = "errl_boombox_v1";

export const BOOMBOX_WAVE_KEY = 'errl_boombox_wave_border';
export const BOOMBOX_WAVE_OPTS_KEY = 'errl_boombox_wave_opts_v2';
export const BOOMBOX_WAVE_EVENT = 'errl:boombox-wave-changed';

export const DEFAULT_WAVE_OPTS = {
  shape: 'sine',
  band: 'mid',
  style: 'neon', // 'neon' | 'rainbow' | 'heat' | 'color'
  color: '#ec4899',
  gain: 0.5,
  freq: 0.8,
  thickness: 1.5,
  pulseCorners: false,
};

export function readBoomboxWavePrefs() {
  if (typeof window === 'undefined') {
    return { enabled: false, opts: { ...DEFAULT_WAVE_OPTS } };
  }
  let enabled = false;
  let opts = { ...DEFAULT_WAVE_OPTS };
  try {
    enabled = window.localStorage.getItem(BOOMBOX_WAVE_KEY) === '1';
    const raw = window.localStorage.getItem(BOOMBOX_WAVE_OPTS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        opts = { ...DEFAULT_WAVE_OPTS, ...parsed };
      }
    }
  } catch {
    // ignore
  }
  return { enabled, opts };
}

export function saveBoomboxWavePrefs({ enabled, opts }) {
  if (typeof window === 'undefined') return;
  try {
    if (enabled !== undefined) {
      window.localStorage.setItem(BOOMBOX_WAVE_KEY, enabled ? '1' : '0');
    }
    if (opts !== undefined) {
      window.localStorage.setItem(BOOMBOX_WAVE_OPTS_KEY, JSON.stringify({ ...DEFAULT_WAVE_OPTS, ...opts }));
    }
    window.dispatchEvent(new Event(BOOMBOX_WAVE_EVENT));
  } catch {
    // ignore
  }
}

export function loadBoomboxState() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function saveBoomboxState(state) {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // ignore
  }
}

export function clearBoomboxState() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // ignore
  }
}
