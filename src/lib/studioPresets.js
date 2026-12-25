export const STUDIO_PRESETS_KEY = 'errl_forum_studio_presets_v1';
export const STUDIO_PRESETS_EVENT = 'errl:studio-presets-changed';
const MAX_PRESETS = 20;

function safeArray(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item) => item && typeof item === 'object' && typeof item.id === 'string' && typeof item.name === 'string' && item.snapshot && typeof item.snapshot === 'object')
    .slice(0, MAX_PRESETS);
}

export function readStudioPresets() {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STUDIO_PRESETS_KEY);
    if (!raw) return [];
    return safeArray(JSON.parse(raw));
  } catch {
    return [];
  }
}

function writeStudioPresets(list) {
  if (typeof window === 'undefined') return [];
  const next = safeArray(list);
  try {
    window.localStorage.setItem(STUDIO_PRESETS_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event(STUDIO_PRESETS_EVENT));
  } catch {
    // ignore storage errors
  }
  return next;
}

export function saveStudioPreset(rawName, snapshot) {
  const name = String(rawName || '').trim().slice(0, 32);
  if (!name || !snapshot || typeof snapshot !== 'object') {
    return { ok: false, error: 'Enter a preset name.', presets: readStudioPresets(), preset: null };
  }

  const current = readStudioPresets();
  const normalized = name.toLowerCase();
  const existingIdx = current.findIndex((p) => p.name.toLowerCase() === normalized);
  const now = Date.now();
  const cleanSnapshot = {
    colorMode: Number(snapshot.colorMode ?? 0),
    borderColor: typeof snapshot.borderColor === 'string' ? snapshot.borderColor : '#34e1ff',
    invertColors: Boolean(snapshot.invertColors),
    avatarFrameMode: typeof snapshot.avatarFrameMode === 'string' ? snapshot.avatarFrameMode : 'glow',
    borderFxMode: typeof snapshot.borderFxMode === 'string' ? snapshot.borderFxMode : 'off',
    borderFxOpts: snapshot.borderFxOpts && typeof snapshot.borderFxOpts === 'object' ? { ...snapshot.borderFxOpts } : {},
    headerSnakeEnabled: Boolean(snapshot.headerSnakeEnabled),
    portalFxEnabled: Boolean(snapshot.portalFxEnabled),
    backdropFx: snapshot.backdropFx && typeof snapshot.backdropFx === 'object' ? { ...snapshot.backdropFx } : {},
  };

  let saved;
  let next;
  if (existingIdx >= 0) {
    saved = { ...current[existingIdx], name, snapshot: cleanSnapshot, updatedAt: now };
    next = [...current];
    next[existingIdx] = saved;
  } else {
    const id = (typeof crypto !== 'undefined' && crypto?.randomUUID)
      ? crypto.randomUUID()
      : `preset-${now}-${Math.random().toString(36).slice(2, 7)}`;
    saved = { id, name, snapshot: cleanSnapshot, createdAt: now, updatedAt: now };
    next = [saved, ...current].slice(0, MAX_PRESETS);
  }

  return { ok: true, preset: saved, presets: writeStudioPresets(next) };
}

export function deleteStudioPreset(id) {
  if (!id) return readStudioPresets();
  const current = readStudioPresets();
  const next = current.filter((p) => p.id !== id);
  return writeStudioPresets(next);
}
