import { getDb } from '../../lib/db';
import { getSessionUser } from '../../lib/auth';
import { renderMarkdown } from '../../lib/markdown';
import { isAdminUser, isDripNomad } from '../../lib/admin';
import NewPostModalButton from '../../components/NewPostModalButton';
import ShowHiddenToggleButton from '../../components/ShowHiddenToggleButton';
import FeedSortMenu from '../../components/FeedSortMenu';
import { getSectionHiddenCount } from '../../lib/hiddenCount';
import { attachEditActivity } from '../../lib/activityMeta';
import GenericPostForm from '../../components/GenericPostForm';
import BugsRantClient from './BugsRantClient';
import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

export default async function BugsRantPage({ searchParams }) {
  const resolvedSearchParams = (await searchParams) || {};
  const sortMode = ['recent', 'hot', 'top'].includes(resolvedSearchParams?.sort) ? resolvedSearchParams.sort : 'recent';
  const user = await getSessionUser();
  if (!user) {
    redirect('/');
  }
  const isAdmin = isAdminUser(user);
  const showHidden = isAdmin && resolvedSearchParams?.showHidden === '1';
  const canCreate = !!user && !!(user.password_hash || user.google_sub);
  const canSetNomadVisibility = isDripNomad(user);
  const db = await getDb();
  const hiddenCount = isAdmin ? await getSectionHiddenCount(db, 'bugs-rant') : 0;
  const isSignedIn = true; // Always true after redirect check

  let results = [];
  let dbUnavailable = false;
  const hiddenFilter = showHidden ? '' : 'AND (posts.is_hidden = 0 OR posts.is_hidden IS NULL)';
  const orderClause =
    sortMode === 'top'
      ? 'ORDER BY like_count DESC, comment_count DESC, posts.created_at DESC'
      : sortMode === 'hot'
        ? 'ORDER BY last_activity_at DESC, comment_count DESC'
        : 'ORDER BY posts.created_at DESC';
  try {
    const out = await db
      .prepare(
        `SELECT posts.id, posts.type, posts.title, posts.body, posts.image_key, posts.is_private, posts.created_at,
                COALESCE(posts.views, 0) AS views,
                users.username AS author_name,
                users.preferred_username_color_index AS author_color_preference,
                (SELECT COUNT(*) FROM post_comments WHERE post_comments.post_id = posts.id AND post_comments.is_deleted = 0) AS comment_count,
                (SELECT COUNT(*) FROM post_likes WHERE post_type = 'post' AND post_id = posts.id) AS like_count,
                COALESCE((SELECT MAX(created_at) FROM post_comments WHERE post_id = posts.id AND is_deleted = 0), posts.created_at) AS last_activity_at
         FROM posts
         JOIN users ON users.id = posts.author_user_id
         WHERE posts.type IN ('bugs', 'rant')
           ${hiddenFilter}
           AND (posts.is_deleted = 0 OR posts.is_deleted IS NULL)
           AND (${canSetNomadVisibility ? '1=1' : "(posts.visibility_scope IS NULL OR posts.visibility_scope = 'members')"})
           AND (${isSignedIn ? '1=1' : 'posts.is_private = 0'})
         ${orderClause}
         LIMIT 50`
      )
      .all();
    results = out?.results || [];
  } catch (e) {
    dbUnavailable = true;
    results = [];
  }

  await attachEditActivity(db, 'posts', results);
  const posts = results.map((row) => ({
    ...row,
    bodyHtml: row.body ? renderMarkdown(row.body) : null
  }));

  const error = searchParams?.error;
  const notice =
    dbUnavailable
      ? 'Bugs & Rants is not available yet on this environment. Apply migration 0017_shared_posts.sql.'
      : error === 'claim'
      ? 'Sign in before posting.'
      : error === 'password'
      ? 'Set your password to continue posting.'
      : error === 'upload'
      ? 'Image upload is not allowed for this username.'
      : error === 'too_large'
      ? 'Image is too large (max 5MB).'
      : error === 'invalid_type'
      ? 'Only image files are allowed.'
      : error === 'missing'
      ? 'Text is required.'
      : error === 'notready'
      ? 'Bugs & Rants is not enabled yet (database updates still applying).'
      : null;

  return (
    <>
      <BugsRantClient
        headerActions={
          user ? (
            <NewPostModalButton label="New Post" shortLabel="New" title="New Post" disabled={!canCreate} variant="wide">
              <GenericPostForm
                action="/api/posts"
                showNomadVisibilityToggle={canSetNomadVisibility}
                allowedTypes={['bugs', 'rant']}
                titleLabel="Title (optional)"
                titlePlaceholder="Short summary"
                bodyLabel="Details"
                bodyPlaceholder="What happened? What did you expect? Steps to reproduce? Screenshots/links?"
                buttonLabel="Post"
                showImage={true}
                requireImage={false}
                titleRequired={false}
                bodyRequired={true}
                showPrivateToggle={false}
              />
            </NewPostModalButton>
          ) : null
        }
        listControls={
          <>
            {isAdmin ? <ShowHiddenToggleButton showHidden={showHidden} searchParams={resolvedSearchParams} hiddenCount={hiddenCount} /> : null}
            <FeedSortMenu sortMode={sortMode} basePath={showHidden ? '/bugs-rant?showHidden=1' : '/bugs-rant'} />
          </>
        }
        posts={posts}
        notice={notice}
      />
    </>
  );
}
