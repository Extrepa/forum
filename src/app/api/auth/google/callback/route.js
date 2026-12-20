import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { getDb } from '../../../../../lib/db';
import { getSessionUser } from '../../../../../lib/auth';
import { createToken } from '../../../../../lib/tokens';
import { setSessionCookie } from '../../../../../lib/session';
import { normalizeEmail } from '../../../../../lib/passwords';
import { resolveSafeNextUrl } from '../../../../../lib/cors';
import { generateRandomToken, getAuthEnv, resolveSiteBaseUrl, sha256Hex } from '../../../../../lib/authTokens';

export const dynamic = 'force-dynamic';

const OAUTH_COOKIE = 'errl_google_oauth';
const PENDING_COOKIE = 'errl_google_pending';
const PENDING_TTL_MS = 20 * 60 * 1000; // 20 minutes

export async function GET(request) {
  const env = await getAuthEnv();
  const baseUrl = resolveSiteBaseUrl(request.url, env.SITE_URL);
  const isHttps = baseUrl.startsWith('https://');

  const failRedirect = (reason) => {
    const res = NextResponse.redirect(`${baseUrl}/?auth_error=${encodeURIComponent(reason)}`);
    res.cookies.set({ name: OAUTH_COOKIE, value: '', path: '/', maxAge: 0 });
    return res;
  };

  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) {
    return failRedirect('google_not_configured');
  }

  const reqUrl = new URL(request.url);
  if (reqUrl.searchParams.get('error')) {
    return failRedirect('google_cancelled');
  }

  const code = reqUrl.searchParams.get('code') || '';
  const returnedState = reqUrl.searchParams.get('state') || '';

  const cookieStore = await cookies();
  let saved = null;
  try {
    saved = JSON.parse(cookieStore.get(OAUTH_COOKIE)?.value || 'null');
  } catch {
    saved = null;
  }

  if (!code || !returnedState || !saved?.state || saved.state !== returnedState || !saved?.verifier) {
    return failRedirect('google_state_mismatch');
  }

  try {
    const redirectUri = `${baseUrl}/api/auth/google/callback`;
    const tokenBody = new URLSearchParams();
    tokenBody.set('client_id', env.GOOGLE_CLIENT_ID);
    tokenBody.set('client_secret', env.GOOGLE_CLIENT_SECRET);
    tokenBody.set('code', code);
    tokenBody.set('code_verifier', saved.verifier);
    tokenBody.set('grant_type', 'authorization_code');
    tokenBody.set('redirect_uri', redirectUri);

    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: tokenBody.toString(),
    });
    if (!tokenRes.ok) {
      return failRedirect('google_token_exchange_failed');
    }
    const tokenJson = await tokenRes.json();
    const accessToken = tokenJson?.access_token;
    if (!accessToken) {
      return failRedirect('google_token_missing');
    }

    const userinfoRes = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!userinfoRes.ok) {
      return failRedirect('google_profile_failed');
    }
    const profile = await userinfoRes.json();
    const googleSub = String(profile?.sub || '').trim();
    const emailRaw = String(profile?.email || '').trim();
    const emailNorm = emailRaw ? normalizeEmail(emailRaw) : '';
    const emailVerified = Boolean(profile?.email_verified);
    const firstName = String(profile?.given_name || '').trim();
    const lastName = String(profile?.family_name || '').trim();

    if (!googleSub || !emailNorm) {
      return failRedirect('google_email_missing');
    }

    const db = await getDb();

    // Explicit account linking flow from Account Settings (/api/auth/google?intent=link)
    if (saved.intent === 'link') {
      const currentUser = await getSessionUser();
      if (!currentUser) {
        return failRedirect('google_link_requires_login');
      }
      const existingOwner = await db
        .prepare('SELECT id FROM users WHERE google_sub = ? AND id != ?')
        .bind(googleSub, currentUser.id)
        .first()
        .catch(() => null);
      if (existingOwner) {
        const res = NextResponse.redirect(`${baseUrl}/account?tab=account&google_link_error=already_linked`);
        res.cookies.set({ name: OAUTH_COOKIE, value: '', path: '/', maxAge: 0 });
        return res;
      }
      await db.prepare('UPDATE users SET google_sub = ? WHERE id = ?').bind(googleSub, currentUser.id).run();
      const res = NextResponse.redirect(`${baseUrl}/account?tab=account&google_linked=1`);
      res.cookies.set({ name: OAUTH_COOKIE, value: '', path: '/', maxAge: 0 });
      return res;
    }

    let user = null;

    // 1. Match by google_sub first
    try {
      user = await db
        .prepare('SELECT id, username, role, email, google_sub, default_landing_page, is_deleted FROM users WHERE google_sub = ?')
        .bind(googleSub)
        .first();
    } catch {
      user = null;
    }

    // 2. Otherwise match by verified email and link google_sub
    if (!user && emailVerified) {
      try {
        user = await db
          .prepare('SELECT id, username, role, email, google_sub, default_landing_page, is_deleted FROM users WHERE email_norm = ?')
          .bind(emailNorm)
          .first();
      } catch {
        user = await db
          .prepare('SELECT id, username, role, email, default_landing_page, is_deleted FROM users WHERE email_norm = ?')
          .bind(emailNorm)
          .first();
      }
      if (user && !user.is_deleted && !user.google_sub) {
        try {
          await db.prepare('UPDATE users SET google_sub = ? WHERE id = ?').bind(googleSub, user.id).run();
        } catch {
          // ignore if migration hasn't run yet
        }
      }
    }

    if (user && user.is_deleted) {
      return failRedirect('account_disabled');
    }

    const safeNext = resolveSafeNextUrl(saved.next);

    // Existing Errl user: sign them right in!
    if (user) {
      const newToken = createToken();
      if (user.role === 'admin') {
        try {
          await db
            .prepare('INSERT INTO admin_sessions (token, user_id, created_at) VALUES (?, ?, ?)')
            .bind(newToken, user.id, Date.now())
            .run();
        } catch {
          await db.prepare('UPDATE users SET session_token = ? WHERE id = ?').bind(newToken, user.id).run();
        }
      } else {
        await db.prepare('UPDATE users SET session_token = ? WHERE id = ?').bind(newToken, user.id).run();
      }

      const dest = safeNext
        ? safeNext
        : (user.default_landing_page === 'feed' ? `${baseUrl}/feed` : `${baseUrl}/`);
      const response = NextResponse.redirect(dest);
      response.cookies.set({ name: OAUTH_COOKIE, value: '', path: '/', maxAge: 0 });
      setSessionCookie(response, newToken, request);
      return response;
    }

    // Brand-new user: store pending Google signup and redirect to the Errl username picker!
    const now = Date.now();
    const rawPendingToken = generateRandomToken(32);
    const pendingHash = await sha256Hex(rawPendingToken);

    await db.prepare('DELETE FROM oauth_pending_signups WHERE expires_at < ?').bind(now).run();
    await db
      .prepare(
        `INSERT INTO oauth_pending_signups
          (token_hash, provider, provider_sub, email, first_name, last_name, next_url, created_at, expires_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(pendingHash, 'google', googleSub, emailNorm, firstName, lastName, safeNext || null, now, now + PENDING_TTL_MS)
      .run();

    const response = NextResponse.redirect(`${baseUrl}/?google=choose-username`);
    response.cookies.set({ name: OAUTH_COOKIE, value: '', path: '/', maxAge: 0 });
    response.cookies.set({
      name: PENDING_COOKIE,
      value: rawPendingToken,
      httpOnly: true,
      sameSite: 'lax',
      secure: isHttps,
      path: '/',
      maxAge: 60 * 20, // 20 minutes
    });
    return response;
  } catch (error) {
    console.error('google callback error:', error?.message || error);
    return failRedirect('google_auth_failed');
  }
}
