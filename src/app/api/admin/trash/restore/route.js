import { NextResponse } from 'next/server';
import { getDb } from '../../../../../lib/db';
import { getSessionUser } from '../../../../../lib/auth';
import { isAdminUser } from '../../../../../lib/admin';
import { logAdminAction } from '../../../../../lib/audit';
import { restoreTrashItem } from '../../../../../lib/trash';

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

  const kind = String(payload.kind || '').trim();
  const type = String(payload.type || '').trim();
  const id = String(payload.id || '').trim();

  if (!kind || !id) {
    return NextResponse.json({ error: 'Missing kind or id' }, { status: 400 });
  }

  const db = await getDb();
  const result = await restoreTrashItem(db, kind, type || kind, id);
  if (!result.ok) {
    return NextResponse.json({ error: result.error || 'Failed to restore item' }, { status: 400 });
  }

  await logAdminAction({
    adminUserId: user.id,
    actionType: 'restore_trash_item',
    targetType: type || kind,
    targetId: id,
    metadata: { kind },
  });

  return NextResponse.json({ ok: true, kind, type: type || kind, id });
}
