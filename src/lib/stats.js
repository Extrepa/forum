/**
 * Single source of truth for user stats (thread/reply counts, activity, profile extras).
 * Used by: GET /api/account/stats, profile page, account page.
 * @param {D1Database} db
 * @param {string} userId
 * @returns {Promise<StatsShape>}
 */
import { POST_TYPE_KEYS } from './contentTypes';
export async function getStatsForUser(db, userId, options = {}) {
  const empty = {
    threadCount: 0,
    replyCount: 0,
    joinDate: null,
    recentThreads: [],
    recentReplies: [],
    recentActivity: [],
    profileLinks: [],
    profileViews: 0,
    timeSpentMinutes: 0,
    avatarEditMinutes: 0,
    profileMoodText: '',
    profileMoodEmoji: '',
    profileSongUrl: '',
    profileSongProvider: '',
    profileSongAutoplayEnabled: false,
    profileHeadline: '',
    profileCoverMode: 'cover',
    defaultProfileTab: null,
  };

  try {
    const postTypePlaceholders = POST_TYPE_KEYS.map(() => '?').join(',');

    // Execute all user stat & recent activity queries in a single D1 batch round-trip
    let batchResults = null;
    try {
      batchResults = await db.batch([
        // 0-7: post & comment counts
        db.prepare('SELECT COUNT(*) as count FROM forum_threads WHERE author_user_id = ? AND (is_deleted = 0 OR is_deleted IS NULL)').bind(userId),
        db.prepare('SELECT COUNT(*) as count FROM dev_logs WHERE author_user_id = ? AND (is_deleted = 0 OR is_deleted IS NULL)').bind(userId),
        db.prepare('SELECT COUNT(*) as count FROM music_posts WHERE author_user_id = ? AND (is_deleted = 0 OR is_deleted IS NULL)').bind(userId),
        db.prepare('SELECT COUNT(*) as count FROM projects WHERE author_user_id = ? AND (is_deleted = 0 OR is_deleted IS NULL)').bind(userId),
        db.prepare('SELECT COUNT(*) as count FROM timeline_updates WHERE author_user_id = ?').bind(userId),
        db.prepare('SELECT COUNT(*) as count FROM events WHERE author_user_id = ? AND (is_deleted = 0 OR is_deleted IS NULL)').bind(userId),
        db.prepare(`SELECT COUNT(*) as count FROM posts WHERE author_user_id = ? AND type IN (${postTypePlaceholders}) AND (is_deleted = 0 OR is_deleted IS NULL)`).bind(userId, ...POST_TYPE_KEYS),
        db.prepare('SELECT COUNT(*) as count FROM post_comments WHERE author_user_id = ? AND is_deleted = 0').bind(userId),
        // 8-13: reply/comment counts
        db.prepare('SELECT COUNT(*) as count FROM forum_replies WHERE author_user_id = ? AND is_deleted = 0').bind(userId),
        db.prepare('SELECT COUNT(*) as count FROM dev_log_comments WHERE author_user_id = ? AND is_deleted = 0').bind(userId),
        db.prepare('SELECT COUNT(*) as count FROM music_comments WHERE author_user_id = ? AND is_deleted = 0').bind(userId),
        db.prepare('SELECT COUNT(*) as count FROM project_replies WHERE author_user_id = ? AND is_deleted = 0').bind(userId),
        db.prepare('SELECT COUNT(*) as count FROM timeline_comments WHERE author_user_id = ? AND is_deleted = 0').bind(userId),
        db.prepare('SELECT COUNT(*) as count FROM event_comments WHERE author_user_id = ? AND is_deleted = 0').bind(userId),
        // 14-20: recent posts
        db.prepare("SELECT id, title, created_at, 'forum_thread' as post_type FROM forum_threads WHERE author_user_id = ? AND (is_deleted = 0 OR is_deleted IS NULL) ORDER BY created_at DESC LIMIT 10").bind(userId),
        db.prepare("SELECT id, title, created_at, 'dev_log' as post_type FROM dev_logs WHERE author_user_id = ? AND (is_deleted = 0 OR is_deleted IS NULL) ORDER BY created_at DESC LIMIT 10").bind(userId),
        db.prepare("SELECT id, title, created_at, 'music_post' as post_type FROM music_posts WHERE author_user_id = ? AND (is_deleted = 0 OR is_deleted IS NULL) ORDER BY created_at DESC LIMIT 10").bind(userId),
        db.prepare("SELECT id, title, created_at, 'project' as post_type FROM projects WHERE author_user_id = ? AND (is_deleted = 0 OR is_deleted IS NULL) ORDER BY created_at DESC LIMIT 10").bind(userId),
        db.prepare("SELECT id, title, created_at, 'timeline_update' as post_type FROM timeline_updates WHERE author_user_id = ? ORDER BY created_at DESC LIMIT 10").bind(userId),
        db.prepare("SELECT id, title, created_at, 'event' as post_type FROM events WHERE author_user_id = ? AND (is_deleted = 0 OR is_deleted IS NULL) ORDER BY created_at DESC LIMIT 10").bind(userId),
        db.prepare(`SELECT id, title, created_at, type as post_type FROM posts WHERE author_user_id = ? AND type IN (${postTypePlaceholders}) AND (is_deleted = 0 OR is_deleted IS NULL) ORDER BY created_at DESC LIMIT 10`).bind(userId, ...POST_TYPE_KEYS),
        // 21-27: recent replies/comments
        db.prepare("SELECT forum_replies.id, forum_replies.created_at, forum_threads.id as thread_id, forum_threads.title as thread_title, 'forum_reply' as reply_type FROM forum_replies JOIN forum_threads ON forum_threads.id = forum_replies.thread_id WHERE forum_replies.author_user_id = ? AND forum_replies.is_deleted = 0 ORDER BY forum_replies.created_at DESC LIMIT 10").bind(userId),
        db.prepare("SELECT dev_log_comments.id, dev_log_comments.created_at, dev_logs.id as thread_id, dev_logs.title as thread_title, 'dev_log_comment' as reply_type FROM dev_log_comments JOIN dev_logs ON dev_logs.id = dev_log_comments.log_id WHERE dev_log_comments.author_user_id = ? AND dev_log_comments.is_deleted = 0 ORDER BY dev_log_comments.created_at DESC LIMIT 10").bind(userId),
        db.prepare("SELECT music_comments.id, music_comments.created_at, music_posts.id as thread_id, music_posts.title as thread_title, 'music_comment' as reply_type FROM music_comments JOIN music_posts ON music_posts.id = music_comments.post_id WHERE music_comments.author_user_id = ? AND music_comments.is_deleted = 0 ORDER BY music_comments.created_at DESC LIMIT 10").bind(userId),
        db.prepare("SELECT project_replies.id, project_replies.created_at, projects.id as thread_id, projects.title as thread_title, 'project_reply' as reply_type FROM project_replies JOIN projects ON projects.id = project_replies.project_id WHERE project_replies.author_user_id = ? AND project_replies.is_deleted = 0 ORDER BY project_replies.created_at DESC LIMIT 10").bind(userId),
        db.prepare("SELECT timeline_comments.id, timeline_comments.created_at, timeline_updates.id as thread_id, timeline_updates.title as thread_title, 'timeline_comment' as reply_type FROM timeline_comments JOIN timeline_updates ON timeline_updates.id = timeline_comments.update_id WHERE timeline_comments.author_user_id = ? AND timeline_comments.is_deleted = 0 ORDER BY timeline_comments.created_at DESC LIMIT 10").bind(userId),
        db.prepare("SELECT event_comments.id, event_comments.created_at, events.id as thread_id, events.title as thread_title, 'event_comment' as reply_type FROM event_comments JOIN events ON events.id = event_comments.event_id WHERE event_comments.author_user_id = ? AND event_comments.is_deleted = 0 ORDER BY event_comments.created_at DESC LIMIT 10").bind(userId),
        db.prepare("SELECT post_comments.id, post_comments.created_at, posts.id as thread_id, posts.title as thread_title, posts.type as post_type, 'post_comment' as reply_type FROM post_comments JOIN posts ON posts.id = post_comments.post_id WHERE post_comments.author_user_id = ? AND post_comments.is_deleted = 0 ORDER BY post_comments.created_at DESC LIMIT 10").bind(userId),
        // 28: user profile info + extras in one query
        db.prepare(
          `SELECT created_at, profile_links, profile_views, time_spent_minutes, avatar_edit_minutes,
                  profile_mood_text, profile_mood_emoji, profile_mood_updated_at,
                  profile_song_url, profile_song_provider, profile_song_autoplay_enabled,
                  profile_headline, profile_show_role, profile_song_provider_glow, default_profile_tab, profile_cover_mode
           FROM users WHERE id = ?`
        ).bind(userId),
      ]);
    } catch (_) {
      batchResults = null;
    }

    let forumThreads, devLogs, musicPosts, projects, timelineUpdates, events;
    let postsCount = 0;
    let postCommentsCount = 0;
    let forumReplies, devLogComments, musicComments, projectReplies, timelineComments, eventComments;
    let recentForumThreads, recentDevLogs, recentMusicPosts, recentProjects, recentTimelineUpdates, recentEvents, recentPostsFromShared;
    let recentForumReplies, recentDevLogComments, recentMusicComments, recentProjectReplies, recentTimelineComments, recentEventComments, recentPostComments;
    let userInfo = null;

    if (batchResults) {
      const firstOf = (idx) => batchResults[idx]?.results?.[0] || null;
      forumThreads = firstOf(0);
      devLogs = firstOf(1);
      musicPosts = firstOf(2);
      projects = firstOf(3);
      timelineUpdates = firstOf(4);
      events = firstOf(5);
      postsCount = firstOf(6)?.count || 0;
      postCommentsCount = firstOf(7)?.count || 0;
      forumReplies = firstOf(8);
      devLogComments = firstOf(9);
      musicComments = firstOf(10);
      projectReplies = firstOf(11);
      timelineComments = firstOf(12);
      eventComments = firstOf(13);
      recentForumThreads = batchResults[14];
      recentDevLogs = batchResults[15];
      recentMusicPosts = batchResults[16];
      recentProjects = batchResults[17];
      recentTimelineUpdates = batchResults[18];
      recentEvents = batchResults[19];
      recentPostsFromShared = batchResults[20];
      recentForumReplies = batchResults[21];
      recentDevLogComments = batchResults[22];
      recentMusicComments = batchResults[23];
      recentProjectReplies = batchResults[24];
      recentTimelineComments = batchResults[25];
      recentEventComments = batchResults[26];
      recentPostComments = batchResults[27];
      userInfo = firstOf(28);
    } else {
      // Fallback: parallel individual queries if an older DB is missing a column/table
      const safeFirst = (sql, binds) => db.prepare(sql).bind(...binds).first().catch(() => null);
      const safeAll = (sql, binds) => db.prepare(sql).bind(...binds).all().catch(() => ({ results: [] }));
      const [
        ft, dl, mp, pr, tu, ev, ps, pc,
        fr, dlc, mc, prr, tc, ec,
        rft, rdl, rmp, rpr, rtu, rev, rps,
        rfr, rdlc, rmc, rprr, rtc, rec, rpc,
        uBase
      ] = await Promise.all([
        safeFirst('SELECT COUNT(*) as count FROM forum_threads WHERE author_user_id = ? AND (is_deleted = 0 OR is_deleted IS NULL)', [userId]),
        safeFirst('SELECT COUNT(*) as count FROM dev_logs WHERE author_user_id = ? AND (is_deleted = 0 OR is_deleted IS NULL)', [userId]),
        safeFirst('SELECT COUNT(*) as count FROM music_posts WHERE author_user_id = ? AND (is_deleted = 0 OR is_deleted IS NULL)', [userId]),
        safeFirst('SELECT COUNT(*) as count FROM projects WHERE author_user_id = ? AND (is_deleted = 0 OR is_deleted IS NULL)', [userId]),
        safeFirst('SELECT COUNT(*) as count FROM timeline_updates WHERE author_user_id = ?', [userId]),
        safeFirst('SELECT COUNT(*) as count FROM events WHERE author_user_id = ? AND (is_deleted = 0 OR is_deleted IS NULL)', [userId]),
        safeFirst(`SELECT COUNT(*) as count FROM posts WHERE author_user_id = ? AND type IN (${postTypePlaceholders}) AND (is_deleted = 0 OR is_deleted IS NULL)`, [userId, ...POST_TYPE_KEYS]),
        safeFirst('SELECT COUNT(*) as count FROM post_comments WHERE author_user_id = ? AND is_deleted = 0', [userId]),
        safeFirst('SELECT COUNT(*) as count FROM forum_replies WHERE author_user_id = ? AND is_deleted = 0', [userId]),
        safeFirst('SELECT COUNT(*) as count FROM dev_log_comments WHERE author_user_id = ? AND is_deleted = 0', [userId]),
        safeFirst('SELECT COUNT(*) as count FROM music_comments WHERE author_user_id = ? AND is_deleted = 0', [userId]),
        safeFirst('SELECT COUNT(*) as count FROM project_replies WHERE author_user_id = ? AND is_deleted = 0', [userId]),
        safeFirst('SELECT COUNT(*) as count FROM timeline_comments WHERE author_user_id = ? AND is_deleted = 0', [userId]),
        safeFirst('SELECT COUNT(*) as count FROM event_comments WHERE author_user_id = ? AND is_deleted = 0', [userId]),
        safeAll("SELECT id, title, created_at, 'forum_thread' as post_type FROM forum_threads WHERE author_user_id = ? AND (is_deleted = 0 OR is_deleted IS NULL) ORDER BY created_at DESC LIMIT 10", [userId]),
        safeAll("SELECT id, title, created_at, 'dev_log' as post_type FROM dev_logs WHERE author_user_id = ? AND (is_deleted = 0 OR is_deleted IS NULL) ORDER BY created_at DESC LIMIT 10", [userId]),
        safeAll("SELECT id, title, created_at, 'music_post' as post_type FROM music_posts WHERE author_user_id = ? AND (is_deleted = 0 OR is_deleted IS NULL) ORDER BY created_at DESC LIMIT 10", [userId]),
        safeAll("SELECT id, title, created_at, 'project' as post_type FROM projects WHERE author_user_id = ? AND (is_deleted = 0 OR is_deleted IS NULL) ORDER BY created_at DESC LIMIT 10", [userId]),
        safeAll("SELECT id, title, created_at, 'timeline_update' as post_type FROM timeline_updates WHERE author_user_id = ? ORDER BY created_at DESC LIMIT 10", [userId]),
        safeAll("SELECT id, title, created_at, 'event' as post_type FROM events WHERE author_user_id = ? AND (is_deleted = 0 OR is_deleted IS NULL) ORDER BY created_at DESC LIMIT 10", [userId]),
        safeAll(`SELECT id, title, created_at, type as post_type FROM posts WHERE author_user_id = ? AND type IN (${postTypePlaceholders}) AND (is_deleted = 0 OR is_deleted IS NULL) ORDER BY created_at DESC LIMIT 10`, [userId, ...POST_TYPE_KEYS]),
        safeAll("SELECT forum_replies.id, forum_replies.created_at, forum_threads.id as thread_id, forum_threads.title as thread_title, 'forum_reply' as reply_type FROM forum_replies JOIN forum_threads ON forum_threads.id = forum_replies.thread_id WHERE forum_replies.author_user_id = ? AND forum_replies.is_deleted = 0 ORDER BY forum_replies.created_at DESC LIMIT 10", [userId]),
        safeAll("SELECT dev_log_comments.id, dev_log_comments.created_at, dev_logs.id as thread_id, dev_logs.title as thread_title, 'dev_log_comment' as reply_type FROM dev_log_comments JOIN dev_logs ON dev_logs.id = dev_log_comments.log_id WHERE dev_log_comments.author_user_id = ? AND dev_log_comments.is_deleted = 0 ORDER BY dev_log_comments.created_at DESC LIMIT 10", [userId]),
        safeAll("SELECT music_comments.id, music_comments.created_at, music_posts.id as thread_id, music_posts.title as thread_title, 'music_comment' as reply_type FROM music_comments JOIN music_posts ON music_posts.id = music_comments.post_id WHERE music_comments.author_user_id = ? AND music_comments.is_deleted = 0 ORDER BY music_comments.created_at DESC LIMIT 10", [userId]),
        safeAll("SELECT project_replies.id, project_replies.created_at, projects.id as thread_id, projects.title as thread_title, 'project_reply' as reply_type FROM project_replies JOIN projects ON projects.id = project_replies.project_id WHERE project_replies.author_user_id = ? AND project_replies.is_deleted = 0 ORDER BY project_replies.created_at DESC LIMIT 10", [userId]),
        safeAll("SELECT timeline_comments.id, timeline_comments.created_at, timeline_updates.id as thread_id, timeline_updates.title as thread_title, 'timeline_comment' as reply_type FROM timeline_comments JOIN timeline_updates ON timeline_updates.id = timeline_comments.update_id WHERE timeline_comments.author_user_id = ? AND timeline_comments.is_deleted = 0 ORDER BY timeline_comments.created_at DESC LIMIT 10", [userId]),
        safeAll("SELECT event_comments.id, event_comments.created_at, events.id as thread_id, events.title as thread_title, 'event_comment' as reply_type FROM event_comments JOIN events ON events.id = event_comments.event_id WHERE event_comments.author_user_id = ? AND event_comments.is_deleted = 0 ORDER BY event_comments.created_at DESC LIMIT 10", [userId]),
        safeAll("SELECT post_comments.id, post_comments.created_at, posts.id as thread_id, posts.title as thread_title, posts.type as post_type, 'post_comment' as reply_type FROM post_comments JOIN posts ON posts.id = post_comments.post_id WHERE post_comments.author_user_id = ? AND post_comments.is_deleted = 0 ORDER BY post_comments.created_at DESC LIMIT 10", [userId]),
        safeFirst('SELECT created_at, profile_links, profile_views FROM users WHERE id = ?', [userId]),
      ]);
      forumThreads = ft; devLogs = dl; musicPosts = mp; projects = pr; timelineUpdates = tu; events = ev;
      postsCount = ps?.count || 0; postCommentsCount = pc?.count || 0;
      forumReplies = fr; devLogComments = dlc; musicComments = mc; projectReplies = prr; timelineComments = tc; eventComments = ec;
      recentForumThreads = rft; recentDevLogs = rdl; recentMusicPosts = rmp; recentProjects = rpr; recentTimelineUpdates = rtu; recentEvents = rev; recentPostsFromShared = rps;
      recentForumReplies = rfr; recentDevLogComments = rdlc; recentMusicComments = rmc; recentProjectReplies = rprr; recentTimelineComments = rtc; recentEventComments = rec; recentPostComments = rpc;
      userInfo = uBase;
    }

    const threadCount =
      (Number(forumThreads?.count) || 0) +
      (Number(devLogs?.count) || 0) +
      (Number(musicPosts?.count) || 0) +
      (Number(projects?.count) || 0) +
      (Number(timelineUpdates?.count) || 0) +
      (Number(events?.count) || 0) +
      (Number(postsCount) || 0);

    const replyCount =
      (Number(forumReplies?.count) || 0) +
      (Number(devLogComments?.count) || 0) +
      (Number(musicComments?.count) || 0) +
      (Number(projectReplies?.count) || 0) +
      (Number(timelineComments?.count) || 0) +
      (Number(eventComments?.count) || 0) +
      (Number(postCommentsCount) || 0);

    const allPosts = [
      ...(recentForumThreads?.results || []).map((p) => ({ ...p, type: 'thread', postType: p.post_type })),
      ...(recentDevLogs?.results || []).map((p) => ({ ...p, type: 'thread', postType: p.post_type })),
      ...(recentMusicPosts?.results || []).map((p) => ({ ...p, type: 'thread', postType: p.post_type })),
      ...(recentProjects?.results || []).map((p) => ({ ...p, type: 'thread', postType: p.post_type })),
      ...(recentTimelineUpdates?.results || []).map((p) => ({ ...p, type: 'thread', postType: p.post_type })),
      ...(recentEvents?.results || []).map((p) => ({ ...p, type: 'thread', postType: p.post_type })),
      ...(recentPostsFromShared?.results || []).map((p) => ({ ...p, type: 'thread', postType: p.post_type })),
    ];
    const allReplies = [
      ...(recentForumReplies?.results || []).map((r) => ({ ...r, type: 'reply', replyType: r.reply_type })),
      ...(recentDevLogComments?.results || []).map((r) => ({ ...r, type: 'reply', replyType: r.reply_type })),
      ...(recentMusicComments?.results || []).map((r) => ({ ...r, type: 'reply', replyType: r.reply_type })),
      ...(recentProjectReplies?.results || []).map((r) => ({ ...r, type: 'reply', replyType: r.reply_type })),
      ...(recentTimelineComments?.results || []).map((r) => ({ ...r, type: 'reply', replyType: r.reply_type })),
      ...(recentEventComments?.results || []).map((r) => ({ ...r, type: 'reply', replyType: r.reply_type })),
      ...(recentPostComments?.results || []).map((r) => ({ ...r, type: 'reply', replyType: r.reply_type, post_type: r.post_type })),
    ];
    const allActivity = [...allPosts, ...allReplies].sort((a, b) => b.created_at - a.created_at).slice(0, 10);

    let profileLinks = [];
    if (userInfo?.profile_links) {
      try {
        const parsed = JSON.parse(userInfo.profile_links);
        if (Array.isArray(parsed)) profileLinks = parsed;
      } catch (e) {
        profileLinks = userInfo.profile_links.split(',').map((link) => link.trim()).filter(Boolean);
      }
    }

    const profileViews = Number(userInfo?.profile_views) || 0;

    return {
      threadCount: Number(threadCount) || 0,
      replyCount: Number(replyCount) || 0,
      joinDate: userInfo?.created_at ?? null,
      recentThreads: allPosts.slice(0, 10),
      recentReplies: allReplies.slice(0, 10),
      recentActivity: allActivity,
      profileLinks,
      profileViews,
      timeSpentMinutes: Number(userInfo?.time_spent_minutes) || 0,
      avatarEditMinutes: Number(userInfo?.avatar_edit_minutes) || 0,
      profileMoodText: userInfo?.profile_mood_text ?? '',
      profileMoodEmoji: userInfo?.profile_mood_emoji ?? '',
      profileSongUrl: userInfo?.profile_song_url ?? '',
      profileSongProvider: userInfo?.profile_song_provider ?? '',
      profileSongAutoplayEnabled: Boolean(userInfo?.profile_song_autoplay_enabled),
      profileHeadline: userInfo?.profile_headline ?? '',
      profileCoverMode: userInfo?.profile_cover_mode ?? 'cover',
      defaultProfileTab: userInfo?.default_profile_tab ?? null,
      profileShowRole: userInfo?.profile_show_role != null ? Boolean(userInfo.profile_show_role) : true,
      profileSongProviderGlow: userInfo?.profile_song_provider_glow != null ? Boolean(userInfo.profile_song_provider_glow) : true,
    };
  } catch (e) {
    return empty;
  }
}
