import Image from 'next/image';
import { redirect } from 'next/navigation';
import { getDb } from '../../../lib/db';
import { renderMarkdown } from '../../../lib/markdown';
import { getSessionUser } from '../../../lib/auth';
import { isAdminUser, isDripNomad } from '../../../lib/admin';
import PageTopRow from '../../../components/PageTopRow';
import PostActionMenu from '../../../components/PostActionMenu';
import DeletePostButton from '../../../components/DeletePostButton';
import HidePostButton from '../../../components/HidePostButton';
import PinPostButton from '../../../components/PinPostButton';
import PostForm from '../../../components/PostForm';
import { assignUniqueColorsForPage } from '../../../lib/usernameColor';
import { formatEventTime, formatRelativeEventDate, getEventDayCompletionTimestamp } from '../../../lib/dates';
import FormattedDate from '../../../components/FormattedDate';
import LikeButton from '../../../components/LikeButton';
import EventCommentsSection from '../../../components/EventCommentsSection';
import EventEngagementSection from '../../../components/EventEngagementSection';
import PostHeader from '../../../components/PostHeader';
import ViewTracker from '../../../components/ViewTracker';

export const dynamic = 'force-dynamic';

function destUrlFor(type, id) {
  switch (type) {
    case 'forum_thread':
      return `/lobby/${id}`;
    case 'project':
      return `/projects/${id}`;
    case 'music_post':
      return `/music/${id}`;
    case 'timeline_update':
      return `/announcements/${id}`;
    case 'event':
      return `/events/${id}`;
    case 'dev_log':
      return `/devlog/${id}`;
    default:
      return null;
  }
}

