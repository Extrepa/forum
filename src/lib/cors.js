import { NextResponse } from 'next/server';

export const ALLOWED_ORIGINS = new Set([
  'https://errl.wtf',
  'https://www.errl.wtf',
  'https://forum.errl.wtf',
  'https://errl-portal-forum-preview.extrepatho.workers.dev',
  'https://errl-portal-forum.extrepatho.workers.dev',
  'http://127.0.0.1:5174',
  'http://localhost:5174',
  'http://127.0.0.1:3000',
  'http://localhost:3000',
]);

export function getCorsHeaders(
  request,
  {
    methods = 'GET, POST, OPTIONS',
    credentials = true,
    extraHeaders = {},
  } = {}
) {
  const origin = request?.headers?.get?.('origin') || '';
  const headers = {
    Vary: 'Origin',
    ...extraHeaders,
  };
  if (ALLOWED_ORIGINS.has(origin)) {
    headers['Access-Control-Allow-Origin'] = origin;
    headers['Access-Control-Allow-Methods'] = methods;
    headers['Access-Control-Allow-Headers'] = 'Content-Type';
    if (credentials) {
      headers['Access-Control-Allow-Credentials'] = 'true';
    }
  }
  return headers;
}

export function corsPreflight(request, options = {}) {
  return new NextResponse(null, {
    status: 204,
    headers: getCorsHeaders(request, options),
  });
}

/**
 * CSRF guard for cookie-authenticated cross-origin POST routes.
 * Allows same-origin requests (no Origin or matching origin) and explicitly
 * allowlisted Errl origins; rejects unknown cross-origin callers.
 */
export function rejectDisallowedOrigin(request, corsOptions = {}) {
  const origin = request?.headers?.get?.('origin');
  if (!origin) return null;
  if (ALLOWED_ORIGINS.has(origin)) return null;
  return NextResponse.json(
    { error: 'Origin not allowed.' },
    { status: 403, headers: getCorsHeaders(request, corsOptions) }
  );
}

/**
 * Validates a ?next= return URL so login/signup can bounce users straight back
 * to the Errl Portal or Forum route they came from without allowing open redirects.
 */
export function resolveSafeNextUrl(rawNext) {
  const value = String(rawNext || '').trim();
  if (!value) return null;
  if (value.startsWith('/') && !value.startsWith('//')) {
    return value;
  }
  try {
    const parsed = new URL(value);
    if (ALLOWED_ORIGINS.has(parsed.origin)) {
      return parsed.href;
    }
  } catch {
    return null;
  }
  return null;
}
