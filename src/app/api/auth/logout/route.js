import { NextResponse } from 'next/server';
import { getDb } from '../../../../lib/db';
import { createToken } from '../../../../lib/tokens';
import { getSessionUser } from '../../../../lib/auth';
import { getSessionToken, clearSessionCookie } from '../../../../lib/session';
import { corsPreflight, getCorsHeaders, rejectDisallowedOrigin } from '../../../../lib/cors';

const CORS_OPTS = { methods: 'POST, OPTIONS', credentials: true };

export async function OPTIONS(request) {
  return corsPreflight(request, CORS_OPTS);
}

export async function POST(request) {
  const rejected = rejectDisallowedOrigin(request, CORS_OPTS);
  if (rejected) return rejected;
  const headers = getCorsHeaders(request, CORS_OPTS);
  const token = await getSessionToken();
  const user = await getSessionUser();
  const response = NextResponse.json({ ok: true }, { headers });

  // Always clear cookie on client (both host-only and .errl.wtf domain).
  clearSessionCookie(response, request);

  // If there was a session, rotate token server-side too.
  if (user) {
    const db = await getDb();
    if (user.role === 'admin') {
      try {
        if (token) {
          await db
            .prepare('DELETE FROM admin_sessions WHERE token = ?')
            .bind(token)
            .run();
        }
      } catch (e) {
        await db
          .prepare('UPDATE users SET session_token = ? WHERE id = ?')
          .bind(createToken(), user.id)
          .run();
      }
    } else {
      await db
        .prepare('UPDATE users SET session_token = ? WHERE id = ?')
        .bind(createToken(), user.id)
        .run();
    }
  }

  return response;
}
