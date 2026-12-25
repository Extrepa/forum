import { NextResponse } from 'next/server';
import { getDb } from '../../../../../lib/db';
import { getSessionUser } from '../../../../../lib/auth';
import { isAdminUser } from '../../../../../lib/admin';
import { insertNotificationWithOptionalSubId } from '../../../../../lib/notificationCleanup';
import { sendOutboundNotification } from '../../../../../lib/outboundNotifications';

/**
 * POST /api/messages/conversations/create
 * Body: { participantIds: string[], subject?: string, body?: string, broadcastRole?: string }
 * Any signed-in member can message any other active member regardless of role.
 */
export async function POST(request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await request.json().catch(() => ({}));
  let participantIds = Array.isArray(body.participantIds) ? body.participantIds : [];
  const subject = String(body.subject || '').trim() || null;
  const firstMessage = String(body.body || '').trim() || null;
  const broadcastRole = body.broadcastRole ? String(body.broadcastRole).trim() : null;

  const db = await getDb();

  // Admin broadcast: resolve role to user IDs
  if (broadcastRole && isAdminUser(user)) {
    const roleMap = { user: 'user', drip_nomad: 'drip_nomad', mod: 'mod', admin: 'admin', all: 'all' };
    const validRole = roleMap[broadcastRole] || broadcastRole;

    const { results } = await db
      .prepare(
        `SELECT id FROM users WHERE (is_deleted = 0 OR is_deleted IS NULL) AND id != ?
         ${validRole && validRole !== 'all' ? 'AND role = ?' : ''}`
      )
      .bind(user.id, ...(validRole && validRole !== 'all' ? [validRole] : []))
      .all();

    participantIds = (results || []).map((r) => r.id);
  }

  if (participantIds.length === 0) {
    return NextResponse.json({ error: 'At least one recipient required' }, { status: 400 });
  }

  const uniqueRecipients = [...new Set(participantIds.map((id) => String(id).trim()).filter(Boolean))].filter(
    (id) => id !== user.id
  );
  if (uniqueRecipients.length === 0) {
    return NextResponse.json({ error: 'Cannot start conversation with only yourself' }, { status: 400 });
  }

  const { results: recipientRows } = await db
    .prepare(
      `SELECT id, email, phone, notify_email_enabled, notify_sms_enabled, notify_private_message_enabled
       FROM users
       WHERE id IN (${uniqueRecipients.map(() => '?').join(',')})
         AND (is_deleted = 0 OR is_deleted IS NULL)`
    )
    .bind(...uniqueRecipients)
    .all();

  const recipientMap = new Map((recipientRows || []).map((r) => [r.id, r]));
  if (recipientMap.size < uniqueRecipients.length) {
    return NextResponse.json({ error: 'One or more recipients could not be found.' }, { status: 400 });
  }

  const type = uniqueRecipients.length === 1 && !subject && !broadcastRole ? 'direct' : 'group';
  const now = Date.now();

  async function notifyRecipient(uid, conversationId, messageId, text) {
    const recipient = recipientMap.get(uid) || {};
    const wantsDmNotif = recipient.notify_private_message_enabled !== 0;
    if (!wantsDmNotif) return;

    await insertNotificationWithOptionalSubId(db, {
      id: crypto.randomUUID(),
      user_id: uid,
      actor_user_id: user.id,
      type: 'private_message',
      target_type: 'dm_conversation',
      target_id: conversationId,
      created_at: now,
      target_sub_id: messageId
    });

    try {
      await sendOutboundNotification({
        requestUrl: request.url,
        recipient,
        actorUsername: user.username || 'Someone',
        type: 'private_message',
        targetType: 'dm_conversation',
        targetId: conversationId,
        targetTitle: subject || null,
        bodySnippet: text,
        typeEnabled: true
      });
    } catch {
      // ignore outbound errors
    }
  }

  // For direct: reuse existing conversation between these two users (even if one previously left)
  if (type === 'direct') {
    const otherId = uniqueRecipients[0];
    const existing = await db
      .prepare(
        `SELECT c.id, p1.left_at AS self_left_at, p2.left_at AS other_left_at
         FROM dm_conversations c
         JOIN dm_participants p1 ON p1.conversation_id = c.id AND p1.user_id = ?
         JOIN dm_participants p2 ON p2.conversation_id = c.id AND p2.user_id = ?
         WHERE c.type = 'direct' AND (c.is_deleted = 0 OR c.is_deleted IS NULL)
         ORDER BY c.updated_at DESC
         LIMIT 1`
      )
      .bind(user.id, otherId)
      .first();

    if (existing) {
      // Re-activate participants if either had left
      if (existing.self_left_at != null) {
        await db
          .prepare('UPDATE dm_participants SET left_at = NULL WHERE conversation_id = ? AND user_id = ?')
          .bind(existing.id, user.id)
          .run();
      }
      if (existing.other_left_at != null) {
        await db
          .prepare('UPDATE dm_participants SET left_at = NULL WHERE conversation_id = ? AND user_id = ?')
          .bind(existing.id, otherId)
          .run();
      }

      if (firstMessage) {
        const messageId = crypto.randomUUID();
        await db
          .prepare(
            `INSERT INTO dm_messages (id, conversation_id, author_user_id, body, created_at, is_deleted)
             VALUES (?, ?, ?, ?, ?, 0)`
          )
          .bind(messageId, existing.id, user.id, firstMessage, now)
          .run();
        await db
          .prepare('UPDATE dm_conversations SET updated_at = ? WHERE id = ?')
          .bind(now, existing.id)
          .run();
        try {
          await db
            .prepare('UPDATE dm_participants SET last_read_at = ? WHERE conversation_id = ? AND user_id = ?')
            .bind(now, existing.id, user.id)
            .run();
        } catch {
          // pre-0085 fallback
        }
        await notifyRecipient(otherId, existing.id, messageId, firstMessage);
      }

      return NextResponse.json({ conversationId: existing.id, existing: true });
    }
  }

  const conversationId = crypto.randomUUID();

  await db
    .prepare(
      'INSERT INTO dm_conversations (id, type, subject, created_at, updated_at) VALUES (?, ?, ?, ?, ?)'
    )
    .bind(conversationId, type, subject, now, now)
    .run();

  try {
    await db
      .prepare(
        'INSERT INTO dm_participants (conversation_id, user_id, joined_at, last_read_at) VALUES (?, ?, ?, ?)'
      )
      .bind(conversationId, user.id, now, now)
      .run();
  } catch {
    await db
      .prepare(
        'INSERT INTO dm_participants (conversation_id, user_id, joined_at) VALUES (?, ?, ?)'
      )
      .bind(conversationId, user.id, now)
      .run();
  }

  for (const uid of uniqueRecipients) {
    await db
      .prepare(
        'INSERT INTO dm_participants (conversation_id, user_id, joined_at) VALUES (?, ?, ?)'
      )
      .bind(conversationId, uid, now)
      .run();
  }

  if (firstMessage) {
    const messageId = crypto.randomUUID();
    await db
      .prepare(
        `INSERT INTO dm_messages (id, conversation_id, author_user_id, body, created_at, is_deleted)
         VALUES (?, ?, ?, ?, ?, 0)`
      )
      .bind(messageId, conversationId, user.id, firstMessage, now)
      .run();

    for (const uid of uniqueRecipients) {
      await notifyRecipient(uid, conversationId, messageId, firstMessage);
    }
  }

  return NextResponse.json({ conversationId, existing: false });
}
