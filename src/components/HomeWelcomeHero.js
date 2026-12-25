'use client';

import { useEffect, useId, useRef, useState } from 'react';
import Link from 'next/link';
import AvatarImage from './AvatarImage';
import ErrlFaceSvg from './ErrlFaceSvg';
import Username from './Username';
import GlobalNewPostButton from './GlobalNewPostButton';

const RECENT_POST_OPEN_KEY = 'errl_home_recent_post_open';

const GREETING_VARIANTS = [
  'Welcome back,',
  'Back in the drip,',
  'Portal synced,',
  'Fresh signal,',
  'Good to see you,',
];

const JUMP_IN_PROMPTS = [
  'Got something to share? Drop a thought, art, track, or update.',
  'New art, wild glitch, or late-night track? Toss it into the goo.',
  'Start a thread, share a build log, or drop a quick memory.',
  'What are you tinkering with today? Post a snapshot or update.',
];

const QUICK_MOOD_EMOJIS = ['✨', '🌈', '🫧', '🎧', '🔥', '🌙', '🧪', '⚡'];

function pickDeterministic(list, seedStr) {
  const s = String(seedStr || 'errl');
  let h = 0;
  for (let i = 0; i < s.length; i += 1) {
    h = ((h << 5) - h + s.charCodeAt(i)) | 0;
  }
  return list[Math.abs(h) % list.length];
}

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
  const [statsMode, setStatsMode] = useState('core'); // 'core' | 'vibes'
  const [moodMenuOpen, setMoodMenuOpen] = useState(false);
  const [moodEmojiDraft, setMoodEmojiDraft] = useState(stats?.profileMoodEmoji || user.profile_mood_emoji || '');
  const [moodTextDraft, setMoodTextDraft] = useState(stats?.profileMoodText || user.profile_mood_text || '');
  const [headlineDraft, setHeadlineDraft] = useState(stats?.profileHeadline || '');
  const [songUrlDraft, setSongUrlDraft] = useState(stats?.profileSongUrl || '');
  const [moodSaving, setMoodSaving] = useState(false);
  const [moodFeedback, setMoodFeedback] = useState('');
  const [savedMood, setSavedMood] = useState(null);
  const [actionsMenuOpen, setActionsMenuOpen] = useState(false);
  const moodPopoverId = useId();
  const actionsMenuId = useId();
  const vibeEditBtnRef = useRef(null);
  const actionsTriggerRef = useRef(null);
  const actionsPopoverRef = useRef(null);

  const positionActionsPopover = () => {
    if (typeof window === 'undefined') return;
    const supportsAnchor =
      typeof CSS !== 'undefined' &&
      typeof CSS.supports === 'function' &&
      CSS.supports('position-area: block-end');
    if (supportsAnchor) return;
    const trigger = actionsTriggerRef.current;
    const popover = actionsPopoverRef.current;
    if (!trigger || !popover) return;
    const rect = trigger.getBoundingClientRect();
    const popWidth = popover.offsetWidth || 196;
    const popHeight = popover.offsetHeight || 200;
    const left = Math.max(10, Math.min(window.innerWidth - popWidth - 10, rect.right - popWidth));
    const fitsBelow = rect.bottom + 6 + popHeight <= window.innerHeight - 10;
    const top = fitsBelow ? rect.bottom + 6 : Math.max(10, rect.top - popHeight - 6);
    popover.style.left = `${left}px`;
    popover.style.top = `${top}px`;
  };

  useEffect(() => {
    const popover = actionsPopoverRef.current;
    if (!popover) return undefined;
    const onBeforeToggle = (e) => {
      if (e.newState === 'open') positionActionsPopover();
    };
    const onToggle = (e) => {
      const isOpen = e.newState === 'open';
      setActionsMenuOpen(isOpen);
      if (isOpen) positionActionsPopover();
    };
    popover.addEventListener('beforetoggle', onBeforeToggle);
    popover.addEventListener('toggle', onToggle);
    return () => {
      popover.removeEventListener('beforetoggle', onBeforeToggle);
      popover.removeEventListener('toggle', onToggle);
    };
  }, []);

  useEffect(() => {
    if (!actionsMenuOpen) return undefined;
    const supportsAnchor =
      typeof CSS !== 'undefined' &&
      typeof CSS.supports === 'function' &&
      CSS.supports('position-area: block-end');
    const supportsPopover =
      typeof HTMLElement !== 'undefined' && 'popover' in HTMLElement.prototype;

    const onReposition = () => positionActionsPopover();
    if (!supportsAnchor) {
      positionActionsPopover();
      window.addEventListener('scroll', onReposition, { passive: true, capture: true });
      window.addEventListener('resize', onReposition, { passive: true });
    }

    const onPointerDown = (e) => {
      if (actionsTriggerRef.current?.contains(e.target)) return;
      if (actionsPopoverRef.current?.contains(e.target)) return;
      setActionsMenuOpen(false);
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setActionsMenuOpen(false);
        actionsTriggerRef.current?.focus();
      }
    };
    if (!supportsPopover) {
      document.addEventListener('mousedown', onPointerDown);
      window.addEventListener('keydown', onKeyDown);
    }

    return () => {
      if (!supportsAnchor) {
        window.removeEventListener('scroll', onReposition, true);
        window.removeEventListener('resize', onReposition);
      }
      if (!supportsPopover) {
        document.removeEventListener('mousedown', onPointerDown);
        window.removeEventListener('keydown', onKeyDown);
      }
    };
  }, [actionsMenuOpen]);

  const closeActionsMenu = () => {
    const popover = actionsPopoverRef.current;
    if (popover && typeof popover.hidePopover === 'function') {
      try {
        popover.hidePopover();
        return;
      } catch {
        // ignore if already closed or unsupported
      }
    }
    setActionsMenuOpen(false);
  };

  const handleActionsTriggerClick = () => {
    const supportsPopover =
      typeof HTMLElement !== 'undefined' && 'popover' in HTMLElement.prototype;
    if (supportsPopover) return;
    setActionsMenuOpen((prev) => {
      const next = !prev;
      if (next) requestAnimationFrame(() => positionActionsPopover());
      return next;
    });
  };

  const handleSaveQuickMood = async (e) => {
    e.preventDefault();
    setMoodSaving(true);
    setMoodFeedback('');
    try {
      const res = await fetch('/api/account/profile-extras', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          profile_mood_emoji: moodEmojiDraft,
          profile_mood_text: moodTextDraft,
          profile_headline: headlineDraft,
          profile_song_url: songUrlDraft,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setMoodFeedback(err.error || 'Could not save mood');
        return;
      }
      setSavedMood({
        emoji: moodEmojiDraft.trim(),
        text: moodTextDraft.trim(),
        headline: headlineDraft.trim(),
        songUrl: songUrlDraft.trim(),
      });
      setMoodFeedback('Saved!');
      setTimeout(() => {
        setMoodMenuOpen(false);
        setMoodFeedback('');
      }, 650);
    } catch {
      setMoodFeedback('Network error');
    } finally {
      setMoodSaving(false);
    }
  };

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
  const moodEmoji = savedMood ? savedMood.emoji : (stats?.profileMoodEmoji || user.profile_mood_emoji || '');
  const moodText = savedMood ? savedMood.text : (stats?.profileMoodText || user.profile_mood_text || '');
  const headline = savedMood ? savedMood.headline : (stats?.profileHeadline || '');
  const greetingPrefix = pickDeterministic(GREETING_VARIANTS, `${user.username}-${stats?.threadCount || 0}`);
  const jumpInCopy = pickDeterministic(JUMP_IN_PROMPTS, `${user.username}-${stats?.replyCount || 0}`);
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
              width={48}
              height={48}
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
              {greetingPrefix}{' '}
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

          <div className="home-welcome-hero__vibe-row">
            {(moodEmoji || moodText || headline) ? (
              <div className="home-welcome-hero__vibe-text">
                {(moodEmoji || moodText) ? (
                  <span className="home-welcome-hero__vibe-item">
                    <span className="home-welcome-hero__vibe-label">Feeling</span>{' '}
                    <span className="home-welcome-hero__mood">
                      {moodEmoji ? <span aria-hidden="true">{moodEmoji}</span> : null}
                      {moodEmoji && moodText ? ' ' : ''}
                      {moodText}
                    </span>
                  </span>
                ) : null}
                {(moodEmoji || moodText) && headline ? (
                  <span className="home-welcome-hero__vibe-sep" aria-hidden="true">·</span>
                ) : null}
                {headline ? (
                  <span className="home-welcome-hero__vibe-item">
                    <span className="home-welcome-hero__vibe-label">Status:</span>{' '}
                    <span className="home-welcome-hero__headline">{headline}</span>
                  </span>
                ) : null}
              </div>
            ) : (
              <span className="home-welcome-hero__vibe-empty muted">No mood or status set</span>
            )}
            <button
              ref={vibeEditBtnRef}
              type="button"
              onClick={() => setMoodMenuOpen((v) => !v)}
              className={`home-vibe-edit-btn${moodMenuOpen ? ' is-active' : ''}`}
              aria-expanded={moodMenuOpen}
              aria-controls={moodPopoverId}
            >
              Edit mood/status
            </button>
          </div>
        </div>

        <div className="home-welcome-hero__actions">
          <Link href={profileHref} prefetch={false} className="home-quick-link">Profile</Link>
          <div className={`home-actions-menu${actionsMenuOpen ? ' is-open' : ''}`}>
            <button
              ref={actionsTriggerRef}
              type="button"
              className={`home-quick-link home-actions-menu__trigger${actionsMenuOpen ? ' is-active' : ''}`}
              popovertarget={actionsMenuId}
              aria-expanded={actionsMenuOpen}
              aria-controls={actionsMenuId}
              onClick={handleActionsTriggerClick}
            >
              More
              <span className="home-actions-menu__caret" aria-hidden="true">
                {actionsMenuOpen ? '▴' : '▾'}
              </span>
            </button>
            <div
              id={actionsMenuId}
              ref={actionsPopoverRef}
              popover="auto"
              className={`home-actions-menu__popover${actionsMenuOpen ? ' is-open' : ''}`}
              aria-label="Profile and forum shortcuts"
            >
              <Link
                href="/account?tab=profile&subtab=avatar&edit=1"
                prefetch={false}
                className="home-actions-menu__item"
                onClick={closeActionsMenu}
              >
                Customize Avatar
              </Link>
              <Link
                href="/account?tab=profile&subtab=mood&edit=1"
                prefetch={false}
                className="home-actions-menu__item"
                onClick={closeActionsMenu}
              >
                Full Profile &amp; Mood
              </Link>
              <Link
                href="/account"
                prefetch={false}
                className="home-actions-menu__item"
                onClick={closeActionsMenu}
              >
                Account Settings
              </Link>
              {isAdmin ? (
                <>
                  <hr className="home-actions-menu__sep" aria-hidden="true" />
                  <span className="home-actions-menu__group-label">Admin</span>
                  <Link
                    href="/admin"
                    prefetch={false}
                    className="home-actions-menu__item home-actions-menu__item--admin"
                    onClick={closeActionsMenu}
                  >
                    Admin Panel
                  </Link>
                  <Link
                    href="/admin/moderation"
                    prefetch={false}
                    className="home-actions-menu__item home-actions-menu__item--admin"
                    onClick={closeActionsMenu}
                  >
                    Mod Queue
                  </Link>
                  <a
                    href="https://errl.wtf/assets/"
                    className="home-actions-menu__item home-actions-menu__item--admin"
                    onClick={closeActionsMenu}
                  >
                    Errl Vault ↗
                  </a>
                </>
              ) : null}
            </div>
          </div>
        </div>
      </div>

      {moodMenuOpen ? (
        <form
          id={moodPopoverId}
          className="home-mood-popover"
          onSubmit={handleSaveQuickMood}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              setMoodMenuOpen(false);
              vibeEditBtnRef.current?.focus();
            }
          }}
        >
          <div className="home-mood-popover__head">
            <strong>Edit Mood &amp; Status</strong>
            <Link href="/account?tab=profile&subtab=mood&edit=1" prefetch={false} className="home-mood-popover__full">
              Full profile edit ↗
            </Link>
          </div>
          <div className="home-mood-popover__emojis" role="group" aria-label="Quick mood emoji">
            {QUICK_MOOD_EMOJIS.map((em) => (
              <button
                key={em}
                type="button"
                className={`home-mood-emoji-btn${moodEmojiDraft === em ? ' is-active' : ''}`}
                onClick={() => setMoodEmojiDraft(moodEmojiDraft === em ? '' : em)}
              >
                {em}
              </button>
            ))}
          </div>
          <div className="home-mood-popover__grid">
            <input
              type="text"
              value={moodTextDraft}
              onChange={(e) => setMoodTextDraft(e.target.value)}
              placeholder="Mood (e.g. Dreamy, Vibing...)"
              maxLength={80}
              aria-label="Mood text"
            />
            <input
              type="text"
              value={headlineDraft}
              onChange={(e) => setHeadlineDraft(e.target.value)}
              placeholder="Status (what you're up to)"
              maxLength={140}
              aria-label="Status line"
            />
            <input
              type="url"
              value={songUrlDraft}
              onChange={(e) => setSongUrlDraft(e.target.value)}
              placeholder="Song URL (optional: SoundCloud / Spotify / YouTube)"
              aria-label="Song link"
              className="home-mood-popover__song-input"
            />
          </div>
          <div className="home-mood-popover__foot">
            {moodFeedback ? <span className="home-mood-popover__status">{moodFeedback}</span> : <span />}
            <div style={{ display: 'flex', gap: '6px' }}>
              <button type="button" className="home-quick-link" onClick={() => setMoodMenuOpen(false)}>Close</button>
              <button type="submit" className="home-quick-link is-active" disabled={moodSaving}>
                {moodSaving ? 'Saving…' : 'Save'}
              </button>
            </div>
          </div>
        </form>
      ) : null}

      <div className="home-welcome-hero__middle">
        <div className="home-welcome-prompt">
          <div className="home-welcome-prompt__copy">
            <span className="home-welcome-prompt__eyebrow">Jump in</span>
            <span className="home-welcome-prompt__text">
              {jumpInCopy}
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

        <div className="home-stats-strip">
          {statsMode === 'core' ? (
            <div className="home-stats-strip__items" aria-label="Your forum stats">
              <span className="home-stat-inline" title="Posts">
                <strong className="home-stat-inline__value">{Number(stats?.threadCount || 0)}</strong>
                <span className="home-stat-inline__label">Posts</span>
              </span>
              <span className="home-stat-inline" title="Replies">
                <strong className="home-stat-inline__value">{Number(stats?.replyCount || 0)}</strong>
                <span className="home-stat-inline__label">Replies</span>
              </span>
              <span className="home-stat-inline" title="Profile views">
                <strong className="home-stat-inline__value">{Number(stats?.profileViews || 0)}</strong>
                <span className="home-stat-inline__label">Views</span>
              </span>
              <span className="home-stat-inline" title="Active time">
                <strong className="home-stat-inline__value">{formatActiveTime(stats?.timeSpentMinutes)}</strong>
                <span className="home-stat-inline__label">Active</span>
              </span>
            </div>
          ) : (
            <div className="home-stats-strip__items" aria-label="Your vibe stats">
              <span className="home-stat-inline" title="Total posts and replies">
                <strong className="home-stat-inline__value">{Number(stats?.threadCount || 0) + Number(stats?.replyCount || 0)}</strong>
                <span className="home-stat-inline__label">Drops</span>
              </span>
              <span className="home-stat-inline" title="Current mood">
                <strong className="home-stat-inline__value">{moodEmoji || '🫧'} {moodText ? (moodText.length > 14 ? `${moodText.slice(0, 13)}…` : moodText) : 'Chill'}</strong>
                <span className="home-stat-inline__label">Mood</span>
              </span>
              <span className="home-stat-inline" title="Fresh posts in 24h">
                <strong className="home-stat-inline__value">{posts.length}</strong>
                <span className="home-stat-inline__label">in 24h</span>
              </span>
              <span className="home-stat-inline" title="Drip rank">
                <strong className="home-stat-inline__value">{roleLabel}</strong>
                <span className="home-stat-inline__label">Rank</span>
              </span>
            </div>
          )}
          <div className="home-stats-mode-bar" role="tablist" aria-label="Stats pack">
            <button
              type="button"
              role="tab"
              aria-selected={statsMode === 'core'}
              className={`home-stats-mode-pill${statsMode === 'core' ? ' is-active' : ''}`}
              onClick={() => setStatsMode('core')}
            >
              Core
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={statsMode === 'vibes'}
              className={`home-stats-mode-pill${statsMode === 'vibes' ? ' is-active' : ''}`}
              onClick={() => setStatsMode('vibes')}
            >
              Vibes
            </button>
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
              <span className="home-recent-preview__row1">
                <span className="home-recent-preview__eyebrow">
                  {isMulti ? 'Latest Posts' : 'Latest Post'}
                </span>
                {isMulti ? (
                  <span className="home-recent-preview__count-badge">{posts.length} in 24h</span>
                ) : (
                  <span className="home-recent-preview__section-badge">{primaryPost.section}</span>
                )}
                <span className="home-recent-preview__time">{primaryPost.timeAgo}</span>
                <span className="home-recent-preview__chevron" aria-hidden="true">
                  {recentOpen ? '▾' : '▸'}
                </span>
              </span>
              {!recentOpen ? (
                <span className="home-recent-preview__row2">
                  <span className="home-recent-preview__collapsed-title">{primaryPost.title}</span>
                  {isMulti ? (
                    <span className="home-recent-preview__more-count">+{posts.length - 1} more</span>
                  ) : null}
                </span>
              ) : null}
            </button>
          </div>

          {recentOpen ? (
            isMulti ? (
              <div
                id="home-recent-preview-body"
                className="home-recent-preview__body home-recent-preview__body--list"
              >
                {posts.map((post) => (
                  <Link key={post.href} href={post.href} prefetch={false} className="home-recent-preview__item home-recent-preview__item--link">
                    <div className="home-recent-preview__main">
                      <div className="home-recent-preview__item-head">
                        <span className="home-recent-preview__section-badge">{post.section}</span>
                        <span className="home-recent-preview__title">{post.title}</span>
                      </div>
                      {renderPostMeta(post)}
                      {post.excerpt ? (
                        <p className="home-recent-preview__excerpt">{post.excerpt}</p>
                      ) : null}
                    </div>
                    <span className="home-recent-preview__arrow" aria-hidden="true">→</span>
                  </Link>
                ))}
              </div>
            ) : (
              <Link id="home-recent-preview-body" href={primaryPost.href} prefetch={false} className="home-recent-preview__body home-recent-preview__item--link">
                <div className="home-recent-preview__main">
                  <span className="home-recent-preview__title">{primaryPost.title}</span>
                  {renderPostMeta(primaryPost)}
                  {primaryPost.excerpt ? (
                    <p className="home-recent-preview__excerpt">{primaryPost.excerpt}</p>
                  ) : null}
                </div>
                <span className="home-recent-preview__arrow" aria-hidden="true">→</span>
              </Link>
            )
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
