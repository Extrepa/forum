-- 0081_performance_indexes_and_visitor_telemetry.sql
--
-- 1. Add missing created_at DESC indexes on comment/reply tables (eliminates full-table scans on Home/Feed).
-- 2. Add missing (author_user_id, created_at DESC) indexes on content & comment tables (eliminates 28 full-table scans in getStatsForUser).
-- 3. Extend click_events and add visitor_sessions for unified Portal + Forum interaction and new-visitor tracking.

-- Comment/reply created_at indexes for Home & Feed latest-activity queries
CREATE INDEX IF NOT EXISTS idx_forum_replies_created_at ON forum_replies(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_event_comments_created_at ON event_comments(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_music_comments_created_at ON music_comments(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_project_replies_created_at ON project_replies(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_timeline_comments_created_at ON timeline_comments(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_dev_log_comments_created_at ON dev_log_comments(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_post_comments_created_at ON post_comments(created_at DESC);

-- Author indexes for user profile/account stats and recent activity queries
CREATE INDEX IF NOT EXISTS idx_forum_threads_author_created_at ON forum_threads(author_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_forum_replies_author_created_at ON forum_replies(author_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_dev_logs_author_created_at ON dev_logs(author_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_dev_log_comments_author_created_at ON dev_log_comments(author_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_music_posts_author_created_at ON music_posts(author_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_music_comments_author_created_at ON music_comments(author_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_projects_author_created_at ON projects(author_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_project_replies_author_created_at ON project_replies(author_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_timeline_updates_author_created_at ON timeline_updates(author_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_timeline_comments_author_created_at ON timeline_comments(author_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_events_author_created_at ON events(author_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_event_comments_author_created_at ON event_comments(author_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_post_comments_author_created_at ON post_comments(author_user_id, created_at DESC);

-- Extend click_events with cross-site visitor & source metadata
ALTER TABLE click_events ADD COLUMN visitor_id TEXT;
ALTER TABLE click_events ADD COLUMN source TEXT;
ALTER TABLE click_events ADD COLUMN event_type TEXT;

CREATE INDEX IF NOT EXISTS idx_click_events_visitor_created_at ON click_events(visitor_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_click_events_source_created_at ON click_events(source, created_at DESC);

-- Summary table for anonymous & signed-in visitors across Portal (errl.wtf) and Forum (forum.errl.wtf)
CREATE TABLE IF NOT EXISTS visitor_sessions (
  visitor_id TEXT PRIMARY KEY,
  first_seen_at INTEGER NOT NULL,
  last_seen_at INTEGER NOT NULL,
  first_source TEXT NOT NULL DEFAULT 'forum',
  last_source TEXT NOT NULL DEFAULT 'forum',
  first_path TEXT,
  last_path TEXT,
  event_count INTEGER NOT NULL DEFAULT 1,
  user_id TEXT,
  username TEXT,
  user_agent TEXT,
  notified_at INTEGER
);

CREATE INDEX IF NOT EXISTS idx_visitor_sessions_last_seen ON visitor_sessions(last_seen_at DESC);
CREATE INDEX IF NOT EXISTS idx_visitor_sessions_first_seen ON visitor_sessions(first_seen_at DESC);
