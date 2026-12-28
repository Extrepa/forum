'use client';

import Link from 'next/link';
import Username from './Username';
import { getUsernameColorHex } from '../lib/usernameColor';
import FormattedDate from './FormattedDate';

function toForumRelativeUrl(raw, fallback = '/') {
  const value = String(raw || '').trim();
  if (!value) return fallback;
  return value.replace(/^https?:\/\/forum\.errl\.wtf/, '') || fallback;
}

function formatCompactTimeAgo(timestamp) {
  const ts = Number(timestamp || 0);
  if (!ts) return '';
  const diff = Math.max(0, Date.now() - ts);
  const mins = Math.floor(diff / 60000);
  const hrs = Math.floor(mins / 60);
  const days = Math.floor(hrs / 24);
  if (days > 0) return `${days}d ago`;
  if (hrs > 0) return `${hrs}h ago`;
  if (mins > 0) return `${mins}m ago`;
  return 'just now';
}

function PulseAuthor({ item }) {
  if (!item?.author) return null;
  const preferredIndex =
    typeof item.authorColorIndex === 'number' ? item.authorColorIndex : null;
  const color = getUsernameColorHex(item.author, preferredIndex);
  return (
    <span className="mobile-nav-pulse-author" style={{ '--author-color': color }}>
      <span aria-hidden="true">@</span>
      <Username name={item.author} preferredColorIndex={preferredIndex} />
    </span>
  );
}

