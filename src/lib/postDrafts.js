// Lightweight per-section post draft persistence in localStorage.
// Keyed by the form's `action` path (e.g. /api/devlog, /api/threads) so
// drafts in one section never collide with another.

const PREFIX = 'errl_post_draft_v1:';
const EXTRA_FIELDS = ['url', 'tags', 'github_url', 'demo_url', 'links'];

export function draftKeyForForm(form, bodyName = 'body') {
  if (!form) return null;
  const action = form.getAttribute('action') || window.location.pathname || 'post';
  return `${PREFIX}${action}:${bodyName}`;
}

export function readFormDraft(form, bodyName = 'body') {
  if (!form) return null;
  const titleEl = form.querySelector('[name="title"]');
  const bodyEl = form.querySelector(`[name="${bodyName}"]`);
  const title = titleEl ? String(titleEl.value || '') : '';
  const body = bodyEl ? String(bodyEl.value || '') : '';
  const extras = {};
  for (const field of EXTRA_FIELDS) {
    const el = form.querySelector(`[name="${field}"]`);
    if (el && String(el.value || '').trim()) {
      extras[field] = String(el.value);
    }
  }
  return { title, body, extras, savedAt: Date.now() };
}

export function saveDraft(key, draft) {
  if (!key || typeof window === 'undefined') return false;
  const hasContent =
    Boolean(String(draft?.title || '').trim()) ||
    Boolean(String(draft?.body || '').trim()) ||
    Object.keys(draft?.extras || {}).length > 0;
  if (!hasContent) return false;
  try {
    window.localStorage.setItem(key, JSON.stringify(draft));
    return true;
  } catch {
    return false;
  }
}

export function loadDraft(key) {
  if (!key || typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearDraft(key) {
  if (!key || typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(key);
  } catch {
    // ignore storage errors
  }
}

export function formatDraftAge(savedAt) {
  const ts = Number(savedAt);
  if (!ts || Number.isNaN(ts)) return 'recently';
  const sec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (sec < 60) return 'just now';
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const day = Math.floor(hr / 24);
  return `${day}d ago`;
}
