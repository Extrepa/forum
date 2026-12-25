import { randomUUID } from 'crypto';
import { NextResponse } from 'next/server';
import { getDb } from '../../../../../lib/db';
import { getSessionUser } from '../../../../../lib/auth';
import { isAdminUser } from '../../../../../lib/admin';
import { getAvatarUrl } from '../../../../../lib/media';
import { insertNotificationWithOptionalSubId, deleteNotificationsForTarget } from '../../../../../lib/notificationCleanup';
import { sendOutboundNotification } from '../../../../../lib/outboundNotifications';

function formatParticipants(rows) {
  return (rows || []).map((p) => ({
    id: p.id,
    username: p.username,
    role: p.role || 'user',
    avatar_key: p.avatar_key || null,
    avatarUrl: getAvatarUrl(p.avatar_key || null),
    preferred_username_color_index: p.preferred_username_color_index ?? null,
    last_seen: p.last_seen ?? null
  }));
}

/** GET /api/messages/conversations/[id] - Get conversation + messages, marks read */
export async function GET(request, { params }) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await params;
  if (!id) {
    return NextResponse.json({ error: 'Missing conversation id' }, { status: 400 });
  }

  const db = await getDb();

  const participant = await db
    .prepare(
      'SELECT 1 FROM dm_participants WHERE conversation_id = ? AND user_id = ? AND left_at IS NULL'
    )
    .bind(id, user.id)
    .first();

  if (!participant) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }

  const conv = await db
    .prepare(
      'SELECT id, type, subject, created_at, updated_at FROM dm_conversations WHERE id = ? AND (is_deleted = 0 OR is_deleted IS NULL)'
    )
    .bind(id)
    .first();

  if (!conv) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }

  let participantRows = [];
  try {
    const res = await db
      .prepare(
        `SELECT u.id, u.username, u.role, u.avatar_key, u.preferred_username_color_index, u.last_seen
         FROM dm_participants p
         JOIN users u ON u.id = p.user_id
         WHERE p.conversation_id = ? AND p.left_at IS NULL`
      )
      .bind(id)
      .all();
    participantRows = res?.results || [];
  } catch {
    const res = await db
      .prepare(
        `SELECT u.id, u.username, u.preferred_username_color_index
         FROM dm_participants p
         JOIN users u ON u.id = p.user_id
         WHERE p.conversation_id = ? AND p.left_at IS NULL`
      )
      .bind(id)
      .all();
    participantRows = res?.results || [];
  }

  const participants = formatParticipants(participantRows);

  const { searchParams } = new URL(request.url);
  const limit = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || '50', 10)));
  const before = searchParams.get('before');

  let rawMessages = [];
  try {
    let messagesQuery = `SELECT m.id, m.body, m.created_at, m.edited_at, m.author_user_id,
          u.username AS author_username, u.avatar_key AS author_avatar_key,
          u.preferred_username_color_index AS author_color_preference
         FROM dm_messages m
         JOIN users u ON u.id = m.author_user_id
         WHERE m.conversation_id = ? AND m.is_deleted = 0`;
    const binds = [id];
    if (before) {
      messagesQuery += ' AND m.created_at < ?';
      binds.push(parseInt(before, 10));
    }
    messagesQuery += ' ORDER BY m.created_at DESC LIMIT ?';
    binds.push(limit + 1);
    const res = await db.prepare(messagesQuery).bind(...binds).all();
    rawMessages = res?.results || [];
  } catch {
    let messagesQuery = `SELECT m.id, m.body, m.created_at, m.author_user_id,
          u.username AS author_username,
          u.preferred_username_color_index AS author_color_preference
         FROM dm_messages m
         JOIN users u ON u.id = m.author_user_id
         WHERE m.conversation_id = ? AND m.is_deleted = 0`;
    const binds = [id];
    if (before) {
      messagesQuery += ' AND m.created_at < ?';
      binds.push(parseInt(before, 10));
    }
    messagesQuery += ' ORDER BY m.created_at DESC LIMIT ?';
    binds.push(limit + 1);
    const res = await db.prepare(messagesQuery).bind(...binds).all();
    rawMessages = res?.results || [];
  }

  const hasMore = rawMessages.length > limit;
  const trimmed = hasMore ? rawMessages.slice(0, limit) : rawMessages;
  const sorted = trimmed.reverse().map((m) => ({
    ...m,
    edited_at: m.edited_at ?? null,
    author_avatar_url: getAvatarUrl(m.author_avatar_key || null)
  }));

  // Mark conversation as read on initial open (not when paginating older history)
  if (!before) {
    const now = Date.now();
    try {
      await db
        .prepare('UPDATE dm_participants SET last_read_at = ? WHERE conversation_id = ? AND user_id = ?')
        .bind(now, id, user.id)
        .run();
    } catch {
      // pre-0085 fallback
    }
    try {
      await db
        .prepare(
          `UPDATE notifications
           SET read_at = COALESCE(read_at, ?), seen_at = COALESCE(seen_at, ?)
           WHERE user_id = ? AND target_type = 'dm_conversation' AND target_id = ? AND read_at IS NULL`
        )
        .bind(now, now, user.id, id)
        .run();
    } catch {
      try {
        await db
          .prepare(
            `UPDATE notifications
             SET read_at = COALESCE(read_at, ?)
             WHERE user_id = ? AND target_type = 'dm_conversation' AND target_id = ? AND read_at IS NULL`
          )
          .bind(now, user.id, id)
          .run();
      } catch {
        // ignore
      }
    }
  }

  let displayName = conv.subject;
  if (!displayName && conv.type === 'direct') {
    const other = participants.find((p) => p.id !== user.id);
    displayName = other?.username || 'Direct message';
  } else if (!displayName && participants.length) {
    displayName = participants.filter((p) => p.id !== user.id).map((p) => p.username).join(', ') || 'Group conversation';
  }

  return NextResponse.json({
    conversation: {
      id: conv.id,
      type: conv.type,
      subject: conv.subject,
      created_at: conv.created_at,
      updated_at: conv.updated_at,
      display_name: displayName,
      participants
    },
    messages: sorted,
    hasMore
  });
}

