'use client';

import { useCallback, useEffect, useId, useRef, useState } from 'react';
import Link from 'next/link';
import AvatarImage from './AvatarImage';
import ErrlFaceSvg from './ErrlFaceSvg';
import Username from './Username';
import GlobalNewPostButton from './GlobalNewPostButton';
import FormattedDate from './FormattedDate';
import { roleDisplayLabel } from '../lib/roles';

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
  const [activeSlide, setActiveSlide] = useState(0); // 0 = Welcome, 1 = Stats
  const [slideAnnouncement, setSlideAnnouncement] = useState('');

  const [moodEditing, setMoodEditing] = useState(false);
  const [songFieldOpen, setSongFieldOpen] = useState(false);
  const [moodEmojiDraft, setMoodEmojiDraft] = useState(stats?.profileMoodEmoji || user.profile_mood_emoji || '');
  const [moodTextDraft, setMoodTextDraft] = useState(stats?.profileMoodText || user.profile_mood_text || '');
  const [headlineDraft, setHeadlineDraft] = useState(stats?.profileHeadline || '');
  const [songUrlDraft, setSongUrlDraft] = useState(stats?.profileSongUrl || '');
  const [moodSaving, setMoodSaving] = useState(false);
  const [moodFeedback, setMoodFeedback] = useState('');
  const [savedMood, setSavedMood] = useState(null);

  const [actionsMenuOpen, setActionsMenuOpen] = useState(false);
  const actionsMenuOpenRef = useRef(false);

  const moodEditorId = useId();
  const actionsMenuId = useId();

  const vibeTriggerRef = useRef(null);
  const moodInputRef = useRef(null);
  const moodSaveTimerRef = useRef(null);

  const actionsTriggerRef = useRef(null);
  const actionsPopoverRef = useRef(null);

  const trackRef = useRef(null);
  const slideRefs = useRef([]);
  const prevBtnRef = useRef(null);
  const nextBtnRef = useRef(null);
  const pendingTargetRef = useRef(null);
  const settledSlideRef = useRef(0);
  const rafIdRef = useRef(null);
  const settleTimerRef = useRef(null);

  useEffect(() => {
    actionsMenuOpenRef.current = actionsMenuOpen;
  }, [actionsMenuOpen]);

  useEffect(() => {
    if (moodEditing) {
      moodInputRef.current?.focus();
    }
  }, [moodEditing]);

  useEffect(() => {
    return () => {
      if (moodSaveTimerRef.current) clearTimeout(moodSaveTimerRef.current);
    };
  }, []);

  const positionActionsPopover = useCallback(() => {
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
    const popHeight = popover.offsetHeight || 160;
    const left = Math.max(10, Math.min(window.innerWidth - popWidth - 10, rect.right - popWidth));
    const fitsBelow = rect.bottom + 6 + popHeight <= window.innerHeight - 10;
    const top = fitsBelow ? rect.bottom + 6 : Math.max(10, rect.top - popHeight - 6);
    popover.style.left = `${left}px`;
    popover.style.top = `${top}px`;
  }, []);

  const closeActionsMenu = useCallback(() => {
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
  }, []);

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
  }, [positionActionsPopover]);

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
  }, [actionsMenuOpen, positionActionsPopover]);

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

  const getNearestSlideIndex = useCallback((track) => {
    const slides = slideRefs.current;
    let nearestIdx = 0;
    let nearestDist = Infinity;
    for (let i = 0; i < 2; i += 1) {
      const el = slides[i];
      if (!el) continue;
      const dist = Math.abs(track.scrollLeft - el.offsetLeft);
      if (dist < nearestDist) {
        nearestDist = dist;
        nearestIdx = i;
      }
    }
    return nearestIdx;
  }, []);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return undefined;

    const supportsScrollEnd = typeof window !== 'undefined' && 'onscrollend' in window;

    const handleSettle = () => {
      const nearest = getNearestSlideIndex(track);
      const pending = pendingTargetRef.current;
      if (pending !== null && nearest !== pending && nearest === settledSlideRef.current) {
        return;
      }
      pendingTargetRef.current = null;
      setActiveSlide((prev) => (prev === nearest ? prev : nearest));
      if (nearest !== settledSlideRef.current) {
        settledSlideRef.current = nearest;
        setSlideAnnouncement(
          nearest === 0 ? 'Showing Welcome (1 of 2)' : 'Showing Your Stats (2 of 2)'
        );
      }
    };

    const handleScroll = () => {
      if (actionsMenuOpenRef.current) {
        closeActionsMenu();
      }
      if (pendingTargetRef.current === null && rafIdRef.current === null) {
        rafIdRef.current = window.requestAnimationFrame(() => {
          rafIdRef.current = null;
          const nearest = getNearestSlideIndex(track);
          setActiveSlide((prev) => (prev === nearest ? prev : nearest));
        });
      }
      if (!supportsScrollEnd) {
        if (settleTimerRef.current) clearTimeout(settleTimerRef.current);
        settleTimerRef.current = window.setTimeout(handleSettle, 120);
      }
    };

    track.addEventListener('scroll', handleScroll, { passive: true });
    if (supportsScrollEnd) {
      track.addEventListener('scrollend', handleSettle, { passive: true });
    }

    return () => {
      track.removeEventListener('scroll', handleScroll);
      if (supportsScrollEnd) {
        track.removeEventListener('scrollend', handleSettle);
      }
      if (rafIdRef.current !== null) {
        window.cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
      if (settleTimerRef.current) {
        clearTimeout(settleTimerRef.current);
        settleTimerRef.current = null;
      }
    };
  }, [closeActionsMenu, getNearestSlideIndex]);

  const goToSlide = (targetIdx) => {
    const clamped = Math.max(0, Math.min(1, targetIdx));
    if (actionsMenuOpenRef.current) {
      closeActionsMenu();
    }
    if (typeof document !== 'undefined') {
      if (clamped === 0 && document.activeElement === prevBtnRef.current) {
        nextBtnRef.current?.focus();
      } else if (clamped === 1 && document.activeElement === nextBtnRef.current) {
        prevBtnRef.current?.focus();
      }
    }
    const track = trackRef.current;
    const slideEl = slideRefs.current[clamped];
    setActiveSlide(clamped);
    if (!track || !slideEl) {
      settledSlideRef.current = clamped;
      return;
    }
    const targetLeft = slideEl.offsetLeft;
    if (Math.abs(track.scrollLeft - targetLeft) <= 1) {
      pendingTargetRef.current = null;
      if (clamped !== settledSlideRef.current) {
        settledSlideRef.current = clamped;
        setSlideAnnouncement(
          clamped === 0 ? 'Showing Welcome (1 of 2)' : 'Showing Your Stats (2 of 2)'
        );
      }
      return;
    }
    pendingTargetRef.current = clamped;
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    track.scrollTo({
      left: targetLeft,
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
    });
  };

  const moodEmoji = savedMood ? savedMood.emoji : (stats?.profileMoodEmoji || user.profile_mood_emoji || '');
  const moodText = savedMood ? savedMood.text : (stats?.profileMoodText || user.profile_mood_text || '');
  const headline = savedMood ? savedMood.headline : (stats?.profileHeadline || '');
  const currentSongUrl = savedMood ? savedMood.songUrl : (stats?.profileSongUrl || '');

  const openMoodEditor = () => {
    if (moodSaveTimerRef.current) {
      clearTimeout(moodSaveTimerRef.current);
      moodSaveTimerRef.current = null;
    }
    setMoodEmojiDraft(moodEmoji);
    setMoodTextDraft(moodText);
    setHeadlineDraft(headline);
    setSongUrlDraft(currentSongUrl);
    setMoodFeedback('');
    setSongFieldOpen(false);
    setMoodEditing(true);
  };

  const closeMoodEditor = () => {
    if (moodSaveTimerRef.current) {
      clearTimeout(moodSaveTimerRef.current);
      moodSaveTimerRef.current = null;
    }
    setMoodEmojiDraft(moodEmoji);
    setMoodTextDraft(moodText);
    setHeadlineDraft(headline);
    setSongUrlDraft(currentSongUrl);
    setMoodFeedback('');
    setSongFieldOpen(false);
    setMoodEditing(false);
    requestAnimationFrame(() => vibeTriggerRef.current?.focus());
  };

  const handleSaveQuickMood = async (e) => {
    e.preventDefault();
    setMoodSaving(true);
    setMoodFeedback('');
    try {
      const nextSongUrl = songUrlDraft.trim();
      const origSongUrl = String(stats?.profileSongUrl || '').trim();
      const payload = {
        profile_mood_emoji: moodEmojiDraft,
        profile_mood_text: moodTextDraft,
        profile_headline: headlineDraft,
        profile_song_url: songUrlDraft,
        profile_song_autoplay_enabled: Boolean(stats?.profileSongAutoplayEnabled),
      };
      if (nextSongUrl && nextSongUrl === origSongUrl && stats?.profileSongProvider) {
        payload.profile_song_provider = stats.profileSongProvider;
      }
      const res = await fetch('/api/account/profile-extras', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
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
        songUrl: nextSongUrl,
      });
      setMoodFeedback('Saved!');
      moodSaveTimerRef.current = setTimeout(() => {
        moodSaveTimerRef.current = null;
        setMoodEditing(false);
        setSongFieldOpen(false);
        setMoodFeedback('');
        requestAnimationFrame(() => vibeTriggerRef.current?.focus());
      }, 550);
    } catch {
      setMoodFeedback('Network error');
    } finally {
      setMoodSaving(false);
    }
  };

  const profileHref = `/profile/${encodeURIComponent(user.username)}`;
  const roleKey = String(user.role || 'user').trim().toLowerCase();
  const roleLabel = roleDisplayLabel(roleKey);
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
  const moodStatDisplay = `${moodEmoji || '🫧'} ${
    moodText ? (moodText.length > 14 ? `${moodText.slice(0, 13)}…` : moodText) : 'Chill'
  }`;

  const renderPostMeta = (post) => {
    const isActivityBump = post.activityType === 'reply' || post.activityType === 'comment';
    const activityVerb = post.activityType === 'comment' ? 'new comment' : 'new reply';
    return (
      <div className="home-latest-feed__meta">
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
            <span className="home-latest-feed__activity-note">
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
        <FormattedDate timestamp={post.createdAt} mode="relative" relativeText={post.timeAgo} />
      </div>
    );
  };

  return (
    <div className={`home-hero-row${primaryPost ? '' : ' home-hero-row--single'}`}>
      <section
        className="card home-welcome-hero"
        aria-roledescription="carousel"
        aria-label="Welcome back and stats"
      >
        <div
          ref={trackRef}
          className="home-welcome-carousel__track"
          tabIndex={0}
          role="group"
          aria-label="Welcome and stats slides"
        >
          {/* Slide 1: Welcome Back + Clickable Mood Box + Jump In */}
          <div
            ref={(el) => {
              slideRefs.current[0] = el;
            }}
            className="home-welcome-carousel__slide"
            role="group"
            aria-roledescription="slide"
            aria-label="1 of 2: Welcome"
          >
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
                  <span className={`home-welcome-hero__role home-welcome-hero__role--${roleKey}`}>
                    {roleLabel}
                  </span>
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
                    aria-label="Profile shortcuts"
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
                  </div>
                </div>
              </div>
            </div>

            <div className={`home-vibe-box${moodEditing ? ' is-editing' : ''}`}>
              {!moodEditing ? (
                <button
                  ref={vibeTriggerRef}
                  type="button"
                  className="home-vibe-box__trigger"
                  aria-expanded={false}
                  aria-controls={moodEditorId}
                  onClick={openMoodEditor}
                  title="Click to edit mood & status"
                >
                  {(moodEmoji || moodText || headline) ? (
                    <span className="home-welcome-hero__vibe-text">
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
                    </span>
                  ) : (
                    <span className="home-welcome-hero__vibe-empty muted">Set your mood or status…</span>
                  )}
                  <span className="home-vibe-box__edit-hint" aria-hidden="true">✎</span>
                </button>
              ) : (
                <form
                  id={moodEditorId}
                  className="home-vibe-editor"
                  onSubmit={handleSaveQuickMood}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') {
                      e.preventDefault();
                      closeMoodEditor();
                    }
                  }}
                >
                  <div className="home-vibe-editor__top">
                    <div className="home-vibe-editor__emojis" role="group" aria-label="Quick mood emoji">
                      <span className="home-vibe-editor__row-label" aria-hidden="true">Icon</span>
                      {QUICK_MOOD_EMOJIS.map((em) => (
                        <button
                          key={em}
                          type="button"
                          className={`home-vibe-editor__emoji-btn${moodEmojiDraft === em ? ' is-active' : ''}`}
                          onClick={() => setMoodEmojiDraft(moodEmojiDraft === em ? '' : em)}
                          aria-label={`Set mood emoji ${em}`}
                          aria-pressed={moodEmojiDraft === em}
                        >
                          {em}
                        </button>
                      ))}
                    </div>
                    <Link
                      href="/account?tab=profile&subtab=mood&edit=1"
                      prefetch={false}
                      className="home-vibe-editor__full"
                    >
                      Full ↗
                    </Link>
                  </div>

                  <div className="home-vibe-editor__inputs">
                    <label className="home-vibe-editor__field">
                      <span className="home-vibe-editor__field-label">Mood</span>
                      <input
                        ref={moodInputRef}
                        type="text"
                        value={moodTextDraft}
                        onChange={(e) => setMoodTextDraft(e.target.value)}
                        placeholder="e.g. Dreamy"
                        maxLength={80}
                      />
                    </label>
                    <label className="home-vibe-editor__field">
                      <span className="home-vibe-editor__field-label">Status</span>
                      <input
                        type="text"
                        value={headlineDraft}
                        onChange={(e) => setHeadlineDraft(e.target.value)}
                        placeholder="What you're up to…"
                        maxLength={140}
                      />
                    </label>
                  </div>

                  {songFieldOpen ? (
                    <label className="home-vibe-editor__field home-vibe-editor__field--song">
                      <span className="home-vibe-editor__field-label">Song</span>
                      <input
                        type="url"
                        value={songUrlDraft}
                        onChange={(e) => setSongUrlDraft(e.target.value)}
                        placeholder="SoundCloud / Spotify / YouTube URL"
                      />
                    </label>
                  ) : null}

                  <div className="home-vibe-editor__foot">
                    <div className="home-vibe-editor__foot-left">
                      <button
                        type="button"
                        className={`home-vibe-editor__song-btn${songFieldOpen || songUrlDraft.trim() ? ' is-active' : ''}`}
                        onClick={() => setSongFieldOpen((v) => !v)}
                        aria-expanded={songFieldOpen}
                      >
                        ♫ Song
                      </button>
                      {moodFeedback ? (
                        <span className="home-vibe-editor__status">{moodFeedback}</span>
                      ) : null}
                    </div>
                    <div className="home-vibe-editor__foot-right">
                      <button
                        type="button"
                        className="home-vibe-editor__action-btn"
                        onClick={closeMoodEditor}
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="home-vibe-editor__action-btn is-active"
                        disabled={moodSaving}
                      >
                        {moodSaving ? 'Saving…' : 'Save'}
                      </button>
                    </div>
                  </div>
                </form>
              )}
            </div>

            <div className="home-welcome-prompt">
              <div className="home-welcome-prompt__copy">
                <span className="home-welcome-prompt__eyebrow">Jump in</span>
                <span className="home-welcome-prompt__text">{jumpInCopy}</span>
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
          </div>

          {/* Slide 2: All Stats */}
          <div
            ref={(el) => {
              slideRefs.current[1] = el;
            }}
            className="home-welcome-carousel__slide"
            role="group"
            aria-roledescription="slide"
            aria-label="2 of 2: Your stats"
          >
            <div className="home-stats-panel__head">
              <div className="home-stats-panel__title-group">
                <span className="home-stats-panel__eyebrow">Your Stats</span>
                <span className={`home-welcome-hero__role home-welcome-hero__role--${roleKey}`}>
                  {roleLabel}
                </span>
              </div>
              <Link href={profileHref} prefetch={false} className="home-stats-panel__link">
                Profile ↗
              </Link>
            </div>
            <div className="home-stats-panel__grid" aria-label="All your forum stats">
              <div className="home-stat-tile" title="Posts">
                <span className="home-stat-tile__value">{Number(stats?.threadCount || 0)}</span>
                <span className="home-stat-tile__label">Posts</span>
              </div>
              <div className="home-stat-tile" title="Replies">
                <span className="home-stat-tile__value">{Number(stats?.replyCount || 0)}</span>
                <span className="home-stat-tile__label">Replies</span>
              </div>
              <div className="home-stat-tile" title="Profile views">
                <span className="home-stat-tile__value">{Number(stats?.profileViews || 0)}</span>
                <span className="home-stat-tile__label">Views</span>
              </div>
              <div className="home-stat-tile" title="Active time">
                <span className="home-stat-tile__value">{formatActiveTime(stats?.timeSpentMinutes)}</span>
                <span className="home-stat-tile__label">Active</span>
              </div>
              <div className="home-stat-tile" title="Total posts and replies">
                <span className="home-stat-tile__value">
                  {Number(stats?.threadCount || 0) + Number(stats?.replyCount || 0)}
                </span>
                <span className="home-stat-tile__label">Drops</span>
              </div>
              <div className="home-stat-tile" title="Current mood">
                <span className="home-stat-tile__value">{moodStatDisplay}</span>
                <span className="home-stat-tile__label">Mood</span>
              </div>
              <div className="home-stat-tile" title="Fresh posts in 24h">
                <span className="home-stat-tile__value">{posts.length}</span>
                <span className="home-stat-tile__label">24h Feed</span>
              </div>
              <div className="home-stat-tile" title="Drip rank">
                <span className="home-stat-tile__value">{roleLabel}</span>
                <span className="home-stat-tile__label">Rank</span>
              </div>
            </div>
          </div>
        </div>

        <div className="home-welcome-carousel__bar">
          <nav className="home-welcome-carousel__markers" aria-label="Switch welcome panel">
            <button
              type="button"
              className="home-welcome-carousel__marker"
              aria-current={activeSlide === 0 ? 'true' : undefined}
              onClick={() => goToSlide(0)}
            >
              Welcome
            </button>
            <button
              type="button"
              className="home-welcome-carousel__marker"
              aria-current={activeSlide === 1 ? 'true' : undefined}
              onClick={() => goToSlide(1)}
            >
              Stats
            </button>
          </nav>
          <div className="home-welcome-carousel__arrows">
            <button
              ref={prevBtnRef}
              type="button"
              className="home-welcome-carousel__arrow"
              aria-label="Previous panel: Welcome"
              disabled={activeSlide === 0}
              onClick={() => goToSlide(0)}
            >
              ‹
            </button>
            <button
              ref={nextBtnRef}
              type="button"
              className="home-welcome-carousel__arrow"
              aria-label="Next panel: Stats"
              disabled={activeSlide === 1}
              onClick={() => goToSlide(1)}
            >
              ›
            </button>
          </div>
          <p className="visually-hidden" role="status" aria-live="polite">
            {slideAnnouncement}
          </p>
        </div>
      </section>

      {primaryPost ? (
        <section
          className="card home-latest-feed"
          aria-label={isMulti ? 'Latest posts' : 'Latest post'}
        >
          <div className="home-latest-feed__head">
            <div className="home-latest-feed__head-left">
              <span className="home-latest-feed__eyebrow">
                {isMulti ? 'Latest Posts' : 'Latest Post'}
              </span>
              {isMulti ? (
                <span className="home-latest-feed__count-badge">{posts.length} in 24h</span>
              ) : (
                <span className="home-latest-feed__section-badge">{primaryPost.section}</span>
              )}
            </div>
            <Link href="/feed" prefetch={false} className="home-latest-feed__all">
              Feed →
            </Link>
          </div>

          <div className="home-latest-feed__list">
            {posts.map((post) => (
              <Link
                key={post.href}
                href={post.href}
                prefetch={false}
                className="home-latest-feed__item"
              >
                {post.section ? (
                  <span className="list-item-watermark home-latest-feed__watermark" aria-hidden="true">
                    {post.section}
                  </span>
                ) : null}
                <div className="home-latest-feed__main">
                  {isMulti ? (
                    <div className="home-latest-feed__item-head">
                      <span className="home-latest-feed__section-badge">{post.section}</span>
                      <span className="home-latest-feed__title">{post.title}</span>
                    </div>
                  ) : (
                    <span className="home-latest-feed__title">{post.title}</span>
                  )}
                  {renderPostMeta(post)}
                  {post.excerpt ? (
                    <p className="home-latest-feed__excerpt">{post.excerpt}</p>
                  ) : null}
                </div>
                <span className="home-latest-feed__arrow" aria-hidden="true">→</span>
              </Link>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
