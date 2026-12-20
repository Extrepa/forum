import { NextResponse } from 'next/server';
import { getDb } from '../../../../lib/db';
import { getSessionUser } from '../../../../lib/auth';
import { corsPreflight, getCorsHeaders, rejectDisallowedOrigin } from '../../../../lib/cors';

const CORS_OPTS = { methods: 'POST, OPTIONS', credentials: true };

export async function OPTIONS(request) {
  return corsPreflight(request, CORS_OPTS);
}

export async function POST(request) {
  const originError = rejectDisallowedOrigin(request, CORS_OPTS);
  if (originError) return originError;
  const headers = getCorsHeaders(request, CORS_OPTS);

  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers });
  }

  const db = await getDb();

  try {
    // Delete all notifications for this user
    await db
      .prepare('DELETE FROM notifications WHERE user_id = ?')
      .bind(user.id)
      .run();
  } catch (e) {
    return NextResponse.json({ error: 'Failed to clear notifications.' }, { status: 500, headers });
  }

  return NextResponse.json({ ok: true, unreadCount: 0 }, { headers });
}
