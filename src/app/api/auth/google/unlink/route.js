import { NextResponse } from 'next/server';
import { getDb } from '../../../../../lib/db';
import { getSessionUser } from '../../../../../lib/auth';

export async function POST() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const hasLocalPassword = Boolean(user.password_hash && user.password_hash !== 'oauth_google_only');
  if (!hasLocalPassword) {
    return NextResponse.json(
      { error: 'Set a local password first so you do not lose access to your account.' },
      { status: 400 }
    );
  }

  const db = await getDb();
  await db.prepare('UPDATE users SET google_sub = NULL WHERE id = ?').bind(user.id).run();

  return NextResponse.json({ ok: true, hasGoogleLinked: false });
}