export default function ForumBrowsePulse({ pulse, onNavigate, onFoldToggle }) {
  if (!pulse) return null;

  const latest = Array.isArray(pulse.latest) ? pulse.latest.slice(0, 5) : [];

  const activity = pulse.activity || {};
  const stats = pulse.stats || {};
  const activeUsers = Array.isArray(activity.activeUsers) ? activity.activeUsers : [];
  const newestMember =
    activity.newestMember && activity.newestMember.author ? activity.newestMember : null;
  const recentReplies = Array.isArray(activity.recentReplies)
    ? activity.recentReplies.slice(0, 3)
    : [];

  const recentPosts24h = Number(stats.recentPosts24h || 0);
  const recentReplies24h = Number(stats.recentReplies24h || 0);
  const recentTotal24h = recentPosts24h + recentReplies24h;
  const active24h = Number(stats.activeUsers24h || 0);
  const totalMembers = Number(stats.members || 0);
  const totalPosts = Number(stats.totalPosts || 0);

  const hasActivityData =
    activeUsers.length > 0 ||
    Boolean(newestMember) ||
    recentReplies.length > 0 ||
    totalMembers > 0 ||
    totalPosts > 0;

  const activityBadge =
    recentTotal24h > 0
      ? `${recentTotal24h} · 24h`
      : active24h > 0
        ? `${active24h} active`
        : totalPosts > 0
          ? `${totalPosts}p`
          : totalMembers > 0
            ? `${totalMembers}m`
            : 'live';

  const statCells = [];
  if (totalMembers > 0) {
    statCells.push(
      <div key="members" className="mobile-nav-activity__stat">
        <span className="mobile-nav-activity__stat-val">{totalMembers}</span>
        <span className="mobile-nav-activity__stat-lbl">Members</span>
      </div>
    );
  }
  if (totalPosts > 0) {
    statCells.push(
      <div key="posts" className="mobile-nav-activity__stat">
        <span className="mobile-nav-activity__stat-val">{totalPosts}</span>
        <span className="mobile-nav-activity__stat-lbl">Posts</span>
      </div>
    );
  }
  if (typeof stats.recentPosts24h === 'number' || typeof stats.recentReplies24h === 'number') {
    const val24h =
      recentTotal24h > 0
        ? `${recentPosts24h}p · ${recentReplies24h}r`
        : active24h > 0
          ? `${active24h} on`
          : '0';
    statCells.push(
      <div key="last24h" className="mobile-nav-activity__stat">
        <span className="mobile-nav-activity__stat-val">{val24h}</span>
        <span className="mobile-nav-activity__stat-lbl">Last 24h</span>
      </div>
    );
  }

  const vitalRows = [];
  const topActive = activeUsers[0];
  if (topActive?.author) {
    const ago = formatCompactTimeAgo(topActive.lastSeen);
    vitalRows.push(
      <li
        key="active"
        className="mobile-nav-pulse-item mobile-nav-activity__vital mobile-nav-activity__vital--live"
      >
        <span className="mobile-nav-activity__dot" aria-hidden="true" />
        <span className="mobile-nav-activity__vital-text">
          <PulseAuthor item={topActive} />
          <span className="mobile-nav-activity__muted">
            {' '}active {ago || 'recently'}
          </span>
        </span>
      </li>
    );
  }

  const moodUser = activeUsers.find((u) => u.authorMoodText || u.authorMoodEmoji);
  if (moodUser) {
    const moodStr = `${moodUser.authorMoodEmoji ? `${moodUser.authorMoodEmoji} ` : ''}${
      moodUser.authorMoodText || ''
    }`.trim();
    vitalRows.push(
      <li key="mood" className="mobile-nav-pulse-item mobile-nav-activity__vital">
        <span className="mobile-nav-activity__vital-text">
          <PulseAuthor item={moodUser} />
          <span className="mobile-nav-activity__muted">:</span>{' '}
          <span className="mobile-nav-activity__mood">{moodStr}</span>
        </span>
      </li>
    );
  }

  if (newestMember) {
    vitalRows.push(
      <li key="newest" className="mobile-nav-pulse-item mobile-nav-activity__vital">
        <span className="mobile-nav-activity__vital-text">
          <span className="mobile-nav-activity__muted">Newest member: </span>
          <PulseAuthor item={newestMember} />
        </span>
      </li>
    );
  }

  const events = Array.isArray(pulse.upcomingEvents) ? pulse.upcomingEvents.slice(0, 3) : [];

  const foldToggle = (event) => {
    if (event.currentTarget.open) onFoldToggle?.(event.currentTarget);
  };

  return (
    <>
      {latest.length > 0 ? (
        <details className="mobile-nav-fold mobile-nav-fold--pulse mobile-nav-pulse" onToggle={foldToggle}>
          <summary className="mobile-nav-fold__summary">
            <span className="mobile-nav-fold__label">Recent Forum Posts</span>
            <span className="mobile-nav-fold__count">
              {latest.length === 1 ? '1 post' : `${latest.length} posts`}
            </span>
          </summary>
          <ul className="mobile-nav-pulse-list mobile-nav-fold__list">
            {latest.map((item, idx) => (
              <li key={`${item.url || item.title}-${idx}`} className="mobile-nav-pulse-item">
                <div className="mobile-nav-pulse-link">
                  <Link
                    href={toForumRelativeUrl(item.url, '/')}
                    prefetch={false}
                    className="mobile-nav-pulse-link__main"
                    onClick={onNavigate}
                  >
                    <span className="mobile-nav-pulse-link__row">
                      <span className="mobile-nav-pulse-link__title">{item.title}</span>
                      <span className="mobile-nav-pulse-link__ext" aria-hidden="true">
                        ↗
                      </span>
                    </span>
                  </Link>
                  <span className="mobile-nav-pulse-link__desc">
                    {item.section} · by <PulseAuthor item={item} />
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </details>
      ) : null}

      {hasActivityData ? (
        <details className="mobile-nav-fold mobile-nav-fold--pulse mobile-nav-pulse" onToggle={foldToggle}>
          <summary className="mobile-nav-fold__summary">
            <span className="mobile-nav-fold__label">Forum Activity</span>
            <span className="mobile-nav-fold__count">{activityBadge}</span>
          </summary>
          <div className="mobile-nav-fold__list mobile-nav-activity__body">
            {statCells.length > 0 ? (
              <ul className="mobile-nav-activity__meta-list">
                <li className="mobile-nav-pulse-item mobile-nav-activity__stats-row">
                  {statCells}
                </li>
              </ul>
            ) : null}
            {vitalRows.length > 0 ? (
              <ul className="mobile-nav-activity__vitals">{vitalRows}</ul>
            ) : null}
            {recentReplies.length > 0 ? (
              <ul className="mobile-nav-pulse-list mobile-nav-activity__replies">
                {recentReplies.map((rep, idx) => {
                  const verb = rep.kind === 'reply' ? 'replied on' : 'commented on';
                  const ago = formatCompactTimeAgo(rep.createdAt);
                  return (
                    <li key={`${rep.url || rep.postTitle}-${idx}`} className="mobile-nav-pulse-item">
                      <div className="mobile-nav-pulse-link mobile-nav-activity__reply">
                        <span className="mobile-nav-activity__reply-head">
                          <PulseAuthor item={rep} />
                          <span className="mobile-nav-activity__muted">{verb}</span>
                          {ago ? (
                            <span className="mobile-nav-activity__time">{ago}</span>
                          ) : null}
                        </span>
                        <Link
                          href={toForumRelativeUrl(rep.url, '/feed')}
                          prefetch={false}
                          className="mobile-nav-pulse-link__main"
                          onClick={onNavigate}
                        >
                          <span className="mobile-nav-pulse-link__row">
                            <span className="mobile-nav-pulse-link__title">{rep.postTitle}</span>
                            <span className="mobile-nav-pulse-link__ext" aria-hidden="true">
                              ↗
                            </span>
                          </span>
                        </Link>
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : null}
          </div>
        </details>
      ) : null}

      {events.length > 0 ? (
        <details className="mobile-nav-fold mobile-nav-fold--events mobile-nav-pulse" onToggle={foldToggle}>
          <summary className="mobile-nav-fold__summary">
            <span className="mobile-nav-fold__label">Upcoming Events</span>
            <span className="mobile-nav-fold__count">{events.length}</span>
          </summary>
          <ul className="mobile-nav-pulse-list mobile-nav-fold__list">
            {events.map((ev, idx) => {
              const dateLabel = ev.startsAt
                ? <FormattedDate timestamp={Number(ev.startsAt)} mode="eventDate" />
                : 'Upcoming';
              const rsvpLabel = ev.attendeeCount ? ` · ${ev.attendeeCount} going` : '';
              return (
                <li key={`${ev.url || ev.title}-${idx}`} className="mobile-nav-pulse-item">
                  <Link
                    href={toForumRelativeUrl(ev.url, '/events')}
                    prefetch={false}
                    className="mobile-nav-pulse-link"
                    onClick={onNavigate}
                  >
                    <span className="mobile-nav-pulse-link__row">
                      <span className="mobile-nav-pulse-link__title">{ev.title}</span>
                      <span className="mobile-nav-pulse-link__ext" aria-hidden="true">
                        ↗
                      </span>
                    </span>
                    <span className="mobile-nav-pulse-link__desc">
                      {dateLabel}
                      {rsvpLabel}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </details>
      ) : null}
    </>
  );
}
