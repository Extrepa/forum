import { cookies } from 'next/headers';

const COOKIE_NAME = 'errl_forum_session';

function resolveCookieDomain(request) {
  try {
    const rawHost =
      request?.headers?.get?.('x-forwarded-host') ||
      request?.headers?.get?.('host') ||
      (request?.url ? new URL(request.url).hostname : '');
    const host = String(rawHost || '').split(':')[0].trim().toLowerCase();
    if (host === 'errl.wtf' || host.endsWith('.errl.wtf')) {
      return '.errl.wtf';
    }
  } catch {
    // fallback to host-only cookie
  }
  return undefined;
}

export async function getSessionToken() {
  const cookieStore = await cookies();
  return cookieStore.get(COOKIE_NAME)?.value ?? null;
}

export function setSessionCookie(response, token, request = null) {
  const domain = resolveCookieDomain(request);
  response.cookies.set({
    name: COOKIE_NAME,
    value: token,
    httpOnly: true,
    sameSite: 'lax',
    secure: Boolean(domain),
    ...(domain ? { domain } : {}),
    path: '/',
    maxAge: 60 * 60 * 24 * 365
  });
}

export function clearSessionCookie(response, request = null) {
  const domain = resolveCookieDomain(request);
  response.cookies.set({
    name: COOKIE_NAME,
    value: '',
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 0
  });
  if (domain) {
    response.cookies.set({
      name: COOKIE_NAME,
      value: '',
      httpOnly: true,
      sameSite: 'lax',
      secure: true,
      domain,
      path: '/',
      maxAge: 0
    });
  }
}
