'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Username from './Username';
import SectionNotifyBell from './SectionNotifyBell';
import { getUsernameColorIndex } from '../lib/usernameColor';

export default function HomeSectionCard({
  title,
  description,
  count,
  recentActivities,
  recentActivity,
  href,
  sectionKeys = [],
  showNotifyBell = false,
  usernameColorMap,
  compactMode = false,
  isExpanded = false,
  onToggle
}) {
  const router = useRouter();
  const countLabel = `${count} ${count === 1 ? 'post' : 'posts'}`; /* for non-compact / a11y */
  const listItems = Array.isArray(recentActivities) ? recentActivities.filter(Boolean) : [];
  const combined = recentActivity ? [recentActivity, ...listItems] : listItems;
  const sorted = [...combined].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  const seenHref = new Set();
  const recentItems = sorted.filter((item) => {
    const key = item.href || '';
    if (seenHref.has(key)) return false;
    seenHref.add(key);
    return true;
  }).slice(0, 3);
  const nowTs = Date.now();
  const latestActivityTs = Number(recentItems[0]?.createdAt || recentActivity?.createdAt || 0);
  const hasRecentInLast24h = Number.isFinite(latestActivityTs) && latestActivityTs > 0 && (nowTs - latestActivityTs) <= (24 * 60 * 60 * 1000);
  const hasBell = showNotifyBell && Array.isArray(sectionKeys) && sectionKeys.length > 0;

  const renderActivityDescription = (activity) => (
    activity.type === 'reply' || activity.type === 'comment' ? (
      <>
        <Username
          name={activity.activityAuthor}
          href={null}
          colorIndex={usernameColorMap?.get(activity.activityAuthor) ?? getUsernameColorIndex(activity.activityAuthor, { preferredColorIndex: activity.activityAuthorColorPreference })}
          preferredColorIndex={activity.activityAuthorColorPreference}
        />
        {activity.type === 'comment' ? ' commented on ' : ' replied to '}
        <span className="home-section-card__recent-title">{activity.postTitle}</span>
        {' by '}
        <Username
          name={activity.postAuthor}
          href={null}
          colorIndex={usernameColorMap?.get(activity.postAuthor) ?? getUsernameColorIndex(activity.postAuthor, { preferredColorIndex: activity.postAuthorColorPreference })}
          preferredColorIndex={activity.postAuthorColorPreference}
        />
      </>
    ) : (
      <>
        <Username
          name={activity.postAuthor || activity.author}
          href={null}
          colorIndex={usernameColorMap?.get(activity.postAuthor || activity.author) ?? getUsernameColorIndex(activity.postAuthor || activity.author, { preferredColorIndex: activity.postAuthorColorPreference || activity.authorColorPreference })}
          preferredColorIndex={activity.postAuthorColorPreference || activity.authorColorPreference}
        />
        {' posted '}
        <span className="home-section-card__recent-title">{activity.postTitle || activity.title}</span>
      </>
    )
  );

  if (compactMode) {
    return (
      <article className={`list-item home-section-card home-section-card--compact${isExpanded ? ' is-expanded' : ''}`}>
        <div className="home-section-card__top home-section-card__top--with-bell">
          <button
            type="button"
            className="home-section-card__toggle"
            onClick={onToggle}
            aria-expanded={isExpanded}
            aria-label={`${isExpanded ? 'Collapse' : 'Expand'} ${title}`}
          >
            <span className="home-section-card__title-wrap">
              <span className="home-section-card__headline">
                <span className="home-section-card__title">{title}</span>
                <span className="home-section-card__headline-sep" aria-hidden="true"> - </span>
                <span className="home-section-card__headline-description">{description}</span>
              </span>
            </span>
            <span className="home-section-card__count-wrap">
              <span className="section-card-count" suppressHydrationWarning title={countLabel}>
                {countLabel}
                {hasRecentInLast24h ? (
                  <span className="section-card-recent-badge" title="Activity in last 24 hours">
                    {' '}
                    <span className="section-card-recent-badge__label">24h</span>
                    <span className="home-section-card__status-dot is-recent" aria-hidden="true" />
                  </span>
                ) : null}
              </span>
              <span className="home-section-card__chevron" aria-hidden="true">{isExpanded ? '-' : '+'}</span>
            </span>
          </button>
          {hasBell ? (
            <SectionNotifyBell
              sectionKeys={sectionKeys}
              label={title}
              size="sm"
              stopPropagation
              className="home-section-card__bell"
            />
          ) : null}
        </div>

        {isExpanded && (
          <div className="home-section-card__details">
            <div className={`home-section-card__details-head${recentItems.length === 0 ? ' is-empty' : ''}`}>
              {recentItems.length > 0 ? (
                <span className="home-section-card__status-text">Latest drip:</span>
              ) : (
                <span className="section-card-empty-cta">The goo is quiet here - head in and post something.</span>
              )}
              <Link href={href} prefetch={false} className="home-section-card__section-link">
                Open section
              </Link>
            </div>
            {recentItems.length > 0 ? (
              <ul className="home-section-card__recent-list">
                {recentItems.slice(0, 3).map((item, idx) => (
                  <li key={`${item.href}-${idx}`} className="home-section-card__recent-item">
                    <Link href={item.href} prefetch={false} className="home-section-card__recent-link" suppressHydrationWarning>
                      {renderActivityDescription(item)} · <span suppressHydrationWarning>{item.timeAgo || 'just now'}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        )}
      </article>
    );
  }

  if (!recentActivity) {
    return (
      <div
        className="list-item home-section-card home-section-card--empty"
        style={{ textDecoration: 'none', color: 'inherit', display: 'block', cursor: 'pointer' }}
        role="link"
        tabIndex={0}
        onClick={(event) => {
          if (event.target?.closest?.('a, button')) return;
          router.push(href);
        }}
        onKeyDown={(event) => {
          if (event.target?.closest?.('a, button')) return;
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            router.push(href);
          }
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px', flexWrap: 'wrap' }}>
          <strong>{title}</strong>
          <span className="home-section-card__count-wrap">
            <span className="section-card-count" suppressHydrationWarning>{countLabel}</span>
            {hasBell ? (
              <SectionNotifyBell sectionKeys={sectionKeys} label={title} size="sm" stopPropagation />
            ) : null}
          </span>
        </div>
        <div className="list-meta">{description}</div>
        <p className="section-card-empty-cta" aria-hidden="true">
          The goo is quiet here - head in and post something.
        </p>
      </div>
    );
  }

  return (
    <div
      className="list-item home-section-card home-section-card--full"
      style={{ textDecoration: 'none', color: 'inherit', display: 'block', cursor: 'pointer' }}
      role="link"
      tabIndex={0}
      onClick={(event) => {
        if (event.target?.closest?.('a, button')) return;
        router.push(href);
      }}
      onKeyDown={(event) => {
        if (event.target?.closest?.('a, button')) return;
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          router.push(href);
        }
      }}
    >
      <div className="home-section-card__top">
        <span className="home-section-card__title-wrap">
          <span className="home-section-card__headline">
            <span className="home-section-card__title">{title}</span>
            <span className="home-section-card__headline-sep" aria-hidden="true"> - </span>
            <span className="home-section-card__headline-description">{description}</span>
          </span>
        </span>
        <span className="home-section-card__count-wrap">
          <span className="section-card-count" suppressHydrationWarning title={countLabel}>{countLabel}</span>
          {hasBell ? (
            <SectionNotifyBell sectionKeys={sectionKeys} label={title} size="sm" stopPropagation />
          ) : null}
        </span>
      </div>
      <div className="home-section-card__details">
        <div className={`home-section-card__details-head${recentItems.length === 0 ? ' is-empty' : ''}`}>
          {recentItems.length > 0 ? (
            <span className="home-section-card__status-text">Latest drip:</span>
          ) : (
            <span className="section-card-empty-cta">The goo is quiet here - head in and post something.</span>
          )}
        </div>
        {recentItems.length > 0 ? (
          <ul className="home-section-card__recent-list">
            {recentItems.map((item, idx) => (
              <li key={`${item.href}-${idx}`} className="home-section-card__recent-item">
                <Link href={item.href} prefetch={false} className="home-section-card__recent-link" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()} suppressHydrationWarning>
                  {renderActivityDescription(item)} · <span suppressHydrationWarning>{item.timeAgo || 'just now'}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </div>
  );
}
