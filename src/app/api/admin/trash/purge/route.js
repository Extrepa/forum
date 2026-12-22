import { NextResponse } from 'next/server';
import { getDb } from '../../../../../lib/db';
import { getSessionUser } from '../../../../../lib/auth';
import { isAdminUser } from '../../../../../lib/admin';
import { logAdminAction } from '../../../../../lib/audit';
import { permanentlyDeleteTrashItem, purgeExpiredTrash } from '../../../../../lib/trash';

export async function POST(request) {
  const user = await getSessionUser();
  if (!user || !isAdminUser(user)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let payload = {};
  try {
    payload = await request.json();
  } catch {
    payload = {};
  }

  const mode = String(payload.mode || 'expired').trim();
  const db = await getDb();

  if (mode === 'expired') {
    const summary = await purgeExpiredTrash(db);
    await logAdminAction({
      adminUserId: user.id,
      actionType: 'purge_expired_trash',
      targetType: 'trash',
      targetId: 'expired',
      metadata: summary,
    });
    return NextResponse.json({ ok: true, ...summary });
  }

  if (mode === 'single') {
    const kind = String(payload.kind || '').trim();
    const type = String(payload.type || '').trim();
    const id = String(payload.id || '').trim();
    if (!kind || !id) {
      return NextResponse.json({ error: 'Missing kind or id' }, { status: 400 });
    }
    const result = await permanentlyDeleteTrashItem(db, kind, type || kind, id);
    if (!result.ok) {
      return NextResponse.json({ error: result.error || 'Failed to permanently delete item' }, { status: 400 });
    }
    await logAdminAction({
      adminUserId: user.id,
      actionType: 'permanently_delete_trash_item',
      targetType: type || kind,
      targetId: id,
      metadata: { kind },
    });
    return NextResponse.json({ ok: true, kind, type: type || kind, id });
  }

  return NextResponse.json({ error: 'Invalid purge mode' }, { status: 400 });
}
