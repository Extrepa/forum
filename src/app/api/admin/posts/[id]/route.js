import { NextResponse } from 'next/server';
import { getDb } from '../../../../../lib/db';
import { getSessionUser } from '../../../../../lib/auth';
import { isAdminUser } from '../../../../../lib/admin';
import { CONTENT_TYPE_KEYS, contentTypeTable, isValidPostType } from '../../../../../lib/contentTypes';
import { notifyAdminsOfEvent } from '../../../../../lib/adminNotifications';
import { deleteNotificationsForTarget } from '../../../../../lib/notificationCleanup';

export async function GET(request, { params }) {
  const user = await getSessionUser();
  if (!user || !isAdminUser(user)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await params;
  const type = new URL(request.url).searchParams.get('type') || 'forum_thread';

  if (!id || !CONTENT_TYPE_KEYS.includes(type)) {
    return NextResponse.json({ error: 'Missing id or invalid type' }, { status: 400 });
  }

  const table = contentTypeTable(type);
  const db = await getDb();

  try {
    const row = await db
      .prepare(`SELECT * FROM ${table} WHERE id = ?`)
      .bind(id)
      .first();

    if (!row) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }

    return NextResponse.json({ ...row, _type: type });
  } catch (e) {
    return NextResponse.json({ error: 'Failed to fetch' }, { status: 500 });
  }
}

export async function POST(request, { params }) {
  const user = await getSessionUser();
  if (!user || !isAdminUser(user)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await params;
  let body = {};
  try {
    body = await request.json();
  } catch (e) {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const type = String(body.type || '').trim();
  if (!id || !type || !CONTENT_TYPE_KEYS.includes(type)) {
    return NextResponse.json({ error: 'Missing id or invalid type' }, { status: 400 });
  }

  const table = contentTypeTable(type);
  const db = await getDb();
  const now = Date.now();

  try {
    const existing = await db.prepare(`SELECT id FROM ${table} WHERE id = ?`).bind(id).first();
    if (!existing) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }

    const updates = [];
    const values = [];
    if (body.title !== undefined) {
      updates.push('title = ?');
      values.push(String(body.title ?? ''));
    }
    if (body.body !== undefined) {
      updates.push('body = ?');
      values.push(String(body.body ?? ''));
    }
    if (body.details !== undefined && type === 'event') {
      updates.push('details = ?');
      values.push(String(body.details ?? ''));
    }
    if (body.postSubtype !== undefined && type === 'post') {
      const nextSubtype = String(body.postSubtype || '').trim().toLowerCase();
      if (!isValidPostType(nextSubtype)) {
        return NextResponse.json({ error: 'Invalid post subtype' }, { status: 400 });
      }
      updates.push('type = ?');
      values.push(nextSubtype);
    }
    if (body.forumSection !== undefined && type === 'forum_thread') {
      const nextForumSection = String(body.forumSection || '').trim().toLowerCase();
      if (nextForumSection !== 'general' && nextForumSection !== 'shitposts') {
        return NextResponse.json({ error: 'Invalid forum section' }, { status: 400 });
      }
      const columns = await db.prepare("PRAGMA table_info('forum_threads')").all();
      const hasShitpostColumn = (columns?.results || []).some((column) => column.name === 'is_shitpost');
      if (!hasShitpostColumn) {
        if (nextForumSection === 'shitposts') {
          return NextResponse.json({ error: 'Shitposts section is not available in this database yet' }, { status: 400 });
        }
      } else {
        updates.push('is_shitpost = ?');
        values.push(nextForumSection === 'shitposts' ? 1 : 0);
      }
    }
    if (updates.length > 0) {
      updates.push('edited_at = ?', 'updated_by_user_id = ?');
      values.push(now, user.id);
      values.push(id);
      await db.prepare(`UPDATE ${table} SET ${updates.join(', ')} WHERE id = ?`).bind(...values).run();
      await notifyAdminsOfEvent({
        db,
        eventType: 'content_edited',
        actorUser: user,
        targetType: type,
        targetId: id,
        createdAt: now
      });
    }

    const row = await db.prepare(`SELECT * FROM ${table} WHERE id = ?`).bind(id).first();
    return NextResponse.json({ ...row, _type: type });
  } catch (e) {
    return NextResponse.json({ error: 'Failed to update' }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  const user = await getSessionUser();
  if (!user || !isAdminUser(user)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await params;
  const type = new URL(request.url).searchParams.get('type') || 'forum_thread';

  if (!id || !CONTENT_TYPE_KEYS.includes(type)) {
    return NextResponse.json({ error: 'Missing id or invalid type' }, { status: 400 });
  }

  const table = contentTypeTable(type);
  const db = await getDb();

  try {
    const existing = await db.prepare(`SELECT id FROM ${table} WHERE id = ?`).bind(id).first();
    if (!existing) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }

    const now = Date.now();
    try {
      await db
        .prepare(`UPDATE ${table} SET is_deleted = 1, updated_at = ?, edited_at = ?, updated_by_user_id = ? WHERE id = ?`)
        .bind(now, now, user.id, id)
        .run();
    } catch (e) {
      try {
        await db
          .prepare(`UPDATE ${table} SET is_deleted = 1, updated_at = ? WHERE id = ?`)
          .bind(now, id)
          .run();
      } catch {
        // Older schemas may not have updated_at/edited_at yet.
        await db
          .prepare(`UPDATE ${table} SET is_deleted = 1 WHERE id = ?`)
          .bind(id)
          .run();
      }
    }

    await deleteNotificationsForTarget(db, type, id);
    await notifyAdminsOfEvent({
      db,
      eventType: 'post_deleted',
      actorUser: user,
      targetType: type,
      targetId: id,
      createdAt: now
    });

    return NextResponse.json({ ok: true, id, type });
  } catch (e) {
    return NextResponse.json({ error: 'Failed to soft delete' }, { status: 500 });
  }
}
