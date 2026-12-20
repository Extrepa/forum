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

export async function getSessionTokens() {
  const cookieStore = await cookies();
  const all = typeof cookieStore.getAll === 'function' ? cookieStore.getAll(COOKIE_NAME) : [];
  const seen = new Set();
  const tokens = [];
  for (const item of all) {
    const val = String(item?.value || '').trim();
    if (val && !seen.has(val)) {
      seen.add(val);
      tokens.push(val);
    }
  }
  if (tokens.length === 0) {
    const single = cookieStore.get(COOKIE_NAME)?.value;
    if (single) tokens.push(single);
  }
  return tokens;
}

export async function getSessionToken() {
  const tokens = await getSessionTokens();
  return tokens[0] ?? null;
}

export function setSessionCookie(response, token, request = null) {
  const domain = resolveCookieDomain(request);
  const maxAge = 60 * 60 * 24 * 365;

  if (domain) {
    // Expire any legacy host-only errl_forum_session cookie so it cannot shadow the .errl.wtf cookie
    response.headers.append(
      'Set-Cookie',
      `${COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax; Secure`
    );
    response.headers.append(
      'Set-Cookie',
      `${COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; Domain=${domain}; Max-Age=${maxAge}; HttpOnly; SameSite=Lax; Secure`
    );
    return;
  }

  response.cookies.set({
    name: COOKIE_NAME,
    value: token,
    httpOnly: true,
    sameSite: 'lax',
    secure: false,
    path: '/',
    maxAge
  });
}

export function clearSessionCookie(response, request = null) {
  const domain = resolveCookieDomain(request);
  response.headers.append(
    'Set-Cookie',
    `${COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax${domain ? '; Secure' : ''}`
  );
  if (domain) {
    response.headers.append(
      'Set-Cookie',
      `${COOKIE_NAME}=; Path=/; Domain=${domain}; Max-Age=0; HttpOnly; SameSite=Lax; Secure`
    );
  }
}
