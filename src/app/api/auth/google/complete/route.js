import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { getDb } from '../../../../../lib/db';
import { createToken } from '../../../../../lib/tokens';
import { setSessionCookie } from '../../../../../lib/session';
import { validateUsername } from '../../../../../lib/username';
import { normalizePhone } from '../../../../../lib/phones';
import { sha256Hex } from '../../../../../lib/authTokens';
import { corsPreflight, getCorsHeaders, rejectDisallowedOrigin, resolveSafeNextUrl } from '../../../../../lib/cors';

const CORS_OPTS = { methods: 'POST, OPTIONS', credentials: true };
const PENDING_COOKIE = 'errl_google_pending';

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

  const cookieStore = await cookies();
  const rawPendingToken = cookieStore.get(PENDING_COOKIE)?.value || '';
  if (!rawPendingToken) {
    return NextResponse.json(
      { error: 'Your Google sign-up session expired. Please click Continue with Google again.' },
      { status: 400, headers }
    );
  }

  const validation = validateUsername(payload.username);
  if (!validation.ok) {
    return NextResponse.json({ error: validation.message }, { status: 400, headers });
  }

  const phoneRaw = String(payload.phone || '').trim();
  const phone = phoneRaw ? normalizePhone(phoneRaw) : null;
  if (payload.notifySmsEnabled && !phone) {
    return NextResponse.json({ error: 'Please provide a phone number to enable SMS notifications.' }, { status: 400, headers });
  }
  if (phoneRaw && !phone) {
    return NextResponse.json(
      { error: 'Please provide a valid phone number (include country code if outside the US).' },
      { status: 400, headers }
    );
  }

  const db = await getDb();
  const now = Date.now();
  const tokenHash = await sha256Hex(rawPendingToken);

  const pending = await db
    .prepare('SELECT token_hash, provider_sub, email, first_name, last_name, next_url, expires_at FROM oauth_pending_signups WHERE token_hash = ?')
    .bind(tokenHash)
    .first();

  if (!pending || Number(pending.expires_at) < now) {
    return NextResponse.json(
      { error: 'Your Google sign-up session expired. Please click Continue with Google again.' },
      { status: 400, headers }
    );
  }

  const firstName = String(payload.firstName ?? pending.first_name ?? '').trim();
  const lastName = String(payload.lastName ?? pending.last_name ?? '').trim();
  const email = pending.email;
  const googleSub = pending.provider_sub;
  const sessionToken = createToken();
  const userId = crypto.randomUUID();
  const notifyEmailEnabled = payload.notifyEmailEnabled ? 1 : 0;
  const notifySmsEnabled = payload.notifySmsEnabled ? 1 : 0;

  try {
    try {
      await db
        .prepare(
          `INSERT INTO users
            (id, username, username_norm, first_name, last_name, email, email_norm, phone, phone_norm, google_sub, password_hash, must_change_password, session_token, role,
             notify_email_enabled, notify_sms_enabled,
             notify_private_message_enabled, notify_reply_enabled, notify_comment_enabled, notify_mention_enabled, notify_event_invite_enabled,
             notify_like_enabled, notify_rsvp_enabled, notify_update_enabled, notify_conversation_updates_enabled,
             notify_new_forum_threads_enabled, notify_nomad_activity_enabled,
             default_landing_page, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'oauth_google_only', 0, ?, 'user', ?, ?, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0, 'feed', ?)`
        )
        .bind(
          userId,
          validation.display,
          validation.normalized,
          firstName,
          lastName,
          email,
          email,
          phone,
          phone,
          googleSub,
          sessionToken,
          notifyEmailEnabled,
          notifySmsEnabled,
          now
        )
        .run();
    } catch (insertErr) {
      const msg = String(insertErr?.message || '').toLowerCase();
      if (msg.includes('unique') || msg.includes('username_norm') || msg.includes('email_norm') || msg.includes('google_sub')) {
        throw insertErr;
      }
      await db
        .prepare(
          `INSERT INTO users
            (id, username, username_norm, first_name, last_name, email, email_norm, phone, phone_norm, google_sub, password_hash, must_change_password, session_token, role, notify_email_enabled, notify_sms_enabled, default_landing_page, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'oauth_google_only', 0, ?, 'user', ?, ?, 'feed', ?)`
        )
        .bind(
          userId,
          validation.display,
          validation.normalized,
          firstName,
          lastName,
          email,
          email,
          phone,
          phone,
          googleSub,
          sessionToken,
          notifyEmailEnabled,
          notifySmsEnabled,
          now
        )
        .run();
    }
  } catch (error) {
    const msg = String(error?.message || '').toLowerCase();
    if (msg.includes('username_norm')) {
      return NextResponse.json({ error: 'That username is already taken. Try another one!' }, { status: 409, headers });
    }
    if (msg.includes('email_norm') || msg.includes('google_sub')) {
      return NextResponse.json({ error: 'An account with this Google email already exists. Try signing in instead.' }, { status: 409, headers });
    }
    return NextResponse.json({ error: 'Unable to finish creating your account. Please try again.' }, { status: 500, headers });
  }

  await db.prepare('DELETE FROM oauth_pending_signups WHERE token_hash = ?').bind(tokenHash).run();

  const safeNext = resolveSafeNextUrl(pending.next_url);
  const response = NextResponse.json(
    {
      ok: true,
      username: validation.display,
      email,
      nextUrl: safeNext || null,
    },
    { headers }
  );
  response.cookies.set({ name: PENDING_COOKIE, value: '', path: '/', maxAge: 0 });
  setSessionCookie(response, sessionToken, request);
  return response;
}
