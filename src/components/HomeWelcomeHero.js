'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import AvatarImage from './AvatarImage';
import ErrlFaceSvg from './ErrlFaceSvg';
import Username from './Username';
import GlobalNewPostButton from './GlobalNewPostButton';

const RECENT_POST_OPEN_KEY = 'errl_home_recent_post_open';

function formatActiveTime(minutes) {
  const mins = Math.max(0, Math.round(Number(minutes) || 0));
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem > 0 ? `${hrs}h ${rem}m` : `${hrs}h`;
}

function getRoleLabel(role) {
  if (role === 'admin') return 'Admin';
  if (role === 'drip_nomad') return 'Drip Nomad';
  return 'Member';
}

export default function HomeWelcomeHero({
  user,
  stats,
  latestPosts,
  latestPost,
  usernameColorIndex,
  latestAuthorColorIndex,
  isAdmin = false,
  canViewNomads = false,
  canCreate = true,
}) {
  // Default to expanded per user preference, persisted in localStorage
  const [recentOpen, setRecentOpen] = useState(true);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(RECENT_POST_OPEN_KEY);
      if (saved === '0') setRecentOpen(false);
    } catch {
      // ignore storage errors
    }
  }, []);

  const toggleRecent = () => {
    setRecentOpen((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(RECENT_POST_OPEN_KEY, next ? '1' : '0');
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const profileHref = `/profile/${encodeURIComponent(user.username)}`;
  const roleLabel = getRoleLabel(user.role);
  const moodEmoji = stats?.profileMoodEmoji || user.profile_mood_emoji || '';
  const moodText = stats?.profileMoodText || user.profile_mood_text || '';
  const headline = stats?.profileHeadline || '';
  const posts =
    Array.isArray(latestPosts) && latestPosts.length > 0
      ? latestPosts
      : latestPost
        ? [latestPost]
        : [];
  const primaryPost = posts[0] || null;
  const isMulti = posts.length > 1;

  const renderPostMeta = (post) => {
    const isActivityBump = post.activityType === 'reply' || post.activityType === 'comment';
    const activityVerb = post.activityType === 'comment' ? 'new comment' : 'new reply';
    return (
      <div className="home-recent-preview__meta">
        <span>
          by{' '}
          <Username
            name={post.author}
            colorIndex={post.authorColorIndex ?? latestAuthorColorIndex}
            preferredColorIndex={post.authorColorPreference}
          />
        </span>
        {isActivityBump && post.activityAuthor ? (
          <>
            <span aria-hidden="true">·</span>
            <span className="home-recent-preview__activity-note">
              {activityVerb} by{' '}
              <Username
                name={post.activityAuthor}
                colorIndex={post.activityAuthorColorIndex ?? post.authorColorIndex ?? latestAuthorColorIndex}
                preferredColorIndex={post.activityAuthorColorPreference}
              />
            </span>
          </>
        ) : null}
        <span aria-hidden="true">·</span>
        <span>{post.timeAgo}</span>
      </div>
    );
  };

  return (
    <section className="card home-welcome-hero" aria-label="Welcome back">
      <div className="home-welcome-hero__top">
        <Link
          href={profileHref}
          prefetch={false}
          className="home-welcome-hero__avatar-link"
          title={`View @${user.username}'s profile`}
        >
          {user.avatar_key ? (
            <AvatarImage
              avatarKey={user.avatar_key}
              alt={`${user.username} avatar`}
              width={56}
              height={56}
              style={{ width: '100%', height: '100%' }}
              className="home-welcome-hero__avatar-img"
            />
          ) : (
            <span className="home-welcome-hero__avatar-fallback" aria-hidden="true">
              <ErrlFaceSvg className="home-welcome-hero__avatar-svg" strokeWidth={1.4} />
            </span>
          )}
        </Link>

        <div className="home-welcome-hero__identity">
          <div className="home-welcome-hero__greeting-row">
            <h2 className="home-welcome-hero__title">
              Welcome back,{' '}
              <Username
                name={user.username}
                colorIndex={usernameColorIndex}
                preferredColorIndex={user.preferred_username_color_index}
              />
            </h2>
            <span className={`home-welcome-hero__role home-welcome-hero__role--${user.role || 'member'}`}>
              {roleLabel}
            </span>
          </div>

          {(moodEmoji || moodText || headline) ? (
            <p className="home-welcome-hero__subline">
              {(moodEmoji || moodText) ? (
                <span className="home-welcome-hero__mood">
                  {moodEmoji ? <span aria-hidden="true">{moodEmoji} </span> : null}
                  {moodText}
                </span>
              ) : null}
              {headline ? (
                <span className="home-welcome-hero__headline">
                  {(moodEmoji || moodText) ? ' · ' : ''}
                  {headline}
                </span>
              ) : null}
            </p>
          ) : (
            <p className="home-welcome-hero__subline muted">
              Good to see you back in the drip.{' '}
              <Link href="/account?tab=profile&subtab=mood&edit=1" prefetch={false} className="home-welcome-hero__inline-link">
                Set a mood
              </Link>
            </p>
          )}
        </div>

        <div className="home-welcome-hero__actions">
          <div className="home-welcome-hero__quick-links">
            <Link href={profileHref} prefetch={false} className="home-quick-link">Profile</Link>
            <Link href="/account?tab=profile&subtab=avatar&edit=1" prefetch={false} className="home-quick-link">Avatar</Link>
            <Link href="/account?tab=profile&subtab=mood&edit=1" prefetch={false} className="home-quick-link">Mood</Link>
          </div>
        </div>
      </div>

      <div className="home-welcome-hero__middle">
        <div className="home-welcome-prompt">
          <div className="home-welcome-prompt__copy">
            <span className="home-welcome-prompt__eyebrow">Jump in</span>
            <span className="home-welcome-prompt__text">
              Got something to share? Drop a thought, art, track, or update.
            </span>
          </div>
          <div className="home-welcome-prompt__cta">
            <GlobalNewPostButton
              label="Start a Post"
              isAdmin={isAdmin}
              canViewNomads={canViewNomads}
              disabled={!canCreate}
              className="home-welcome-prompt__btn"
            />
          </div>
        </div>

        <div className="home-welcome-hero__stats-grid" aria-label="Your forum stats">
          <div className="home-stat-tile">
            <span className="home-stat-tile__value">{Number(stats?.threadCount || 0)}</span>
            <span className="home-stat-tile__label">Posts</span>
          </div>
          <div className="home-stat-tile">
            <span className="home-stat-tile__value">{Number(stats?.replyCount || 0)}</span>
            <span className="home-stat-tile__label">Replies</span>
          </div>
          <div className="home-stat-tile">
            <span className="home-stat-tile__value">{Number(stats?.profileViews || 0)}</span>
            <span className="home-stat-tile__label">Profile views</span>
          </div>
          <div className="home-stat-tile">
            <span className="home-stat-tile__value">{formatActiveTime(stats?.timeSpentMinutes)}</span>
            <span className="home-stat-tile__label">Active time</span>
          </div>
        </div>
      </div>

      {primaryPost ? (
        <div className={`home-recent-preview${recentOpen ? ' is-open' : ''}`}>
          <div className="home-recent-preview__bar">
            <button
              type="button"
              onClick={toggleRecent}
              className="home-recent-preview__toggle"
              aria-expanded={recentOpen}
              aria-controls="home-recent-preview-body"
            >
              <span className="home-recent-preview__eyebrow">
                {isMulti ? 'Latest Posts' : 'Latest Post'}
              </span>
              {isMulti ? (
                <span className="home-recent-preview__count-badge">{posts.length} in 24h</span>
              ) : (
                <span className="home-recent-preview__section-badge">{primaryPost.section}</span>
              )}
              {!recentOpen ? (
                <>
                  <span className="home-recent-preview__collapsed-title">{primaryPost.title}</span>
                  {isMulti ? (
                    <span className="home-recent-preview__more-count">+{posts.length - 1} more</span>
                  ) : null}
                </>
              ) : null}
              <span className="home-recent-preview__time">{primaryPost.timeAgo}</span>
              <span className="home-recent-preview__chevron" aria-hidden="true">
                {recentOpen ? '▾' : '▸'}
              </span>
            </button>
          </div>

          {recentOpen ? (
            isMulti ? (
              <div
                id="home-recent-preview-body"
                className="home-recent-preview__body home-recent-preview__body--list"
              >
                {posts.map((post) => (
                  <div key={post.href} className="home-recent-preview__item">
                    <div className="home-recent-preview__main">
                      <div className="home-recent-preview__item-head">
                        <span className="home-recent-preview__section-badge">{post.section}</span>
                        <Link href={post.href} prefetch={false} className="home-recent-preview__title">
                          {post.title}
                        </Link>
                      </div>
                      {renderPostMeta(post)}
                      {post.excerpt ? (
                        <p className="home-recent-preview__excerpt">{post.excerpt}</p>
                      ) : null}
                    </div>
                    <div className="home-recent-preview__cta">
                      <Link href={post.href} prefetch={false} className="home-recent-preview__open-btn">
                        Open post →
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div id="home-recent-preview-body" className="home-recent-preview__body">
                <div className="home-recent-preview__main">
                  <Link href={primaryPost.href} prefetch={false} className="home-recent-preview__title">
                    {primaryPost.title}
                  </Link>
                  {renderPostMeta(primaryPost)}
                  {primaryPost.excerpt ? (
                    <p className="home-recent-preview__excerpt">{primaryPost.excerpt}</p>
                  ) : null}
                </div>
                <div className="home-recent-preview__cta">
                  <Link href={primaryPost.href} prefetch={false} className="home-recent-preview__open-btn">
                    Open post →
                  </Link>
                </div>
              </div>
            )
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
