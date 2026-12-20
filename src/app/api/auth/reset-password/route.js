import { NextResponse } from 'next/server';
import { getDb } from '../../../../lib/db';
import { createToken } from '../../../../lib/tokens';
import { setSessionCookie } from '../../../../lib/session';
import { hashPassword } from '../../../../lib/passwords';
import { sha256Hex } from '../../../../lib/authTokens';
import { corsPreflight, getCorsHeaders, rejectDisallowedOrigin } from '../../../../lib/cors';

const CORS_OPTS = { methods: 'POST, OPTIONS', credentials: true };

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

  const rawToken = String(payload.token || '').trim();
  const newPassword = String(payload.newPassword || '').trim();

  if (!rawToken) {
    return NextResponse.json({ error: 'Reset link is missing or invalid.' }, { status: 400, headers });
  }
  if (newPassword.length < 8) {
    return NextResponse.json({ error: 'Password must be at least 8 characters.' }, { status: 400, headers });
  }
  if (/\s/.test(newPassword)) {
    return NextResponse.json({ error: 'Password cannot contain spaces.' }, { status: 400, headers });
  }

  const db = await getDb();
  const now = Date.now();
  const tokenHash = await sha256Hex(rawToken);

  let tokenRow = null;
  try {
    tokenRow = await db
      .prepare('SELECT token_hash, user_id, expires_at, used_at FROM password_reset_tokens WHERE token_hash = ?')
      .bind(tokenHash)
      .first();
  } catch {
    return NextResponse.json({ error: 'Password reset is not available yet.' }, { status: 500, headers });
  }

  if (!tokenRow || tokenRow.used_at || Number(tokenRow.expires_at) < now) {
    return NextResponse.json(
      { error: 'That reset link has expired or was already used. Request a fresh one.' },
      { status: 400, headers }
    );
  }

  const user = await db
    .prepare('SELECT id, username, role, email, is_deleted FROM users WHERE id = ?')
    .bind(tokenRow.user_id)
    .first();

  if (!user || user.is_deleted) {
    return NextResponse.json({ error: 'Account not found.' }, { status: 404, headers });
  }

  const passwordHash = await hashPassword(newPassword);
  const newSessionToken = createToken();

  await db
    .prepare('UPDATE users SET password_hash = ?, password_set_at = ?, must_change_password = 0 WHERE id = ?')
    .bind(passwordHash, now, user.id)
    .run();

  if (user.role === 'admin') {
    try {
      await db
        .prepare('INSERT INTO admin_sessions (token, user_id, created_at) VALUES (?, ?, ?)')
        .bind(newSessionToken, user.id, now)
        .run();
    } catch {
      await db.prepare('UPDATE users SET session_token = ? WHERE id = ?').bind(newSessionToken, user.id).run();
    }
  } else {
    await db.prepare('UPDATE users SET session_token = ? WHERE id = ?').bind(newSessionToken, user.id).run();
  }

  await db
    .prepare('UPDATE password_reset_tokens SET used_at = ? WHERE token_hash = ?')
    .bind(now, tokenHash)
    .run();

  const response = NextResponse.json(
    {
      ok: true,
      username: user.username,
      email: user.email ?? null,
      role: user.role,
    },
    { headers }
  );
  setSessionCookie(response, newSessionToken, request);
  return response;
}
