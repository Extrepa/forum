import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { getDb } from '../../../../../lib/db';
import { getAuthEnv, sha256Hex } from '../../../../../lib/authTokens';

export const dynamic = 'force-dynamic';

const PENDING_COOKIE = 'errl_google_pending';

export async function GET() {
  const env = await getAuthEnv();
  const enabled = Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);

  let pending = null;
  try {
    const cookieStore = await cookies();
    const rawToken = cookieStore.get(PENDING_COOKIE)?.value || '';
    if (rawToken) {
      const db = await getDb();
      const tokenHash = await sha256Hex(rawToken);
      const row = await db
        .prepare('SELECT email, first_name, last_name, next_url, expires_at FROM oauth_pending_signups WHERE token_hash = ?')
        .bind(tokenHash)
        .first();
      if (row && Number(row.expires_at) > Date.now()) {
        pending = {
          email: row.email,
          firstName: row.first_name || '',
          lastName: row.last_name || '',
          nextUrl: row.next_url || null,
        };
      }
    }
  } catch {
    pending = null;
  }

  return NextResponse.json(
    { enabled, pending },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}
