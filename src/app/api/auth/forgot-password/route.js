import { NextResponse } from 'next/server';
import { getDb } from '../../../../lib/db';
import { isProbablyEmail, normalizeEmail } from '../../../../lib/passwords';
import { normalizeUsername } from '../../../../lib/username';
import { generateRandomToken, getAuthEnv, resolveSiteBaseUrl, sha256Hex } from '../../../../lib/authTokens';
import { sendPasswordResetEmail } from '../../../../lib/outboundNotifications';
import { corsPreflight, getCorsHeaders, rejectDisallowedOrigin } from '../../../../lib/cors';

const CORS_OPTS = { methods: 'POST, OPTIONS', credentials: true };
const RESET_TTL_MS = 30 * 60 * 1000; // 30 minutes

export async function OPTIONS(request) {
  return corsPreflight(request, CORS_OPTS);
}

export async function POST(request) {
  const rejected = rejectDisallowedOrigin(request, CORS_OPTS);
  if (rejected) return rejected;
  const headers = getCorsHeaders(request, CORS_OPTS);

  let payload = {};
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400, headers });
  }

  const identifierRaw = String(payload.identifier || '').trim();
  if (!identifierRaw) {
    return NextResponse.json({ error: 'Enter your email address or username.' }, { status: 400, headers });
  }

  const genericSuccess = NextResponse.json(
    {
      ok: true,
      message: 'If an account with an email on file matches, we sent a password reset link. Check your inbox (and spam folder).',
    },
    { headers }
  );

  try {
    const db = await getDb();
    const isEmail = isProbablyEmail(identifierRaw);
    const normalized = isEmail ? normalizeEmail(identifierRaw) : normalizeUsername(identifierRaw);

    let user = null;
    try {
      user = await db
        .prepare(
          isEmail
            ? 'SELECT id, username, email, is_deleted FROM users WHERE email_norm = ?'
            : 'SELECT id, username, email, is_deleted FROM users WHERE username_norm = ?'
        )
        .bind(normalized)
        .first();
    } catch {
      user = await db
        .prepare(
          isEmail
            ? 'SELECT id, username, email FROM users WHERE email_norm = ?'
            : 'SELECT id, username, email FROM users WHERE username_norm = ?'
        )
        .bind(normalized)
        .first();
    }

    if (!user || user.is_deleted || !user.email) {
      return genericSuccess;
    }

    const now = Date.now();
    const rawToken = generateRandomToken(32);
    const tokenHash = await sha256Hex(rawToken);
    const expiresAt = now + RESET_TTL_MS;

    // Clean up expired/old unused tokens for this user and store the new hashed token
    await db.prepare('DELETE FROM password_reset_tokens WHERE expires_at < ? OR (user_id = ? AND used_at IS NULL)').bind(now, user.id).run();
    await db
      .prepare('INSERT INTO password_reset_tokens (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)')
      .bind(tokenHash, user.id, now, expiresAt)
      .run();

    const env = await getAuthEnv();
    const baseUrl = resolveSiteBaseUrl(request.url, env.SITE_URL);
    const resetUrl = `${baseUrl}/?reset=${encodeURIComponent(rawToken)}`;

    await sendPasswordResetEmail({
      to: user.email,
      username: user.username,
      resetUrl,
    });

    return genericSuccess;
  } catch (error) {
    console.error('forgot-password error:', error?.message || error);
    return genericSuccess;
  }
}
