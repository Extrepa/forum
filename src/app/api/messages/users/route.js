import { NextResponse } from 'next/server';
import { getDb } from '../../../../lib/db';
import { getSessionUser } from '../../../../lib/auth';
import { getAvatarUrl } from '../../../../lib/media';

function formatUserRow(u) {
  return {
    id: u.id,
    username: u.username,
    role: u.role || 'user',
    avatar_key: u.avatar_key || null,
    avatarUrl: getAvatarUrl(u.avatar_key || null),
    preferred_username_color_index: u.preferred_username_color_index ?? null,
    last_seen: u.last_seen ?? null,
    profile_mood_emoji: u.profile_mood_emoji || '',
    profile_mood_text: u.profile_mood_text || ''
  };
}

/**
 * GET /api/messages/users
 * - ?list=all (or no params): return active members (up to 200) ordered by recent activity + recentIds
 * - ?list=recent: return recent DM partners
 * - ?q=<term>: search users by username substring
 * - ?username=<exact>: lookup a single user by exact username (case-insensitive)
 * - &for=mentions: kept compatible for @mention autocomplete
 */
export async function GET(request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const q = String(searchParams.get('q') || '').trim();
  const list = searchParams.get('list');
  const exactUsername = String(searchParams.get('username') || '').trim();
  const forMentions = searchParams.get('for') === 'mentions';

  const db = await getDb();

  try {
    // Exact lookup for /messages?to=<username>
    if (exactUsername) {
      let row = null;
      try {
        row = await db
          .prepare(
            `SELECT id, username, role, avatar_key, preferred_username_color_index, last_seen, profile_mood_emoji, profile_mood_text
             FROM users
             WHERE username_norm = ? AND id != ? AND (is_deleted = 0 OR is_deleted IS NULL)
             LIMIT 1`
          )
          .bind(exactUsername.toLowerCase(), user.id)
          .first();
      } catch {
        row = await db
          .prepare(
            `SELECT id, username, role, preferred_username_color_index
             FROM users
             WHERE username_norm = ? AND id != ? AND (is_deleted = 0 OR is_deleted IS NULL)
             LIMIT 1`
          )
          .bind(exactUsername.toLowerCase(), user.id)
          .first();
      }
      return NextResponse.json({ user: row ? formatUserRow(row) : null });
    }

    // Recent DM partners
    if (list === 'recent') {
      let results = [];
      try {
        const res = await db
          .prepare(
            `SELECT u.id, u.username, u.role, u.avatar_key, u.preferred_username_color_index, u.last_seen, u.profile_mood_emoji, u.profile_mood_text, MAX(c.updated_at) AS last_conv_at
             FROM dm_participants p
             JOIN dm_conversations c ON c.id = p.conversation_id
             JOIN dm_participants p2 ON p2.conversation_id = c.id AND p2.user_id != ?
             JOIN users u ON u.id = p2.user_id
             WHERE p.user_id = ? AND p.left_at IS NULL
               AND (c.is_deleted = 0 OR c.is_deleted IS NULL)
               AND u.id != ?
               AND (u.is_deleted = 0 OR u.is_deleted IS NULL)
             GROUP BY u.id
             ORDER BY last_conv_at DESC
             LIMIT 25`
          )
          .bind(user.id, user.id, user.id)
          .all();
        results = res?.results || [];
      } catch {
        const res = await db
          .prepare(
            `SELECT DISTINCT u.id, u.username, u.role, u.preferred_username_color_index
             FROM dm_participants p
             JOIN dm_conversations c ON c.id = p.conversation_id
             JOIN dm_participants p2 ON p2.conversation_id = c.id AND p2.user_id != ?
             JOIN users u ON u.id = p2.user_id
             WHERE p.user_id = ? AND p.left_at IS NULL
               AND u.id != ?
               AND (u.is_deleted = 0 OR u.is_deleted IS NULL)
             ORDER BY c.updated_at DESC
             LIMIT 25`
          )
          .bind(user.id, user.id, user.id)
          .all();
        results = res?.results || [];
      }

      return NextResponse.json({
        users: results.map(formatUserRow)
      });
    }

    // Substring search
    if (q) {
      const term = `%${q}%`;
      const normTerm = `%${q.toLowerCase()}%`;
      let results = [];
      try {
        const res = await db
          .prepare(
            `SELECT id, username, role, avatar_key, preferred_username_color_index, last_seen, profile_mood_emoji, profile_mood_text
             FROM users
             WHERE (username LIKE ? OR username_norm LIKE ?)
               AND id != ?
               AND (is_deleted = 0 OR is_deleted IS NULL)
             ORDER BY COALESCE(last_seen, 0) DESC, username ASC
             LIMIT 50`
          )
          .bind(term, normTerm, user.id)
          .all();
        results = res?.results || [];
      } catch {
        const res = await db
          .prepare(
            `SELECT id, username, role, preferred_username_color_index
             FROM users
             WHERE (username LIKE ? OR username_norm LIKE ?)
               AND id != ?
               AND (is_deleted = 0 OR is_deleted IS NULL)
             ORDER BY username ASC
             LIMIT 50`
          )
          .bind(term, normTerm, user.id)
          .all();
        results = res?.results || [];
      }

      return NextResponse.json({
        users: results.map(formatUserRow)
      });
    }

    // Default / list=all: full active member directory + recentIds for DM picker
    const limit = forMentions ? 100 : 200;
    let results = [];
    try {
      const res = await db
        .prepare(
          `SELECT id, username, role, avatar_key, preferred_username_color_index, last_seen, profile_mood_emoji, profile_mood_text
           FROM users
           WHERE id != ? AND (is_deleted = 0 OR is_deleted IS NULL)
           ORDER BY COALESCE(last_seen, 0) DESC, username ASC
           LIMIT ?`
        )
        .bind(user.id, limit)
        .all();
      results = res?.results || [];
    } catch {
      const res = await db
        .prepare(
          `SELECT id, username, role, preferred_username_color_index
           FROM users
           WHERE id != ? AND (is_deleted = 0 OR is_deleted IS NULL)
           ORDER BY username ASC
           LIMIT ?`
        )
        .bind(user.id, limit)
        .all();
      results = res?.results || [];
    }

    let recentIds = [];
    if (!forMentions) {
      try {
        const recRes = await db
          .prepare(
            `SELECT p2.user_id, MAX(c.updated_at) AS last_conv_at
             FROM dm_participants p
             JOIN dm_conversations c ON c.id = p.conversation_id
             JOIN dm_participants p2 ON p2.conversation_id = c.id AND p2.user_id != ?
             WHERE p.user_id = ? AND p.left_at IS NULL
               AND (c.is_deleted = 0 OR c.is_deleted IS NULL)
             GROUP BY p2.user_id
             ORDER BY last_conv_at DESC
             LIMIT 25`
          )
          .bind(user.id, user.id)
          .all();
        recentIds = (recRes?.results || []).map((r) => r.user_id);
      } catch {
        recentIds = [];
      }
    }

    return NextResponse.json({
      users: results.map(formatUserRow),
      recentIds
    });
  } catch (e) {
    console.error('Error searching users:', e);
    return NextResponse.json({ users: [], recentIds: [] });
  }
}