/** POST /api/messages/conversations/[id] - Send message */
export async function POST(request, { params }) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await params;
  if (!id) {
    return NextResponse.json({ error: 'Missing conversation id' }, { status: 400 });
  }

  const body = await request.json().catch(() => ({}));
  const messageBody = String(body.body || '').trim();
  if (!messageBody) {
    return NextResponse.json({ error: 'Message body required' }, { status: 400 });
  }

  const db = await getDb();

  const participant = await db
    .prepare(
      'SELECT 1 FROM dm_participants WHERE conversation_id = ? AND user_id = ? AND left_at IS NULL'
    )
    .bind(id, user.id)
    .first();

  if (!participant) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }

  const conv = await db
    .prepare('SELECT id, type, subject FROM dm_conversations WHERE id = ? AND (is_deleted = 0 OR is_deleted IS NULL)')
    .bind(id)
    .first();

  if (!conv) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }

  const now = Date.now();
  const messageId = crypto.randomUUID();

  await db
    .prepare(
      `INSERT INTO dm_messages (id, conversation_id, author_user_id, body, created_at, is_deleted)
       VALUES (?, ?, ?, ?, ?, 0)`
    )
    .bind(messageId, id, user.id, messageBody, now)
    .run();

  await db
    .prepare('UPDATE dm_conversations SET updated_at = ? WHERE id = ?')
    .bind(now, id)
    .run();

  try {
    await db
      .prepare('UPDATE dm_participants SET last_read_at = ? WHERE conversation_id = ? AND user_id = ?')
      .bind(now, id, user.id)
      .run();
  } catch {
    // pre-0085 fallback
  }

  // Notify other participants who have DM notifications enabled (default ON)
  const { results: otherParticipants } = await db
    .prepare(
      `SELECT p.user_id, u.email, u.phone, u.notify_email_enabled, u.notify_sms_enabled, u.notify_private_message_enabled
       FROM dm_participants p
       JOIN users u ON u.id = p.user_id
       WHERE p.conversation_id = ? AND p.user_id != ? AND p.left_at IS NULL`
    )
    .bind(id, user.id)
    .all();

  const actorUsername = user.username || 'Someone';

  for (const p of otherParticipants || []) {
    if (p.notify_private_message_enabled === 0) continue;

    await insertNotificationWithOptionalSubId(db, {
      id: crypto.randomUUID(),
      user_id: p.user_id,
      actor_user_id: user.id,
      type: 'private_message',
      target_type: 'dm_conversation',
      target_id: id,
      created_at: now,
      target_sub_id: messageId
    });

    try {
      await sendOutboundNotification({
        requestUrl: request.url,
        recipient: p,
        actorUsername,
        type: 'private_message',
        targetType: 'dm_conversation',
        targetId: id,
        targetTitle: conv.subject || null,
        bodySnippet: messageBody,
        typeEnabled: true
      });
    } catch {
      // ignore outbound failures
    }
  }

  const author = await db
    .prepare('SELECT username, avatar_key, preferred_username_color_index FROM users WHERE id = ?')
    .bind(user.id)
    .first()
    .catch(() => null);

  return NextResponse.json({
    message: {
      id: messageId,
      body: messageBody,
      created_at: now,
      edited_at: null,
      author_user_id: user.id,
      author_username: author?.username || user.username,
      author_avatar_key: author?.avatar_key || null,
      author_avatar_url: getAvatarUrl(author?.avatar_key || null),
      author_color_preference: author?.preferred_username_color_index ?? null
    }
  });
}

