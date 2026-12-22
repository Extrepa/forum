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

async function safeCount(db, sql, binds = []) {
  try {
    const stmt = db.prepare(sql);
    const row = await (binds.length ? stmt.bind(...binds) : stmt).first();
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
      totalPostsCount,
      recentPosts24h,
      recentReplies24h,
      activeUsersCount24h,
      activeUsersRows,
      newestMemberRows,
      announcements,
      music,
      projects,
      devlogs,
      sharedPosts,
      upcomingEvents,
      recentTimelineComments,
      recentMusicComments,
      recentProjectReplies,
      recentDevLogComments,
      recentPostComments,
    ] = await Promise.all([
      safeCount(db, 'SELECT COUNT(*) AS count FROM users WHERE is_deleted = 0 OR is_deleted IS NULL'),
      safeCount(
        db,
        `SELECT
          (SELECT COUNT(*) FROM timeline_updates WHERE is_deleted = 0 OR is_deleted IS NULL)
          + (SELECT COUNT(*) FROM forum_threads WHERE is_deleted = 0 OR is_deleted IS NULL)
          + (SELECT COUNT(*) FROM events WHERE is_deleted = 0 OR is_deleted IS NULL)
          + (SELECT COUNT(*) FROM music_posts WHERE is_deleted = 0 OR is_deleted IS NULL)
          + (SELECT COUNT(*) FROM projects WHERE is_deleted = 0 OR is_deleted IS NULL)
          + (SELECT COUNT(*) FROM posts WHERE is_deleted = 0 OR is_deleted IS NULL)
          + (SELECT COUNT(*) FROM dev_logs WHERE is_deleted = 0 OR is_deleted IS NULL) AS count`
      ),
      safeCount(
        db,
        `SELECT
          (SELECT COUNT(*) FROM timeline_updates WHERE created_at >= ? AND (is_deleted = 0 OR is_deleted IS NULL))
          + (SELECT COUNT(*) FROM forum_threads WHERE created_at >= ? AND (is_deleted = 0 OR is_deleted IS NULL))
          + (SELECT COUNT(*) FROM events WHERE created_at >= ? AND (is_deleted = 0 OR is_deleted IS NULL))
          + (SELECT COUNT(*) FROM music_posts WHERE created_at >= ? AND (is_deleted = 0 OR is_deleted IS NULL))
          + (SELECT COUNT(*) FROM projects WHERE created_at >= ? AND (is_deleted = 0 OR is_deleted IS NULL))
          + (SELECT COUNT(*) FROM posts WHERE created_at >= ? AND (is_deleted = 0 OR is_deleted IS NULL))
          + (SELECT COUNT(*) FROM dev_logs WHERE created_at >= ? AND (is_deleted = 0 OR is_deleted IS NULL)) AS count`,
        [recentCutoff, recentCutoff, recentCutoff, recentCutoff, recentCutoff, recentCutoff, recentCutoff]
      ),
      safeCount(
        db,
        `SELECT
          (SELECT COUNT(*) FROM timeline_comments WHERE created_at >= ? AND (is_deleted = 0 OR is_deleted IS NULL))
          + (SELECT COUNT(*) FROM forum_replies WHERE created_at >= ? AND (is_deleted = 0 OR is_deleted IS NULL))
          + (SELECT COUNT(*) FROM event_comments WHERE created_at >= ? AND (is_deleted = 0 OR is_deleted IS NULL))
          + (SELECT COUNT(*) FROM music_comments WHERE created_at >= ? AND (is_deleted = 0 OR is_deleted IS NULL))
          + (SELECT COUNT(*) FROM project_replies WHERE created_at >= ? AND (is_deleted = 0 OR is_deleted IS NULL))
          + (SELECT COUNT(*) FROM post_comments WHERE created_at >= ? AND (is_deleted = 0 OR is_deleted IS NULL))
          + (SELECT COUNT(*) FROM dev_log_comments WHERE created_at >= ? AND (is_deleted = 0 OR is_deleted IS NULL)) AS count`,
        [recentCutoff, recentCutoff, recentCutoff, recentCutoff, recentCutoff, recentCutoff, recentCutoff]
      ),
      safeCount(
        db,
        `SELECT COUNT(*) AS count FROM users WHERE (is_deleted = 0 OR is_deleted IS NULL) AND last_seen >= ?`,
        [recentCutoff]
      ),
      safeAll(
        db,
        `SELECT username AS author,
                preferred_username_color_index AS author_color_index,
                role AS author_role,
                avatar_key AS author_avatar_key,
                profile_mood_text AS author_mood_text,
                profile_mood_emoji AS author_mood_emoji,
                profile_show_role AS author_show_role,
                last_seen
         FROM users
         WHERE (is_deleted = 0 OR is_deleted IS NULL)
           AND last_seen IS NOT NULL
         ORDER BY last_seen DESC
         LIMIT 3`
      ),
      safeAll(
        db,
        `SELECT username AS author,
                preferred_username_color_index AS author_color_index,
                role AS author_role,
                avatar_key AS author_avatar_key,
                profile_mood_text AS author_mood_text,
                profile_mood_emoji AS author_mood_emoji,
                profile_show_role AS author_show_role,
                created_at
         FROM users
         WHERE (is_deleted = 0 OR is_deleted IS NULL)
         ORDER BY created_at DESC
         LIMIT 1`
      ),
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
      safeAll(
        db,
        `SELECT timeline_comments.created_at,
                timeline_updates.id AS parent_id,
                timeline_updates.title AS parent_title,
                users.username AS author,
                users.preferred_username_color_index AS author_color_index,
                users.role AS author_role,
                users.avatar_key AS author_avatar_key,
                users.profile_mood_text AS author_mood_text,
                users.profile_mood_emoji AS author_mood_emoji,
                users.profile_show_role AS author_show_role
         FROM timeline_comments
         JOIN timeline_updates ON timeline_updates.id = timeline_comments.update_id
         JOIN users ON users.id = timeline_comments.author_user_id
         WHERE timeline_updates.moved_to_id IS NULL
           AND (timeline_comments.is_deleted = 0 OR timeline_comments.is_deleted IS NULL)
           AND (timeline_updates.is_hidden = 0 OR timeline_updates.is_hidden IS NULL)
           AND (timeline_updates.is_deleted = 0 OR timeline_updates.is_deleted IS NULL)
         ORDER BY timeline_comments.created_at DESC
         LIMIT 3`
      ),
      safeAll(
        db,
        `SELECT music_comments.created_at,
                music_posts.id AS parent_id,
                music_posts.title AS parent_title,
                users.username AS author,
                users.preferred_username_color_index AS author_color_index,
                users.role AS author_role,
                users.avatar_key AS author_avatar_key,
                users.profile_mood_text AS author_mood_text,
                users.profile_mood_emoji AS author_mood_emoji,
                users.profile_show_role AS author_show_role
         FROM music_comments
         JOIN music_posts ON music_posts.id = music_comments.post_id
         JOIN users ON users.id = music_comments.author_user_id
         WHERE music_posts.moved_to_id IS NULL
           AND (music_comments.is_deleted = 0 OR music_comments.is_deleted IS NULL)
           AND (music_posts.is_hidden = 0 OR music_posts.is_hidden IS NULL)
           AND (music_posts.is_deleted = 0 OR music_posts.is_deleted IS NULL)
         ORDER BY music_comments.created_at DESC
         LIMIT 3`
      ),
      safeAll(
        db,
        `SELECT project_replies.created_at,
                projects.id AS parent_id,
                projects.title AS parent_title,
                users.username AS author,
                users.preferred_username_color_index AS author_color_index,
                users.role AS author_role,
                users.avatar_key AS author_avatar_key,
                users.profile_mood_text AS author_mood_text,
                users.profile_mood_emoji AS author_mood_emoji,
                users.profile_show_role AS author_show_role
         FROM project_replies
         JOIN projects ON projects.id = project_replies.project_id
         JOIN users ON users.id = project_replies.author_user_id
         WHERE projects.moved_to_id IS NULL
           AND (project_replies.is_deleted = 0 OR project_replies.is_deleted IS NULL)
           AND (projects.is_hidden = 0 OR projects.is_hidden IS NULL)
           AND (projects.is_deleted = 0 OR projects.is_deleted IS NULL)
         ORDER BY project_replies.created_at DESC
         LIMIT 3`
      ),
      safeAll(
        db,
        `SELECT dev_log_comments.created_at,
                dev_logs.id AS parent_id,
                dev_logs.title AS parent_title,
                users.username AS author,
                users.preferred_username_color_index AS author_color_index,
                users.role AS author_role,
                users.avatar_key AS author_avatar_key,
                users.profile_mood_text AS author_mood_text,
                users.profile_mood_emoji AS author_mood_emoji,
                users.profile_show_role AS author_show_role
         FROM dev_log_comments
         JOIN dev_logs ON dev_logs.id = dev_log_comments.log_id
         JOIN users ON users.id = dev_log_comments.author_user_id
         WHERE (dev_log_comments.is_deleted = 0 OR dev_log_comments.is_deleted IS NULL)
           AND (dev_logs.is_hidden = 0 OR dev_logs.is_hidden IS NULL)
           AND (dev_logs.is_deleted = 0 OR dev_logs.is_deleted IS NULL)
         ORDER BY dev_log_comments.created_at DESC
         LIMIT 3`
      ),
      safeAll(
        db,
        `SELECT post_comments.created_at,
                posts.id AS parent_id,
                posts.type AS parent_type,
                posts.title AS parent_title,
                users.username AS author,
                users.preferred_username_color_index AS author_color_index,
                users.role AS author_role,
                users.avatar_key AS author_avatar_key,
                users.profile_mood_text AS author_mood_text,
                users.profile_mood_emoji AS author_mood_emoji,
                users.profile_show_role AS author_show_role
         FROM post_comments
         JOIN posts ON posts.id = post_comments.post_id
         JOIN users ON users.id = post_comments.author_user_id
         WHERE posts.type IN ('art', 'nostalgia', 'lore', 'memories')
           AND (posts.is_private = 0 OR posts.is_private IS NULL)
           AND (posts.visibility_scope IS NULL OR posts.visibility_scope = 'members')
           AND (post_comments.is_deleted = 0 OR post_comments.is_deleted IS NULL)
           AND (posts.is_hidden = 0 OR posts.is_hidden IS NULL)
           AND (posts.is_deleted = 0 OR posts.is_deleted IS NULL)
         ORDER BY post_comments.created_at DESC
         LIMIT 4`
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

    const activeUsers = activeUsersRows.map((r) => ({
      ...mapAuthor(r),
      lastSeen: r.last_seen,
    }));

    const newestMember = newestMemberRows[0]
      ? {
          ...mapAuthor(newestMemberRows[0]),
          createdAt: newestMemberRows[0].created_at,
        }
      : null;

    const recentReplies = [
      ...recentTimelineComments.map((r) => ({
        kind: 'comment',
        section: 'Announcement',
        postTitle: r.parent_title || 'Update',
        ...mapAuthor(r),
        createdAt: r.created_at,
        url: `https://forum.errl.wtf/announcements/${r.parent_id}`,
      })),
      ...recentMusicComments.map((r) => ({
        kind: 'comment',
        section: 'Music',
        postTitle: r.parent_title || 'Music post',
        ...mapAuthor(r),
        createdAt: r.created_at,
        url: `https://forum.errl.wtf/music/${r.parent_id}`,
      })),
      ...recentProjectReplies.map((r) => ({
        kind: 'reply',
        section: 'Project',
        postTitle: r.parent_title || 'Project',
        ...mapAuthor(r),
        createdAt: r.created_at,
        url: `https://forum.errl.wtf/projects/${r.parent_id}`,
      })),
      ...recentDevLogComments.map((r) => ({
        kind: 'comment',
        section: 'Development',
        postTitle: r.parent_title || 'Devlog',
        ...mapAuthor(r),
        createdAt: r.created_at,
        url: `https://forum.errl.wtf/devlog/${r.parent_id}`,
      })),
      ...recentPostComments.map((r) => ({
        kind: 'comment',
        section: typeLabel(r.parent_type),
        postTitle: r.parent_title || 'Untitled',
        ...mapAuthor(r),
        createdAt: r.created_at,
        url:
          r.parent_type === 'lore' || r.parent_type === 'memories'
            ? `https://forum.errl.wtf/lore-memories/${r.parent_id}`
            : `https://forum.errl.wtf/${r.parent_type}/${r.parent_id}`,
      })),
    ]
      .filter((item) => item.createdAt)
      .sort((a, b) => Number(b.createdAt) - Number(a.createdAt))
      .slice(0, 4);

    return NextResponse.json(
      {
        ok: true,
        forumUrl: 'https://forum.errl.wtf',
        stats: {
          members: memberCount,
          totalPosts: totalPostsCount,
          recentPosts24h,
          recentReplies24h,
          activeUsers24h: activeUsersCount24h,
          recentPublicItems: latest.length,
          upcomingEvents: events.length,
        },
        activity: {
          activeUsers,
          newestMember,
          recentReplies,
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
