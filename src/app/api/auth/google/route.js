import { NextResponse } from 'next/server';
import { generateRandomToken, getAuthEnv, pkceChallengeS256, resolveSiteBaseUrl } from '../../../../lib/authTokens';
import { resolveSafeNextUrl } from '../../../../lib/cors';

export const dynamic = 'force-dynamic';

const OAUTH_COOKIE = 'errl_google_oauth';

export async function GET(request) {
  const env = await getAuthEnv();
  const baseUrl = resolveSiteBaseUrl(request.url, env.SITE_URL);

  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) {
    return NextResponse.redirect(`${baseUrl}/?auth_error=google_not_configured`);
  }

  const reqUrl = new URL(request.url);
  const safeNext = resolveSafeNextUrl(reqUrl.searchParams.get('next')) || '';
  const intent = reqUrl.searchParams.get('intent') === 'link' ? 'link' : 'login';

  const state = generateRandomToken(24);
  const verifier = generateRandomToken(32);
  const challenge = await pkceChallengeS256(verifier);

  const redirectUri = `${baseUrl}/api/auth/google/callback`;
  const googleAuthUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  googleAuthUrl.searchParams.set('client_id', env.GOOGLE_CLIENT_ID);
  googleAuthUrl.searchParams.set('redirect_uri', redirectUri);
  googleAuthUrl.searchParams.set('response_type', 'code');
  googleAuthUrl.searchParams.set('scope', 'openid email profile');
  googleAuthUrl.searchParams.set('state', state);
  googleAuthUrl.searchParams.set('code_challenge', challenge);
  googleAuthUrl.searchParams.set('code_challenge_method', 'S256');
  googleAuthUrl.searchParams.set('prompt', 'select_account');

  const isHttps = baseUrl.startsWith('https://');
  const response = NextResponse.redirect(googleAuthUrl.toString());
  response.cookies.set({
    name: OAUTH_COOKIE,
    value: JSON.stringify({ state, verifier, next: safeNext, intent }),
    httpOnly: true,
    sameSite: 'lax',
    secure: isHttps,
    path: '/',
    maxAge: 60 * 10, // 10 minutes
  });

  return response;
}
