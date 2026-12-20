import { NextResponse } from 'next/server';
import { getDb } from '../../../../lib/db';
import { corsPreflight, getCorsHeaders } from '../../../../lib/cors';
import { getAvatarUrl } from '../../../../lib/media';

export const dynamic = 'force-dynamic';

const CORS_OPTS = {
  methods: 'GET, OPTIONS',
  credentials: false,
  extraHeaders: { 'Cache-Control': 'public, max-age=60' },
};

function corsHeaders(request) {
  return getCorsHeaders(request, CORS_OPTS);
}

async function safeAll(db, sql, binds = []) {
  try {
    const stmt = db.prepare(sql);
    const out = await (binds.length ? stmt.bind(...binds) : stmt).all();
    return out?.results || [];
  } catch {
    return [];
  }
}

async function safeCount(db, sql) {
  try {
    const row = await db.prepare(sql).first();
    return Number(row?.count || 0);
  } catch {
    return 0;
  }
}

export async function OPTIONS(request) {
  return corsPreflight(request, CORS_OPTS);
}

export async function GET(request) {
  try {
    const db = await getDb();
    const now = Date.now();
    const recentCutoff = now - 24 * 60 * 60 * 1000;

    const [
      memberCount,
      announcements,
      music,
      projects,
      devlogs,
      sharedPosts,
      upcomingEvents,
    ] = await Promise.all([
      safeCount(db, 'SELECT COUNT(*) AS count FROM users WHERE is_deleted = 0 OR is_deleted IS NULL'),
      safeAll(
        db,
        `SELECT timeline_updates.id, timeline_updates.title, timeline_updates.created_at,
                users.username AS author,
                users.preferred_username_color_index AS author_color_index,
                users.role AS author_role,
                users.avatar_key AS author_avatar_key,
                users.profile_mood_text AS author_mood_text,
                users.profile_mood_emoji AS author_mood_emoji,
                users.profile_show_role AS author_show_role
         FROM timeline_updates
         JOIN users ON users.id = timeline_updates.author_user_id
         WHERE timeline_updates.moved_to_id IS NULL
           AND (timeline_updates.is_hidden = 0 OR timeline_updates.is_hidden IS NULL)
           AND (timeline_updates.is_deleted = 0 OR timeline_updates.is_deleted IS NULL)
         ORDER BY timeline_updates.created_at DESC
         LIMIT 4`
      ),
      safeAll(
        db,
        `SELECT music_posts.id, music_posts.title, music_posts.created_at,
                users.username AS author,
                users.preferred_username_color_index AS author_color_index,
                users.role AS author_role,
                users.avatar_key AS author_avatar_key,
                users.profile_mood_text AS author_mood_text,
                users.profile_mood_emoji AS author_mood_emoji,
                users.profile_show_role AS author_show_role
         FROM music_posts
         JOIN users ON users.id = music_posts.author_user_id
         WHERE music_posts.moved_to_id IS NULL
           AND (music_posts.is_hidden = 0 OR music_posts.is_hidden IS NULL)
           AND (music_posts.is_deleted = 0 OR music_posts.is_deleted IS NULL)
         ORDER BY music_posts.created_at DESC
         LIMIT 4`
      ),
      safeAll(
        db,
        `SELECT projects.id, projects.title, projects.created_at,
                users.username AS author,
                users.preferred_username_color_index AS author_color_index,
                users.role AS author_role,
                users.avatar_key AS author_avatar_key,
                users.profile_mood_text AS author_mood_text,
                users.profile_mood_emoji AS author_mood_emoji,
                users.profile_show_role AS author_show_role
         FROM projects
         JOIN users ON users.id = projects.author_user_id
         WHERE projects.moved_to_id IS NULL
           AND (projects.is_hidden = 0 OR projects.is_hidden IS NULL)
           AND (projects.is_deleted = 0 OR projects.is_deleted IS NULL)
         ORDER BY projects.created_at DESC
         LIMIT 4`
      ),
      safeAll(
        db,
        `SELECT dev_logs.id, dev_logs.title, dev_logs.created_at,
                users.username AS author,
                users.preferred_username_color_index AS author_color_index,
                users.role AS author_role,
                users.avatar_key AS author_avatar_key,
                users.profile_mood_text AS author_mood_text,
                users.profile_mood_emoji AS author_mood_emoji,
                users.profile_show_role AS author_show_role
         FROM dev_logs
         JOIN users ON users.id = dev_logs.author_user_id
         WHERE (dev_logs.is_hidden = 0 OR dev_logs.is_hidden IS NULL)
           AND (dev_logs.is_deleted = 0 OR dev_logs.is_deleted IS NULL)
         ORDER BY dev_logs.created_at DESC
         LIMIT 4`
      ),
      safeAll(
        db,
        `SELECT posts.id, posts.type, posts.title, posts.created_at,
                users.username AS author,
                users.preferred_username_color_index AS author_color_index,
                users.role AS author_role,
                users.avatar_key AS author_avatar_key,
                users.profile_mood_text AS author_mood_text,
                users.profile_mood_emoji AS author_mood_emoji,
                users.profile_show_role AS author_show_role
         FROM posts
         JOIN users ON users.id = posts.author_user_id
         WHERE posts.type IN ('art', 'nostalgia', 'lore', 'memories')
           AND (posts.is_private = 0 OR posts.is_private IS NULL)
           AND (posts.visibility_scope IS NULL OR posts.visibility_scope = 'members')
           AND (posts.is_hidden = 0 OR posts.is_hidden IS NULL)
           AND (posts.is_deleted = 0 OR posts.is_deleted IS NULL)
         ORDER BY posts.created_at DESC
         LIMIT 6`
      ),
      safeAll(
        db,
        `SELECT events.id, events.title, events.starts_at, events.ends_at,
                (SELECT COUNT(*) FROM event_attendees WHERE event_attendees.event_id = events.id) AS attendee_count
         FROM events
         WHERE events.moved_to_id IS NULL
           AND (events.is_hidden = 0 OR events.is_hidden IS NULL)
           AND (events.is_deleted = 0 OR events.is_deleted IS NULL)
           AND (events.visibility_scope IS NULL OR events.visibility_scope = 'members')
           AND events.starts_at >= ?
         ORDER BY events.starts_at ASC
         LIMIT 3`,
        [recentCutoff]
      ),
    ]);

    const typeLabel = (t) =>
      ({ art: 'Art', nostalgia: 'Nostalgia', lore: 'Lore', memories: 'Memories' }[t] || t);

    const mapAuthor = (r) => ({
      author: r.author,
      authorColorIndex:
        r.author_color_index !== null && r.author_color_index !== undefined
          ? Number(r.author_color_index)
          : null,
      authorRole: r.author_role || 'user',
      authorAvatarUrl: r.author_avatar_key ? getAvatarUrl(r.author_avatar_key) : null,
      authorMoodText: r.author_mood_text || null,
      authorMoodEmoji: r.author_mood_emoji || null,
      authorShowRole: r.author_show_role === null || r.author_show_role === undefined ? true : Boolean(r.author_show_role),
    });

    const latest = [
      ...announcements.map((r) => ({
        section: 'Announcement',
        title: r.title || 'Update',
        ...mapAuthor(r),
        createdAt: r.created_at,
        url: `https://forum.errl.wtf/announcements/${r.id}`,
      })),
      ...music.map((r) => ({
        section: 'Music',
        title: r.title,
        ...mapAuthor(r),
        createdAt: r.created_at,
        url: `https://forum.errl.wtf/music/${r.id}`,
      })),
      ...projects.map((r) => ({
        section: 'Project',
        title: r.title,
        ...mapAuthor(r),
        createdAt: r.created_at,
        url: `https://forum.errl.wtf/projects/${r.id}`,
      })),
      ...devlogs.map((r) => ({
        section: 'Development',
        title: r.title || 'Devlog',
        ...mapAuthor(r),
        createdAt: r.created_at,
        url: `https://forum.errl.wtf/devlog/${r.id}`,
      })),
      ...sharedPosts.map((r) => ({
        section: typeLabel(r.type),
        title: r.title || 'Untitled',
        ...mapAuthor(r),
        createdAt: r.created_at,
        url:
          r.type === 'lore' || r.type === 'memories'
            ? `https://forum.errl.wtf/lore-memories/${r.id}`
            : `https://forum.errl.wtf/${r.type}/${r.id}`,
      })),
    ]
      .filter((item) => item.createdAt)
      .sort((a, b) => Number(b.createdAt) - Number(a.createdAt))
      .slice(0, 8);

    const events = upcomingEvents.map((ev) => ({
      id: ev.id,
      title: ev.title,
      startsAt: ev.starts_at,
      endsAt: ev.ends_at || null,
      attendeeCount: Number(ev.attendee_count || 0),
      url: `https://forum.errl.wtf/events/${ev.id}`,
    }));

    return NextResponse.json(
      {
        ok: true,
        forumUrl: 'https://forum.errl.wtf',
        stats: {
          members: memberCount,
          recentPublicItems: latest.length,
          upcomingEvents: events.length,
        },
        latest,
        upcomingEvents: events,
      },
      { headers: corsHeaders(request) }
    );
  } catch (error) {
    console.error('[api/public/pulse] Failed:', error?.message || error);
    return NextResponse.json(
      { ok: false, error: 'Pulse unavailable.' },
      { status: 500, headers: corsHeaders(request) }
    );
  }
}
