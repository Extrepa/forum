import { NextResponse } from 'next/server';
import { getDb } from '../../../../lib/db';
import { getSessionUser } from '../../../../lib/auth';

function truncate(value, max = 70) {
  const input = typeof value === 'string' ? value.trim() : '';
  if (!input) return '';
  if (input.length <= max) return input;
  return `${input.slice(0, max - 1)}…`;
}

/** GET /api/messages/preview - Return recent DM conversations + unread count */
export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ unreadCount: 0, items: [] });
  }

  const db = await getDb();
  try {
    const { results } = await db
      .prepare(
        `SELECT c.id, c.type, c.subject, c.updated_at,
                (SELECT body FROM dm_messages WHERE conversation_id = c.id AND is_deleted = 0 ORDER BY created_at DESC LIMIT 1) AS preview,
                (SELECT created_at FROM dm_messages WHERE conversation_id = c.id AND is_deleted = 0 ORDER BY created_at DESC LIMIT 1) AS last_at,
                (SELECT u.username FROM dm_messages m JOIN users u ON u.id = m.author_user_id WHERE m.conversation_id = c.id AND m.is_deleted = 0 ORDER BY m.created_at DESC LIMIT 1) AS author_username,
                (SELECT COUNT(*) FROM dm_messages m
                 WHERE m.conversation_id = c.id
                   AND m.is_deleted = 0
                   AND m.author_user_id != ?
                   AND (p.last_read_at IS NULL OR m.created_at > p.last_read_at)) AS unread_count
         FROM dm_conversations c
         JOIN dm_participants p ON p.conversation_id = c.id
         WHERE p.user_id = ? AND p.left_at IS NULL
           AND (c.is_deleted = 0 OR c.is_deleted IS NULL)
         ORDER BY COALESCE(
           (SELECT MAX(created_at) FROM dm_messages WHERE conversation_id = c.id AND is_deleted = 0),
           c.updated_at
         ) DESC
         LIMIT 8`
      )
      .bind(user.id, user.id)
      .all();

    const rows = results || [];
    const unreadCount = rows.reduce((sum, row) => sum + Number(row.unread_count || 0), 0);
    const items = rows.map((row) => ({
      id: row.id,
      type: row.type,
      subject: row.subject || null,
      author_username: row.author_username || 'Member',
      preview: truncate(row.preview),
      created_at: row.last_at || row.updated_at || 0,
      unread_count: Number(row.unread_count || 0),
      href: `/messages?conversation=${encodeURIComponent(row.id)}`
    }));

    return NextResponse.json({ unreadCount, items });
  } catch {
    return NextResponse.json({ unreadCount: 0, items: [] });
  }
}