export default async function EventDetailPage({ params, searchParams }) {
  // Next.js 15: params and searchParams are Promises, must await
  const { id } = await params;
  const resolvedSearchParams = (await searchParams) || {};

  const user = await getSessionUser();
  if (!user) {
    redirect('/');
  }
  const canViewNomads = isDripNomad(user);
  const db = await getDb();
  let event = null;
  try {
    event = await db
      .prepare(
          `SELECT events.id, events.author_user_id, events.title, events.details, events.starts_at, events.ends_at,
                events.created_at, events.image_key,
                events.moved_to_type, events.moved_to_id,
                COALESCE(events.visibility_scope, 'members') AS visibility_scope,
                COALESCE(events.section_scope, 'default') AS section_scope,
                COALESCE(events.views, 0) AS views,
                users.username AS author_name,
                users.preferred_username_color_index AS author_color_preference,
                users.avatar_key AS author_avatar_key,
                (SELECT COUNT(*) FROM post_likes WHERE post_type = 'event' AND post_id = events.id) AS like_count,
                COALESCE(events.is_locked, 0) AS is_locked,
                COALESCE(events.attendance_reopened, 0) AS attendance_reopened,
                COALESCE(events.is_hidden, 0) AS is_hidden,
                COALESCE(events.is_pinned, 0) AS is_pinned,
                COALESCE(events.is_deleted, 0) AS is_deleted
         FROM events
         JOIN users ON users.id = events.author_user_id
         WHERE events.id = ? AND (events.is_deleted = 0 OR events.is_deleted IS NULL)`
      )
      .bind(id)
      .first();
  } catch (e) {
    // Fallback if post_likes table or moved columns don't exist
    try {
      event = await db
        .prepare(
            `SELECT events.id, events.author_user_id, events.title, events.details, events.starts_at, events.ends_at,
                  events.created_at, events.image_key,
                  COALESCE(events.visibility_scope, 'members') AS visibility_scope,
                  COALESCE(events.section_scope, 'default') AS section_scope,
                  users.username AS author_name,
                  users.preferred_username_color_index AS author_color_preference,
                  users.avatar_key AS author_avatar_key,
                  (SELECT COUNT(*) FROM post_likes WHERE post_type = 'event' AND post_id = events.id) AS like_count,
                  COALESCE(events.is_locked, 0) AS is_locked,
                  COALESCE(events.attendance_reopened, 0) AS attendance_reopened,
                  COALESCE(events.is_hidden, 0) AS is_hidden,
                  COALESCE(events.is_pinned, 0) AS is_pinned,
                  COALESCE(events.is_deleted, 0) AS is_deleted
           FROM events
           JOIN users ON users.id = events.author_user_id
           WHERE events.id = ? AND (events.is_deleted = 0 OR events.is_deleted IS NULL)`
        )
        .bind(id)
        .first();
      if (event) {
        event.author_avatar_key = event.author_avatar_key || null;
        event.moved_to_id = null;
        event.moved_to_type = null;
        event.is_locked = event.is_locked ?? 0;
        event.attendance_reopened = event.attendance_reopened ?? 0;
        event.is_hidden = event.is_hidden ?? 0;
        event.is_pinned = event.is_pinned ?? 0;
        event.is_deleted = event.is_deleted ?? 0;
      }
    } catch (e2) {
      // Final fallback: remove is_deleted filter in case column doesn't exist
      try {
        event = await db
          .prepare(
              `SELECT events.id, events.author_user_id, events.title, events.details, events.starts_at,
                    events.created_at, events.image_key,
                    'members' AS visibility_scope,
                    'default' AS section_scope,
                    users.username AS author_name,
                    users.preferred_username_color_index AS author_color_preference,
                    users.avatar_key AS author_avatar_key,
                    (SELECT COUNT(*) FROM post_likes WHERE post_type = 'event' AND post_id = events.id) AS like_count,
                    0 AS is_locked,
                    0 AS attendance_reopened,
                    0 AS is_hidden,
                    COALESCE(events.is_pinned, 0) AS is_pinned,
                    0 AS is_deleted
             FROM events
             JOIN users ON users.id = events.author_user_id
             WHERE events.id = ?`
          )
          .bind(id)
          .first();
        if (event) {
          event.author_avatar_key = event.author_avatar_key || null;
          event.moved_to_id = null;
          event.moved_to_type = null;
          event.is_locked = 0;
          event.attendance_reopened = 0;
        }
      } catch (e3) {
        event = null;
      }
    }
  }

  if (!event) {
    return (
      <section className="card">
        <h2 className="section-title">Not found</h2>
        <p className="muted">This event does not exist.</p>
      </section>
    );
  }
  if (!canViewNomads && String(event.visibility_scope || 'members') === 'nomads') {
    return (
      <section className="card">
        <h2 className="section-title">Not found</h2>
        <p className="muted">This event does not exist.</p>
      </section>
    );
  }

  if (event.moved_to_id) {
    const to = destUrlFor(event.moved_to_type, event.moved_to_id);
    if (to) {
      redirect(to);
    }
  }

  let comments = [];
  try {
    const result = await db
      .prepare(
        `SELECT event_comments.id, event_comments.body, event_comments.created_at, event_comments.reply_to_id,
                event_comments.author_user_id,
                users.username AS author_name,
                users.preferred_username_color_index AS author_color_preference,
                (SELECT COUNT(*) FROM post_likes WHERE post_type = 'event_comment' AND post_id = event_comments.id) AS like_count,
                (SELECT 1 FROM post_likes WHERE post_type = 'event_comment' AND post_id = event_comments.id AND user_id = ? LIMIT 1) AS liked
         FROM event_comments
         JOIN users ON users.id = event_comments.author_user_id
         WHERE event_comments.event_id = ? AND event_comments.is_deleted = 0
         ORDER BY event_comments.created_at ASC`
      )
      .bind(user?.id || '', id)
      .all();
    comments = result?.results || [];
  } catch (e) {
    // Fallback if is_deleted column doesn't exist
    try {
      const result = await db
        .prepare(
          `SELECT event_comments.id, event_comments.body, event_comments.created_at,
                  event_comments.author_user_id,
                  users.username AS author_name,
                  users.preferred_username_color_index AS author_color_preference,
                  (SELECT COUNT(*) FROM post_likes WHERE post_type = 'event_comment' AND post_id = event_comments.id) AS like_count,
                  (SELECT 1 FROM post_likes WHERE post_type = 'event_comment' AND post_id = event_comments.id AND user_id = ? LIMIT 1) AS liked
           FROM event_comments
           JOIN users ON users.id = event_comments.author_user_id
           WHERE event_comments.event_id = ?
           ORDER BY event_comments.created_at ASC`
        )
        .bind(user?.id || '', id)
        .all();
      comments = result?.results || [];
    } catch (e2) {
      comments = [];
    }
  }

  const isAdmin = isAdminUser(user);
  const canInvite = !!user && !!user.password_hash && (user.id === event.author_user_id || isAdmin);
  let invitableUsers = [];
  if (canInvite) {
    try {
      const out = await db
        .prepare(
          `SELECT users.id, users.username, users.role,
                  CASE WHEN event_invites.id IS NULL THEN 0 ELSE 1 END AS already_invited
           FROM users
           LEFT JOIN event_invites
             ON event_invites.invited_user_id = users.id
            AND event_invites.event_id = ?
           WHERE users.id != ?
             AND (users.is_deleted = 0 OR users.is_deleted IS NULL)
           ORDER BY users.username ASC`
        )
        .bind(id, user.id)
        .all();
      invitableUsers = out?.results || [];
    } catch (e) {
      try {
        const out = await db
          .prepare(
            `SELECT users.id, users.username, users.role, 0 AS already_invited
             FROM users
             WHERE users.id != ?
             ORDER BY users.username ASC`
          )
          .bind(user.id)
          .all();
        invitableUsers = out?.results || [];
      } catch (e2) {
        invitableUsers = [];
      }
    }
  }

  // Check if current user has liked this event
  let userLiked = false;
  try {
    const likeCheck = await db
      .prepare('SELECT id FROM post_likes WHERE post_type = ? AND post_id = ? AND user_id = ?')
      .bind('event', event.id, user.id)
      .first();
    userLiked = !!likeCheck;
  } catch (e) {
    // Table might not exist yet
  }

  // Get RSVP status and attendees
  let userAttending = false;
  let attendees = [];
  if (user) {
    try {
      const rsvp = await db
        .prepare('SELECT id FROM event_attendees WHERE event_id = ? AND user_id = ?')
        .bind(id, user.id)
        .first();
      userAttending = !!rsvp;
    } catch (e) {
      // Table might not exist yet
    }

    try {
      const out = await db
        .prepare(
          `SELECT event_attendees.id, event_attendees.created_at,
                  users.username, users.id AS user_id,
                users.preferred_username_color_index AS preferred_username_color_index
           FROM event_attendees
           JOIN users ON users.id = event_attendees.user_id
           WHERE event_attendees.event_id = ?
           ORDER BY event_attendees.created_at ASC`
        )
        .bind(id)
        .all();
      attendees = out?.results || [];
    } catch (e) {
      // Table might not exist yet
    }
  }

  // Pre-render markdown for comments (try-catch to avoid crashes on malformed content)
  const commentsWithHtml = comments.map(c => {
    let bodyHtml = '';
    try {
      bodyHtml = renderMarkdown(String(c.body || ''));
    } catch (e) {
      bodyHtml = String(c.body || '').replace(/\n/g, '<br>');
    }
    return {
      ...c,
      id: String(c.id || ''),
      body: String(c.body || ''),
      body_html: bodyHtml,
      author_name: String(c.author_name || 'Unknown'),
      author_user_id: c.author_user_id != null ? String(c.author_user_id) : null,
      author_color_preference: c.author_color_preference != null && c.author_color_preference !== undefined ? Number(c.author_color_preference) : null,
      created_at: c.created_at != null ? Number(c.created_at) : 0,
    };
  });

  // Assign unique colors to all usernames on this page
  const allUsernames = [
    event.author_name,
    ...comments.map(c => c.author_name)
  ].filter(Boolean);
  // Build map of username -> preferred color index
  const preferredColors = new Map();
  if (event.author_name && event.author_color_preference !== null && event.author_color_preference !== undefined) {
    preferredColors.set(event.author_name, Number(event.author_color_preference));
  }
  comments.forEach(c => {
    if (c.author_name && c.author_color_preference !== null && c.author_color_preference !== undefined) {
      preferredColors.set(c.author_name, Number(c.author_color_preference));
    }
  });
  
  const usernameColorMap = assignUniqueColorsForPage(allUsernames, preferredColors);

  const error = resolvedSearchParams?.error;
  const commentNotice =
    error === 'claim'
      ? 'Log in to post.'
      : error === 'locked'
      ? 'Comments are locked on this event.'
      : error === 'missing'
      ? 'Comment text is required.'
      : null;

  const canEdit = !!user && !!user.password_hash && (user.id === event.author_user_id || isAdminUser(user));
  const canDelete = canEdit;
  
  const editNotice =
    error === 'claim'
      ? 'Log in to post.'
      : error === 'unauthorized'
      ? 'Only the event author can edit this.'
      : error === 'upload'
      ? 'Image upload is not allowed for this username.'
      : error === 'too_large'
      ? 'Image is too large (max 5MB).'
      : error === 'invalid_type'
      ? 'Only image files are allowed.'
      : error === 'missing'
      ? 'Title and date are required.'
      : error === 'invalid_end'
      ? 'End date must be valid and cannot be before the event start.'
      : error === 'notfound'
      ? 'This event does not exist.'
      : null;

  const canToggleLock = isAdmin;
  const isLocked = event.is_locked ? Boolean(event.is_locked) : false;
  const attendanceReopened = event.attendance_reopened ? Boolean(event.attendance_reopened) : false;
  const isHidden = event.is_hidden ? Boolean(event.is_hidden) : false;
  const isPinned = event.is_pinned ? Boolean(event.is_pinned) : false;
  const isDeleted = event.is_deleted ? Boolean(event.is_deleted) : false;
  const eventEndAt = Number(event.ends_at || event.starts_at || 0);
  const completionAt = getEventDayCompletionTimestamp(eventEndAt);
  const eventHasPassed = completionAt > 0 && Date.now() > completionAt;
  const canRSVP = !eventHasPassed || attendanceReopened;

  if (isDeleted) {
    return (
      <section className="card">
        <h2 className="section-title">Not found</h2>
        <p className="muted">This event does not exist.</p>
      </section>
    );
  }

  if (isHidden && !canEdit) {
    return (
      <section className="card">
        <h2 className="section-title">Not found</h2>
        <p className="muted">This event does not exist.</p>
      </section>
    );
  }

  return (
    <div className="stack">
      <PageTopRow
        items={[
          { href: '/', label: 'Home' },
          { href: '/events', label: 'Events' },
          { href: `/events/${event.id}`, label: event.title },
        ]}
        right={
          (isAdmin || canEdit) ? (
            <PostActionMenu
              buttonLabel="Edit Post"
              editModal={
                <PostForm
                  action={`/api/events/${id}`}
                  showNomadVisibilityToggle={canViewNomads}
                  titleLabel="Event title"
                  bodyLabel="Details (optional)"
                  buttonLabel="Update Event"
                  showDate
                  showOptionalEndDate
                  bodyRequired={false}
                  showImage={true}
                  initialData={{
                    title: event.title,
                    details: event.details,
                    starts_at: event.starts_at,
                    ends_at: event.ends_at,
                    visibility_scope: event.visibility_scope
                  }}
                />
              }
              rightChildren={canDelete ? (
                <DeletePostButton 
                  postId={id} 
                  postType="event"
                />
              ) : null}
            >
              {isAdmin ? <HidePostButton postId={id} postType="event" initialHidden={isHidden} /> : null}
              {isAdmin ? <PinPostButton postId={id} postType="event" initialPinned={isPinned} /> : null}
              {canToggleLock ? (
                <form action={`/api/events/${id}/lock`} method="post" style={{ margin: 0 }}>
                  <input type="hidden" name="locked" value={isLocked ? '0' : '1'} />
                  <button
                    type="submit"
                    className="button"
                    style={{
                      fontSize: '12px',
                      padding: '6px 10px',
                      minWidth: '90px',
                      minHeight: '44px',
                      display: 'inline-flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      lineHeight: 1.2,
                      whiteSpace: 'normal',
                      wordBreak: 'break-word',
                      boxSizing: 'border-box',
                    }}
                  >
                    <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', lineHeight: 1.2 }}>
                      <span>{isLocked ? 'Unlock' : 'Lock'}</span>
                      <span style={{ whiteSpace: 'nowrap' }}>comments</span>
                    </span>
                  </button>
                </form>
              ) : null}
              {isAdmin && eventHasPassed ? (
                <form action={`/api/events/${id}/attendance`} method="post" style={{ margin: 0 }}>
                  <input type="hidden" name="reopened" value={attendanceReopened ? '0' : '1'} />
                  <button
                    type="submit"
                    className="button"
                    style={{
                      fontSize: '12px',
                      padding: '6px 10px',
                      minWidth: '90px',
                      minHeight: '44px',
                      display: 'inline-flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      lineHeight: 1.2,
                      whiteSpace: 'normal',
                      wordBreak: 'break-word',
                      boxSizing: 'border-box',
                    }}
                  >
                    <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', lineHeight: 1.2 }}>
                      <span>{attendanceReopened ? 'Close' : 'Reopen'}</span>
                      <span style={{ whiteSpace: 'nowrap' }}>attendance</span>
                    </span>
                  </button>
                </form>
              ) : null}
            </PostActionMenu>
          ) : null
        }
      />

      <ViewTracker contentType="events" contentId={id} />
      
      <section className="card">
        <PostHeader
          title={event.title}
          author={event.author_name}
          authorColorIndex={usernameColorMap.get(event.author_name)}
          authorPreferredColorIndex={event.author_color_preference !== null && event.author_color_preference !== undefined ? Number(event.author_color_preference) : null}
          authorAvatarKey={event.author_avatar_key}
          createdAt={event.created_at}
          likeButton={user ? (
            <LikeButton 
              postType="event" 
              postId={id} 
              initialLiked={userLiked}
              initialCount={Number(event.like_count || 0)}
            />
          ) : null}
        />
        {isHidden ? (
          <span className="muted" style={{ fontSize: '12px', marginTop: '8px', display: 'block' }}>
            Hidden
          </span>
        ) : null}
        {event.is_locked ? (
          <span className="muted" style={{ fontSize: '12px', marginTop: '8px', display: 'block' }}>
            Comments locked
          </span>
        ) : null}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginTop: '12px', marginBottom: '12px', fontSize: '20px', fontWeight: 600 }}>
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            style={{ color: 'var(--errl-accent-3)', flexShrink: 0 }}
          >
            <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
            <line x1="16" y1="2" x2="16" y2="6" />
            <line x1="8" y1="2" x2="8" y2="6" />
            <line x1="3" y1="10" x2="21" y2="10" />
          </svg>
          <span>
            {eventHasPassed ? (
              <>
                Event happened{attendanceReopened ? ' · Attendance reopened by admin' : ''}
                {' · '}
                <FormattedDate timestamp={event.starts_at} mode="event" />
                {event.ends_at ? (
                  <span style={{ fontSize: '15px', fontWeight: 'normal', marginLeft: '8px' }}>
                    - {formatEventTime(event.ends_at)}
                  </span>
                ) : null}
              </>
            ) : (
              <>
                <FormattedDate timestamp={event.starts_at} mode="event" />
                {event.ends_at ? (
                  <span style={{ fontSize: '15px', fontWeight: 'normal', marginLeft: '8px' }}>
                    - {formatEventTime(event.ends_at)}
                  </span>
                ) : null}
                <span className="muted" style={{ fontSize: '14px', fontWeight: 'normal', marginLeft: '8px' }}>
                  ({formatRelativeEventDate(event.starts_at)})
                </span>
              </>
            )}
          </span>
        </div>
        {event.image_key ? (
          <Image
            src={`/api/media/${event.image_key}`}
            alt=""
            className="post-image"
            width={1200}
            height={800}
            loading="lazy"
            unoptimized
          />
        ) : null}
        {event.details ? (
          <div className="post-body" dangerouslySetInnerHTML={{ __html: renderMarkdown(event.details) }} />
        ) : (
          <p className="muted">No details yet.</p>
        )}
        {event.views !== undefined && event.views !== null && (
          <div style={{ 
            display: 'flex', 
            justifyContent: 'flex-end', 
            alignItems: 'center', 
            fontSize: '12px',
            marginTop: '12px'
          }}>
            <span className="muted">
              {event.views} {event.views === 1 ? 'view' : 'views'}
            </span>
          </div>
        )}
      </section>

      <EventEngagementSection
        eventId={id}
        user={user}
        initialAttending={userAttending}
        initialAttendees={attendees}
        canRSVP={canRSVP}
        eventHasPassed={eventHasPassed}
        canInvite={canInvite}
        invitableUsers={invitableUsers}
      />

      <EventCommentsSection
        eventId={id}
        comments={commentsWithHtml}
        user={user}
        isAdmin={isAdmin}
        commentNotice={commentNotice}
        usernameColorMap={usernameColorMap}
        isLocked={event.is_locked}
      />
    </div>
  );
}
