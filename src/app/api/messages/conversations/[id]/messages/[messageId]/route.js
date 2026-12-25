import { NextResponse } from 'next/server';
import { getDb } from '../../../../../../../lib/db';
import { getSessionUser } from '../../../../../../../lib/auth';
import { isAdminUser } from '../../../../../../../lib/admin';

/** PATCH /api/messages/conversations/[id]/messages/[messageId] - Edit own message */
export async function PATCH(request, { params }) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id, messageId } = await params;
  if (!id || !messageId) {
    return NextResponse.json({ error: 'Missing parameters' }, { status: 400 });
  }

  const body = await request.json().catch(() => ({}));
  const nextBody = String(body.body || '').trim();
  if (!nextBody) {
    return NextResponse.json({ error: 'Message body required' }, { status: 400 });
  }

  const db = await getDb();
  const participant = await db
    .prepare('SELECT 1 FROM dm_participants WHERE conversation_id = ? AND user_id = ? AND left_at IS NULL')
    .bind(id, user.id)
    .first();
  if (!participant) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const existing = await db
    .prepare('SELECT id, author_user_id FROM dm_messages WHERE id = ? AND conversation_id = ? AND is_deleted = 0')
    .bind(messageId, id)
    .first();
  if (!existing) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }
  if (existing.author_user_id !== user.id) {
    return NextResponse.json({ error: 'You can only edit your own messages.' }, { status: 403 });
  }

  const now = Date.now();
  try {
    await db
      .prepare('UPDATE dm_messages SET body = ?, edited_at = ? WHERE id = ? AND conversation_id = ?')
      .bind(nextBody, now, messageId, id)
      .run();
  } catch {
    await db
      .prepare('UPDATE dm_messages SET body = ? WHERE id = ? AND conversation_id = ?')
      .bind(nextBody, messageId, id)
      .run();
  }

  return NextResponse.json({
    ok: true,
    message: {
      id: messageId,
      body: nextBody,
      edited_at: now
    }
  });
}

/** DELETE /api/messages/conversations/[id]/messages/[messageId] - Soft-delete own message (or admin) */
export async function DELETE(request, { params }) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id, messageId } = await params;
  if (!id || !messageId) {
    return NextResponse.json({ error: 'Missing parameters' }, { status: 400 });
  }

  const db = await getDb();
  const isAdmin = isAdminUser(user);

  const participant = await db
    .prepare('SELECT 1 FROM dm_participants WHERE conversation_id = ? AND user_id = ? AND left_at IS NULL')
    .bind(id, user.id)
    .first();
  if (!participant && !isAdmin) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const existing = await db
    .prepare('SELECT id, author_user_id FROM dm_messages WHERE id = ? AND conversation_id = ? AND is_deleted = 0')
    .bind(messageId, id)
    .first();
  if (!existing) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }
  if (existing.author_user_id !== user.id && !isAdmin) {
    return NextResponse.json({ error: 'You can only delete your own messages.' }, { status: 403 });
  }

  await db
    .prepare('UPDATE dm_messages SET is_deleted = 1 WHERE id = ? AND conversation_id = ?')
    .bind(messageId, id)
    .run();

  // Remove any notification created for this specific message
  try {
    await db
      .prepare("DELETE FROM notifications WHERE target_type = 'dm_conversation' AND target_id = ? AND target_sub_id = ?")
      .bind(id, messageId)
      .run();
  } catch {
    // target_sub_id may not exist on older schemas
  }

  return NextResponse.json({ ok: true });
}