/** PATCH /api/messages/conversations/[id] - Update group conversation subject or add participants */
export async function PATCH(request, { params }) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await params;
  if (!id) {
    return NextResponse.json({ error: 'Missing conversation id' }, { status: 400 });
  }

  const db = await getDb();
  const participant = await db
    .prepare('SELECT 1 FROM dm_participants WHERE conversation_id = ? AND user_id = ? AND left_at IS NULL')
    .bind(id, user.id)
    .first();
  if (!participant) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }

  const conv = await db
    .prepare('SELECT id, type, subject, created_at, updated_at FROM dm_conversations WHERE id = ? AND (is_deleted = 0 OR is_deleted IS NULL)')
    .bind(id)
    .first();
  if (!conv) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }
  if (conv.type !== 'group') {
    return NextResponse.json({ error: 'Only group conversations can be edited.' }, { status: 400 });
  }

  const body = await request.json().catch(() => ({}));
  const now = Date.now();
  let nextSubject = conv.subject;

  if (body.subject !== undefined) {
    nextSubject = String(body.subject || '').trim().slice(0, 120) || null;
    await db
      .prepare('UPDATE dm_conversations SET subject = ?, updated_at = ? WHERE id = ?')
      .bind(nextSubject, now, id)
      .run();
  }

  if (Array.isArray(body.addParticipantIds) && body.addParticipantIds.length > 0) {
    const candidateIds = [...new Set(body.addParticipantIds.map((v) => String(v || '').trim()).filter(Boolean))];
    if (candidateIds.length > 0) {
      const { results: validUsers } = await db
        .prepare(
          `SELECT id FROM users WHERE id IN (${candidateIds.map(() => '?').join(',')}) AND (is_deleted = 0 OR is_deleted IS NULL)`
        )
        .bind(...candidateIds)
        .all();

      for (const row of validUsers || []) {
        const existing = await db
          .prepare('SELECT user_id FROM dm_participants WHERE conversation_id = ? AND user_id = ?')
          .bind(id, row.id)
          .first();
        if (existing) {
          await db
            .prepare('UPDATE dm_participants SET left_at = NULL WHERE conversation_id = ? AND user_id = ?')
            .bind(id, row.id)
            .run();
        } else {
          await db
            .prepare('INSERT INTO dm_participants (conversation_id, user_id, joined_at) VALUES (?, ?, ?)')
            .bind(id, row.id, now)
            .run();
        }
      }
      await db
        .prepare('UPDATE dm_conversations SET updated_at = ? WHERE id = ?')
        .bind(now, id)
        .run();
    }
  }

  const { results: participantRows } = await db
    .prepare(
      `SELECT u.id, u.username, u.role, u.avatar_key, u.preferred_username_color_index, u.last_seen
       FROM dm_participants p
       JOIN users u ON u.id = p.user_id
       WHERE p.conversation_id = ? AND p.left_at IS NULL`
    )
    .bind(id)
    .all();

  const participants = formatParticipants(participantRows);
  const displayName =
    nextSubject ||
    participants.filter((p) => p.id !== user.id).map((p) => p.username).join(', ') ||
    'Group conversation';

  return NextResponse.json({
    conversation: {
      id: conv.id,
      type: conv.type,
      subject: nextSubject,
      created_at: conv.created_at,
      updated_at: now,
      display_name: displayName,
      participants
    }
  });
}

/** DELETE /api/messages/conversations/[id] - Admin only: soft-delete conversation and clean up notifications */
export async function DELETE(request, { params }) {
  const user = await getSessionUser();
  if (!user || !isAdminUser(user)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const { id } = await params;
  if (!id) {
    return NextResponse.json({ error: 'Missing conversation id' }, { status: 400 });
  }

  const db = await getDb();

  const conv = await db
    .prepare('SELECT id FROM dm_conversations WHERE id = ? AND (is_deleted = 0 OR is_deleted IS NULL)')
    .bind(id)
    .first();
  if (!conv) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }

  const now = Date.now();
  let participants = [];
  try {
    const r = await db
      .prepare(
        `SELECT p.user_id, u.notify_conversation_updates_enabled
         FROM dm_participants p
         JOIN users u ON u.id = p.user_id
         WHERE p.conversation_id = ?`
      )
      .bind(id)
      .all();
    participants = r.results || [];
  } catch {
    participants = [];
  }

  for (const p of participants) {
    if (Number(p.notify_conversation_updates_enabled) === 1) {
      try {
        await insertNotificationWithOptionalSubId(db, {
          id: randomUUID(),
          user_id: p.user_id,
          actor_user_id: user.id,
          type: 'conversation_deleted',
          target_type: 'dm_conversation_deleted',
          target_id: id,
          created_at: now
        });
      } catch {
        // ignore
      }
    }
  }

  try {
    await db
      .prepare('UPDATE dm_conversations SET is_deleted = 1, deleted_at = ?, updated_at = ? WHERE id = ?')
      .bind(now, now, id)
      .run();
  } catch {
    await db.prepare('DELETE FROM dm_messages WHERE conversation_id = ?').bind(id).run();
    await db.prepare('DELETE FROM dm_participants WHERE conversation_id = ?').bind(id).run();
    await db.prepare('DELETE FROM dm_conversations WHERE id = ?').bind(id).run();
  }
  await deleteNotificationsForTarget(db, 'dm_conversation', id);

  return NextResponse.json({ ok: true });
}
