import { NextResponse } from 'next/server';
import { getDb } from '../../../lib/db';
import { getSessionUser } from '../../../lib/auth';
import { corsPreflight, getCorsHeaders } from '../../../lib/cors';

const CORS_OPTS = { methods: 'GET, OPTIONS', credentials: true };

export async function OPTIONS(request) {
  return corsPreflight(request, CORS_OPTS);
}

export async function GET(request) {
  const headers = getCorsHeaders(request, CORS_OPTS);
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ unreadCount: 0, generalUnreadCount: 0, dmUnreadCount: 0, items: [] }, { headers });
  }

  const db = await getDb();
  const systemPruneCutoff = Date.now() - 30 * 24 * 60 * 60 * 1000;

  let unreadCount = 0;
  let generalUnreadCount = 0;
  let dmUnreadCount = 0;
  let items = [];

  try {
    const [unreadRes, generalRes, itemsRes] = await db.batch([
      db
        .prepare('SELECT COUNT(*) AS count FROM notifications WHERE user_id = ? AND read_at IS NULL')
        .bind(user.id),
      db
        .prepare("SELECT COUNT(*) AS count FROM notifications WHERE user_id = ? AND read_at IS NULL AND type != 'private_message'")
        .bind(user.id),
      db
        .prepare(
          `SELECT n.id, n.type, n.target_type, n.target_id, n.created_at, n.read_at, n.seen_at,
                  p.type AS target_post_category,
                  u.username AS actor_username
           FROM notifications n
           LEFT JOIN posts p ON n.target_type = 'post' AND p.id = n.target_id
           LEFT JOIN users u ON u.id = n.actor_user_id
           WHERE n.user_id = ?
             AND NOT (
               n.read_at IS NOT NULL
               AND n.type IN ('admin_signup', 'new_visitor', 'welcome', 'navigation_tip')
               AND n.created_at < ?
             )
           ORDER BY n.created_at DESC
           LIMIT 35`
        )
        .bind(user.id, systemPruneCutoff)
    ]);

    unreadCount = Number(unreadRes?.results?.[0]?.count || 0);
    generalUnreadCount = Number(generalRes?.results?.[0]?.count || 0);
    items = itemsRes?.results || [];
  } catch {
    // Rollout-safe: if seen_at column doesn't exist yet, use simpler query
    const [unread, generalUnread, itemsOut] = await Promise.all([
      db
        .prepare('SELECT COUNT(*) AS count FROM notifications WHERE user_id = ? AND read_at IS NULL')
        .bind(user.id)
        .first(),
      db
        .prepare("SELECT COUNT(*) AS count FROM notifications WHERE user_id = ? AND read_at IS NULL AND type != 'private_message'")
        .bind(user.id)
        .first(),
      db
        .prepare(
          `SELECT n.id, n.type, n.target_type, n.target_id, n.created_at, n.read_at,
                  p.type AS target_post_category,
                  u.username AS actor_username
           FROM notifications n
           LEFT JOIN posts p ON n.target_type = 'post' AND p.id = n.target_id
           LEFT JOIN users u ON u.id = n.actor_user_id
           WHERE n.user_id = ?
             AND NOT (
               n.read_at IS NOT NULL
               AND n.type IN ('admin_signup', 'new_visitor', 'welcome', 'navigation_tip')
               AND n.created_at < ?
             )
           ORDER BY n.created_at DESC
           LIMIT 35`
        )
        .bind(user.id, systemPruneCutoff)
        .all()
    ]);

    unreadCount = Number(unread?.count || 0);
    generalUnreadCount = Number(generalUnread?.count || 0);
    items = itemsOut?.results || [];
  }

  // Compute unread DM message count independently from bell notifications
  try {
    const dmRow = await db
      .prepare(
        `SELECT COUNT(*) AS count
         FROM dm_messages m
         JOIN dm_participants p ON p.conversation_id = m.conversation_id
         JOIN dm_conversations c ON c.id = m.conversation_id
         WHERE p.user_id = ? AND p.left_at IS NULL
           AND (c.is_deleted = 0 OR c.is_deleted IS NULL)
           AND m.is_deleted = 0
           AND m.author_user_id != ?
           AND (p.last_read_at IS NULL OR m.created_at > p.last_read_at)`
      )
      .bind(user.id, user.id)
      .first();
    dmUnreadCount = Number(dmRow?.count || 0);
  } catch {
    dmUnreadCount = Math.max(0, unreadCount - generalUnreadCount);
  }

  return NextResponse.json(
    {
      unreadCount,
      generalUnreadCount,
      dmUnreadCount,
      items
    },
    { headers }
  );
}
