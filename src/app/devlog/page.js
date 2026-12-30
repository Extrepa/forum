import DevLogClient from './DevLogClient';
import { getDb } from '../../lib/db';
import { renderMarkdown } from '../../lib/markdown';
import { isAdminUser } from '../../lib/admin';
import { getSessionUser } from '../../lib/auth';
import NewPostModalButton from '../../components/NewPostModalButton';
import ShowHiddenToggleButton from '../../components/ShowHiddenToggleButton';
import FeedSortMenu from '../../components/FeedSortMenu';
import { getSectionHiddenCount } from '../../lib/hiddenCount';
import { attachEditActivity } from '../../lib/activityMeta';
import DevLogForm from '../../components/DevLogForm';
import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

export default async function DevLogPage({ searchParams }) {
  const resolvedSearchParams = (await searchParams) || {};
  const sortMode = ['recent', 'hot', 'top'].includes(resolvedSearchParams?.sort) ? resolvedSearchParams.sort : 'recent';
  const user = await getSessionUser();
  const isAdmin = isAdminUser(user);
  const showHidden = isAdmin && resolvedSearchParams?.showHidden === '1';

  const db = await getDb();
  const hiddenCount = isAdmin ? await getSectionHiddenCount(db, 'devlog') : 0;
  let results = [];
  let dbUnavailable = false;
  const hiddenFilter = showHidden ? '' : 'AND (dev_logs.is_hidden = 0 OR dev_logs.is_hidden IS NULL)';
  const orderClause =
    sortMode === 'top'
      ? 'ORDER BY is_pinned DESC, like_count DESC, comment_count DESC, dev_logs.created_at DESC'
      : sortMode === 'hot'
        ? 'ORDER BY is_pinned DESC, last_activity_at DESC, comment_count DESC'
        : 'ORDER BY is_pinned DESC, dev_logs.created_at DESC';
  try {
    const out = await db
      .prepare(
        `SELECT dev_logs.id, dev_logs.title, dev_logs.body, dev_logs.image_key,
                dev_logs.is_locked,
                dev_logs.created_at, dev_logs.updated_at,
                COALESCE(dev_logs.views, 0) AS views,
                users.username AS author_name,
                users.preferred_username_color_index AS author_color_preference,
                (SELECT COUNT(*) FROM dev_log_comments WHERE dev_log_comments.log_id = dev_logs.id AND dev_log_comments.is_deleted = 0) AS comment_count,
                (SELECT COUNT(*) FROM post_likes WHERE post_type = 'dev_log' AND post_id = dev_logs.id) AS like_count,
                COALESCE((SELECT MAX(created_at) FROM dev_log_comments WHERE log_id = dev_logs.id AND is_deleted = 0), dev_logs.created_at) AS last_activity_at,
                COALESCE(dev_logs.is_pinned, 0) AS is_pinned
         FROM dev_logs
         JOIN users ON users.id = dev_logs.author_user_id
         WHERE 1 = 1
           ${hiddenFilter}
           AND (dev_logs.is_deleted = 0 OR dev_logs.is_deleted IS NULL)
         ${orderClause}
         LIMIT 50`
      )
      .all();
    results = out?.results || [];
  } catch (e) {
    // Backward/rollout compatibility:
    // - If the table/column isn't migrated yet, fall back to a query without is_locked.
    try {
      const out = await db
        .prepare(
          `SELECT dev_logs.id, dev_logs.title, dev_logs.body, dev_logs.image_key,
                  dev_logs.created_at, dev_logs.updated_at,
                  COALESCE(dev_logs.views, 0) AS views,
                  users.username AS author_name,
                  users.preferred_username_color_index AS author_color_preference,
                  (SELECT COUNT(*) FROM dev_log_comments WHERE dev_log_comments.log_id = dev_logs.id AND dev_log_comments.is_deleted = 0) AS comment_count,
                  (SELECT COUNT(*) FROM post_likes WHERE post_type = 'dev_log' AND post_id = dev_logs.id) AS like_count,
                  COALESCE((SELECT MAX(created_at) FROM dev_log_comments WHERE log_id = dev_logs.id AND is_deleted = 0), dev_logs.created_at) AS last_activity_at,
                  COALESCE(dev_logs.is_pinned, 0) AS is_pinned
           FROM dev_logs
           JOIN users ON users.id = dev_logs.author_user_id
           WHERE 1 = 1
             ${hiddenFilter}
             AND (dev_logs.is_deleted = 0 OR dev_logs.is_deleted IS NULL)
           ORDER BY is_pinned DESC, dev_logs.created_at DESC
           LIMIT 50`
        )
        .all();
      results = out?.results || [];
    } catch (e2) {
      dbUnavailable = true;
      results = [];
    }
  }

  // Add unread status for logged-in users
  if (user && results.length > 0) {
    try {
      const logIds = results.map(l => l.id);
      if (logIds.length > 0) {
        const placeholders = logIds.map(() => '?').join(',');
        const readStates = await db
          .prepare(
            `SELECT content_id FROM content_reads 
             WHERE user_id = ? AND content_type = 'dev_log' AND content_id IN (${placeholders})`
          )
          .bind(user.id, ...logIds)
          .all();

        const readSet = new Set();
        (readStates?.results || []).forEach(r => {
          readSet.add(r.content_id);
        });

        results.forEach(log => {
          log.is_unread = !readSet.has(log.id);
        });
      } else {
        results.forEach(log => {
          log.is_unread = false;
        });
      }
    } catch (e) {
      // content_reads table might not exist yet, mark all as read
      results.forEach(log => {
        log.is_unread = false;
      });
    }
  } else {
    results.forEach(log => {
      log.is_unread = false;
    });
  }

  await attachEditActivity(db, 'dev_logs', results);
  const logs = results.map((row) => ({
    ...row,
    is_locked: row.is_locked || 0,
    bodyHtml: renderMarkdown(String(row.body || '').trim())
  }));

  const error = searchParams?.error;
  const notice =
    dbUnavailable
      ? 'Development is not enabled yet on this environment. Apply migrations 0010_devlog.sql, 0011_devlog_lock.sql, and 0015_devlog_threaded_replies.sql.'
      : error === 'unauthorized'
      ? 'Only admins can post in Development.'
      : error === 'locked'
      ? 'Comments are locked on this post.'
      : error === 'upload'
      ? 'Image upload is not allowed for this username.'
      : error === 'too_large'
      ? 'Image is too large (max 5MB).'
      : error === 'invalid_type'
      ? 'Only image files are allowed.'
      : error === 'missing'
      ? 'Title and body are required.'
      : null;

  return (
    <>
      <DevLogClient
        headerActions={
          isAdmin ? (
            <NewPostModalButton label="New Post" shortLabel="New" title="New Development Post" variant="wide">
              <DevLogForm />
            </NewPostModalButton>
          ) : null
        }
        listControls={
          <>
            {isAdmin ? (
              <ShowHiddenToggleButton showHidden={showHidden} searchParams={resolvedSearchParams} hiddenCount={hiddenCount} />
            ) : null}
            <FeedSortMenu sortMode={sortMode} basePath={showHidden ? '/devlog?showHidden=1' : '/devlog'} />
          </>
        }
        logs={logs}
        notice={notice}
      />
    </>
  );
}
