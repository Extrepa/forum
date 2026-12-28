/**
 * Centralized limits and SVG sanitization helpers for Forum media & Errl Designer cloud sync.
 */

export const PROFILE_GALLERY_DISPLAY_LIMIT = 10;
export const ERRL_DESIGNS_MAX = 30;
export const POSTED_MEDIA_QUERY_LIMIT = 120;
export const MAX_ERRL_SVG_BYTES = 262144; // 256 KB
export const MAX_ERRL_STATE_BYTES = 131072; // 128 KB

/**
 * Validates and sanitizes an Errl Designer SVG string before storing in R2.
 * Strips script/foreignObject elements, javascript: URLs, and inline event handlers.
 * Returns { ok: true, svg } or { ok: false, error }.
 */
export function sanitizeErrlSvg(rawSvg) {
  if (typeof rawSvg !== 'string') {
    return { ok: false, error: 'Missing SVG content.' };
  }
  const trimmed = rawSvg.trim();
  if (!trimmed || !/<svg[\s>]/i.test(trimmed) || !/<\/svg>\s*$/i.test(trimmed)) {
    return { ok: false, error: 'Invalid SVG markup.' };
  }

  let safe = trimmed
    // Remove script blocks and foreignObject blocks completely
    .replace(/<script\b[\s\S]*?<\/script>/gi, '')
    .replace(/<script\b[^>]*\/>/gi, '')
    .replace(/<foreignObject\b[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/<foreignObject\b[^>]*\/>/gi, '')
    // Strip inline event handler attributes (on*="..." or on*='...' or unquoted)
    .replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    // Neutralize javascript: and data:text/html URIs in href/xlink:href/src
    .replace(/((?:xlink:)?href|src)\s*=\s*(["'])\s*(?:javascript:|data:text\/html)[^"']*\2/gi, '$1=$2#$2');

  const byteLen = new TextEncoder().encode(safe).byteLength;
  if (byteLen > MAX_ERRL_SVG_BYTES) {
    return { ok: false, error: `SVG is too large (max ${Math.round(MAX_ERRL_SVG_BYTES / 1024)} KB).` };
  }

  return { ok: true, svg: safe };
}
