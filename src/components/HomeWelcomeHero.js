'use client';

import { useEffect, useState } from 'react';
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

          {(moodEmoji || moodText || headline) ? (
            <button
              type="button"
              className="home-welcome-hero__subline home-welcome-hero__subline--btn"
              onClick={() => setMoodMenuOpen((v) => !v)}
              aria-expanded={moodMenuOpen}
              title="Quick edit mood, status line, or song"
            >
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
            </button>
          ) : (
            <p className="home-welcome-hero__subline muted">
              Good to see you back in the drip.{' '}
              <button
                type="button"
                onClick={() => setMoodMenuOpen((v) => !v)}
                className="home-welcome-hero__inline-link"
                style={{ background: 'none', border: 0, padding: 0, cursor: 'pointer', font: 'inherit' }}
              >
                Set a mood
              </button>
            </p>
          )}
        </div>

        <div className="home-welcome-hero__actions">
          <div className="home-welcome-hero__quick-links">
            <Link href={profileHref} prefetch={false} className="home-quick-link">Profile</Link>
            <Link href="/account?tab=profile&subtab=avatar&edit=1" prefetch={false} className="home-quick-link">Avatar</Link>
            <button
              type="button"
              onClick={() => setMoodMenuOpen((v) => !v)}
              className={`home-quick-link${moodMenuOpen ? ' is-active' : ''}`}
              aria-expanded={moodMenuOpen}
            >
              Mood
            </button>
          </div>
          {isAdmin ? (
            <div className="home-welcome-hero__admin-bar" aria-label="Admin shortcuts">
              <Link href="/admin" prefetch={false} className="home-admin-chip">Admin</Link>
              <Link href="/admin/moderation" prefetch={false} className="home-admin-chip">Mod Queue</Link>
              <a href="https://errl.wtf/assets/" className="home-admin-chip">Vault ↗</a>
            </div>
          ) : null}
        </div>
      </div>

      {moodMenuOpen ? (
        <form className="home-mood-popover" onSubmit={handleSaveQuickMood}>
          <div className="home-mood-popover__head">
            <strong>Quick Mood &amp; Vibe</strong>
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
              placeholder="Mood (e.g. Sparkly, Vibing...)"
              maxLength={80}
              aria-label="Mood text"
            />
            <input
              type="text"
              value={headlineDraft}
              onChange={(e) => setHeadlineDraft(e.target.value)}
              placeholder="Status line (optional)"
              maxLength={140}
              aria-label="Status line"
            />
            <input
              type="url"
              value={songUrlDraft}
              onChange={(e) => setSongUrlDraft(e.target.value)}
              placeholder="Song URL (SoundCloud / Spotify / YouTube)"
              aria-label="Song link"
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

        <div className="home-welcome-hero__stats-wrap">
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
          {statsMode === 'core' ? (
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
          ) : (
            <div className="home-welcome-hero__stats-grid" aria-label="Your vibe stats">
              <div className="home-stat-tile">
                <span className="home-stat-tile__value">{(Number(stats?.threadCount || 0) + Number(stats?.replyCount || 0))}</span>
                <span className="home-stat-tile__label">Total drops</span>
              </div>
              <div className="home-stat-tile">
                <span className="home-stat-tile__value">{moodEmoji || '🫧'} {moodText ? moodText.slice(0, 12) : 'Chill'}</span>
                <span className="home-stat-tile__label">Current mood</span>
              </div>
              <div className="home-stat-tile">
                <span className="home-stat-tile__value">{posts.length}</span>
                <span className="home-stat-tile__label">Fresh in 24h</span>
              </div>
              <div className="home-stat-tile">
                <span className="home-stat-tile__value">{roleLabel}</span>
                <span className="home-stat-tile__label">Drip rank</span>
              </div>
            </div>
          )}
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
