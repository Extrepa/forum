import ProjectsClient from './ProjectsClient';
import { getDb } from '../../lib/db';
import { renderMarkdown } from '../../lib/markdown';
import { getSessionUser } from '../../lib/auth';
import { isAdminUser } from '../../lib/admin';
import NewPostModalButton from '../../components/NewPostModalButton';
import ShowHiddenToggleButton from '../../components/ShowHiddenToggleButton';
import FeedSortMenu from '../../components/FeedSortMenu';
import { getSectionHiddenCount } from '../../lib/hiddenCount';
import ProjectForm from '../../components/ProjectForm';
import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

export default async function ProjectsPage({ searchParams }) {
  const resolvedSearchParams = (await searchParams) || {};
  const sortMode = ['recent', 'hot', 'top'].includes(resolvedSearchParams?.sort) ? resolvedSearchParams.sort : 'recent';
  const user = await getSessionUser();
  const isAdmin = isAdminUser(user);
  const showHidden = isAdmin && resolvedSearchParams?.showHidden === '1';
  const db = await getDb();
  const hiddenCount = isAdmin ? await getSectionHiddenCount(db, 'projects') : 0;
  let results = [];
  const hiddenFilter = showHidden ? '' : 'AND (projects.is_hidden = 0 OR projects.is_hidden IS NULL)';
  const orderClause =
    sortMode === 'top'
      ? 'ORDER BY is_pinned DESC, like_count DESC, reply_count DESC, projects.created_at DESC'
      : sortMode === 'hot'
        ? 'ORDER BY is_pinned DESC, last_activity_at DESC, reply_count DESC'
        : 'ORDER BY is_pinned DESC, projects.created_at DESC';
  try {
    const out = await db
      .prepare(
        `SELECT projects.id, projects.title, projects.description, projects.status,
                projects.github_url, projects.demo_url, projects.image_key,
                projects.created_at, projects.updated_at,
                projects.edited_at, projects.updated_by_user_id,
                COALESCE(projects.views, 0) AS views,
                users.username AS author_name,
                users.preferred_username_color_index AS author_color_preference,
                editor.username AS edited_by_username,
                editor.role AS edited_by_role,
                (SELECT COUNT(*) FROM project_replies WHERE project_replies.project_id = projects.id AND project_replies.is_deleted = 0) AS reply_count,
                (SELECT COUNT(*) FROM project_replies WHERE project_replies.project_id = projects.id AND project_replies.is_deleted = 1) AS deleted_reply_count,
                (SELECT COUNT(*) FROM post_likes WHERE post_type = 'project' AND post_id = projects.id) AS like_count,
                (SELECT MAX(created_at) FROM project_replies WHERE project_id = projects.id AND is_deleted = 0) AS last_reply_at,
                (SELECT ru.username FROM project_replies pr JOIN users ru ON ru.id = pr.author_user_id WHERE pr.project_id = projects.id AND pr.is_deleted = 0 ORDER BY pr.created_at DESC LIMIT 1) AS last_reply_author,
                MAX(
                  COALESCE((SELECT MAX(created_at) FROM project_replies WHERE project_id = projects.id AND is_deleted = 0), 0),
                  COALESCE(projects.edited_at, 0),
                  projects.created_at
                ) AS last_activity_at,
                COALESCE(projects.is_pinned, 0) AS is_pinned
         FROM projects
         JOIN users ON users.id = projects.author_user_id
         LEFT JOIN users editor ON editor.id = projects.updated_by_user_id
         WHERE projects.moved_to_id IS NULL
           ${hiddenFilter}
           AND (projects.is_deleted = 0 OR projects.is_deleted IS NULL)
         ${orderClause}
         LIMIT 50`
      )
      .all();
    results = out?.results || [];
  } catch (e) {
    const out = await db
      .prepare(
        `SELECT projects.id, projects.title, projects.description, projects.status,
                projects.github_url, projects.demo_url, projects.image_key,
                projects.created_at, projects.updated_at,
                COALESCE(projects.views, 0) AS views,
                users.username AS author_name,
                users.preferred_username_color_index AS author_color_preference,
                (SELECT COUNT(*) FROM project_comments WHERE project_comments.project_id = projects.id AND project_comments.is_deleted = 0) AS reply_count,
                (SELECT COUNT(*) FROM post_likes WHERE post_type = 'project' AND post_id = projects.id) AS like_count,
                COALESCE((SELECT MAX(created_at) FROM project_comments WHERE project_id = projects.id AND is_deleted = 0), projects.created_at) AS last_activity_at,
                COALESCE(projects.is_pinned, 0) AS is_pinned
         FROM projects
         JOIN users ON users.id = projects.author_user_id
         ORDER BY is_pinned DESC, projects.created_at DESC
         LIMIT 50`
      )
      .all();
    results = out?.results || [];
  }

  const canCreate = !!user && !!(user.password_hash || user.google_sub);

  // Add unread status for logged-in users
  if (user && results.length > 0) {
    try {
      const projectIds = results.map(p => p.id);
      if (projectIds.length > 0) {
        const placeholders = projectIds.map(() => '?').join(',');
        const readStates = await db
          .prepare(
            `SELECT content_id FROM content_reads 
             WHERE user_id = ? AND content_type = 'project' AND content_id IN (${placeholders})`
          )
          .bind(user.id, ...projectIds)
          .all();

        const readSet = new Set();
        (readStates?.results || []).forEach(r => {
          readSet.add(r.content_id);
        });

        results.forEach(project => {
          project.is_unread = !readSet.has(project.id);
        });
      } else {
        results.forEach(project => {
          project.is_unread = false;
        });
      }
    } catch (e) {
      // content_reads table might not exist yet, mark all as read
      results.forEach(project => {
        project.is_unread = false;
      });
    }
  } else {
    results.forEach(project => {
      project.is_unread = false;
    });
  }

  // Pre-render markdown for server component
  const projects = results.map(row => {
    const descriptionPreview = row.description.length > 200
      ? row.description.substring(0, 200) + '...'
      : row.description;
    const replyAt = Number(row.last_reply_at || 0);
    const editAt = Number(row.edited_at || 0);
    let lastActivityLabel = null;
    let lastActivityBy = null;
    if (replyAt >= editAt && replyAt > 0) {
      lastActivityLabel = 'Reply';
      lastActivityBy = row.last_reply_author || null;
    } else if (editAt > Number(row.created_at || 0)) {
      const isEditByAdmin = row.edited_by_role === 'admin' && row.edited_by_username && row.edited_by_username !== row.author_name;
      lastActivityLabel = isEditByAdmin ? 'Edited by admin' : 'Edited';
      lastActivityBy = row.edited_by_username || row.author_name;
    }
    const deletedCount = isAdmin ? Number(row.deleted_reply_count || 0) : 0;
    return {
      ...row,
      last_activity_label: lastActivityLabel,
      last_activity_by: lastActivityBy,
      admin_deleted_note: deletedCount > 0 ? `${deletedCount} ${deletedCount === 1 ? 'reply' : 'replies'} removed` : null,
      descriptionHtml: renderMarkdown(descriptionPreview)
    };
  });

  const error = searchParams?.error;
  const notice =
    error === 'claim'
      ? 'Sign in before posting.'
      : error === 'password'
      ? 'Set your password to continue posting.'
      : error === 'unauthorized'
      ? 'Only the project author can edit that.'
      : error === 'upload'
      ? 'Image upload is not allowed for this username.'
      : error === 'too_large'
      ? 'Image is too large (max 5MB).'
      : error === 'invalid_type'
      ? 'Only image files are allowed.'
      : error === 'missing'
      ? 'Title, description, and status are required.'
      : null;

  return (
    <>
      <ProjectsClient
        headerActions={
          user ? (
            <NewPostModalButton label="New Project" shortLabel="New" title="New Project" disabled={!canCreate} variant="wide">
              <ProjectForm />
            </NewPostModalButton>
          ) : null
        }
        listControls={
          <>
            {isAdmin ? <ShowHiddenToggleButton showHidden={showHidden} searchParams={resolvedSearchParams} hiddenCount={hiddenCount} /> : null}
            <FeedSortMenu sortMode={sortMode} basePath={showHidden ? '/projects?showHidden=1' : '/projects'} />
          </>
        }
        projects={projects}
        canCreate={canCreate}
        notice={notice}
      />
    </>
  );
}
