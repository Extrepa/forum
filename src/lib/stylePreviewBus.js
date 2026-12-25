'use client';

export const STYLE_PREVIEW_EVENT = 'errl:style-preview-changed';

let previewState = null;

function notifyPreviewChanged() {
  if (typeof window === 'undefined') return;
  try {
    window.dispatchEvent(new Event(STYLE_PREVIEW_EVENT));
  } catch {
    // ignore
  }
}

/**
 * In-memory live preview overrides for UI/FX settings.
 * Never writes to localStorage, cookies, or the network — closing or navigating
 * away without explicitly saving automatically clears preview overrides.
 */
export function getStylePreview() {
  return previewState;
}

export function setStylePreview(patch) {
  if (!patch || typeof patch !== 'object') return;
  previewState = { ...(previewState || {}), ...patch };
  notifyPreviewChanged();
}

export function clearStylePreview(keys = null) {
  if (!previewState) return;
  if (Array.isArray(keys)) {
    const next = { ...previewState };
    for (const key of keys) {
      delete next[key];
    }
    previewState = Object.keys(next).length > 0 ? next : null;
  } else {
    previewState = null;
  }
  notifyPreviewChanged();
}
