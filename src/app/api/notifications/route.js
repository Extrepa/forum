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
    return NextResponse.json({ unreadCount: 0, items: [] }, { headers });
  }

  const db = await getDb();
  const systemPruneCutoff = Date.now() - 30 * 24 * 60 * 60 * 1000;

  try {
    const [unreadRes, itemsRes] = await db.batch([
      db
        .prepare('SELECT COUNT(*) AS count FROM notifications WHERE user_id = ? AND read_at IS NULL')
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
           LIMIT 25`
        )
        .bind(user.id, systemPruneCutoff)
    ]);

    return NextResponse.json({
      unreadCount: unreadRes?.results?.[0]?.count || 0,
      items: itemsRes?.results || []
    }, { headers });
  } catch (e) {
    // Rollout-safe: if seen_at column doesn't exist yet, use old query
    const [unread, itemsOut] = await Promise.all([
      db
        .prepare('SELECT COUNT(*) AS count FROM notifications WHERE user_id = ? AND read_at IS NULL')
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
           LIMIT 25`
        )
        .bind(user.id, systemPruneCutoff)
        .all()
    ]);

    return NextResponse.json({
      unreadCount: unread?.count || 0,
      items: itemsOut?.results || []
    }, { headers });
  }
}
