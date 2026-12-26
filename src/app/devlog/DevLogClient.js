'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { getUsernameColorIndex, assignUniqueColorsForPage } from '../../lib/usernameColor';
import PostMetaBar from '../../components/PostMetaBar';
import SectionIntroCard from '../../components/SectionIntroCard';
import SectionListBar, { useSectionListLimit } from '../../components/SectionListBar';

export default function DevLogClient({ logs, notice, headerActions, listControls }) {
  const router = useRouter();
  const latestPostRef = useRef(null);
  const [viewTracked, setViewTracked] = useState(false);
  const restItems = logs.slice(1);
  const {
    limit,
    setLimit,
    visibleItems: visibleRest,
    totalCount: restTotal,
    shownCount: restShown,
  } = useSectionListLimit(restItems, 10);

  const navigateToLog = (event, href) => {
    if (event?.target?.closest && event.target.closest('a')) {
      return;
    }
    router.push(href);
  };

  // Track view only if the user scrolls to the bottom inside the scrollable preview window
  useEffect(() => {
    if (!latestPostRef.current || viewTracked || logs.length === 0) return;

    const latestPostId = logs[0].id;
    const postBodyElement = latestPostRef.current.querySelector('.post-body-scrollable');
    if (!postBodyElement) return;

    const checkPreviewScroll = () => {
      if (viewTracked) return;
      const isScrollable = postBodyElement.scrollHeight > postBodyElement.clientHeight + 24;
      if (!isScrollable) return;
      const reachedBottom =
        postBodyElement.scrollTop > 0 &&
        postBodyElement.scrollTop + postBodyElement.clientHeight >= postBodyElement.scrollHeight - 32;

      if (reachedBottom) {
        fetch(`/api/devlog/${latestPostId}/view`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' }
        }).catch(() => {
          // Silently fail if view tracking fails
        });
        setViewTracked(true);
      }
    };

    postBodyElement.addEventListener('scroll', checkPreviewScroll, { passive: true });
    return () => {
      postBodyElement.removeEventListener('scroll', checkPreviewScroll);
    };
  }, [logs, viewTracked]);

  return (
    <div className="stack section-page-stack">
      <SectionIntroCard
        title="Development"
        description="Updates, notes, and builds in progress."
        notifySectionKeys="devlog"
        headerActions={headerActions}
      />

      <section className="card section-list-card">
        {notice ? <div className="notice">{notice}</div> : null}
        {restItems.length === 0 ? (
          <SectionListBar
            variant="top"
            label={logs.length === 1 ? 'Latest' : 'Posts'}
            shownCount={logs.length}
            totalCount={logs.length}
            listControls={listControls}
          />
        ) : null}
        <div className={`list list--tight${logs.length === 1 ? ' list--single-post' : ''}`}>
          {logs.length === 0 ? (
            <p className="muted">No Development posts yet.</p>
          ) : (
            (() => {
              // Build preferences map and assign unique colors
              const allUsernames = logs.map(l => l.author_name).filter(Boolean);
              const preferredColors = new Map();
              logs.forEach(l => {
                if (l.author_name && l.author_color_preference !== null && l.author_color_preference !== undefined) {
                  preferredColors.set(l.author_name, Number(l.author_color_preference));
                }
              });
              const usernameColorMap = assignUniqueColorsForPage(allUsernames, preferredColors);

              const latest = logs[0];
              const rest = logs.slice(1);

              const renderItem = (row, { condensed }) => {
                const href = `/devlog/${row.id}`;
                const preferredColor = row.author_color_preference !== null && row.author_color_preference !== undefined ? Number(row.author_color_preference) : null;
                const colorIndex = usernameColorMap.get(row.author_name) ?? getUsernameColorIndex(row.author_name, { preferredColorIndex: preferredColor });
                const statusIcons = [];
                if (row.is_pinned) statusIcons.push('📌');
                if (row.is_unread) statusIcons.push('🆕');
                const titleWithIcons = statusIcons.length > 0 
                  ? <><span style={{ marginRight: '6px' }}>{statusIcons.join(' ')}</span>{row.title}</>
                  : row.title;

                return (
                  <a
                    key={row.id}
                    href={href}
                    className={`list-item ${row.is_unread ? 'thread-unread' : ''}`}
                    style={{ textDecoration: 'none', color: 'inherit', display: 'block', cursor: 'pointer' }}
                    onClick={(e) => navigateToLog(e, href)}
                  >
                    <PostMetaBar
                      title={titleWithIcons}
                      author={row.author_name}
                      authorColorIndex={colorIndex}
                      authorPreferredColorIndex={preferredColor}
                      views={row.views || 0}
                      replies={row.comment_count || 0}
                      likes={row.like_count || 0}
                      createdAt={row.created_at}
                      lastActivity={row.last_activity_at || row.created_at}
                      lastActivityLabel={row.last_activity_label || null}
                      lastActivityBy={row.last_activity_by || null}
                      titleHref={href}
                      showTitleLink={false}
                    />
                    {row.is_locked ? (
                      <span className="muted" style={{ fontSize: '12px', marginTop: '4px', display: 'block' }}>
                        Comments locked
                      </span>
                    ) : null}
                    {row.image_key && (!condensed || row.is_pinned) ? (
                      <Image
                        src={`/api/media/${row.image_key}`}
                        alt=""
                        className="post-image"
                        width={1200}
                        height={800}
                        loading="lazy"
                        unoptimized
                        style={{ marginTop: '8px', marginBottom: '8px' }}
                      />
                    ) : null}
                    {!condensed ? (
                      <div className="post-body post-body-scrollable" style={{ marginTop: '8px', marginBottom: '8px' }} dangerouslySetInnerHTML={{ __html: row.bodyHtml }} suppressHydrationWarning />
                    ) : null}
                  </a>
                );
              };

              return (
                <>
                  <div ref={latestPostRef}>
                    {renderItem(latest, { condensed: false })}
                  </div>
                  {rest.length ? (
                    <>
                      <SectionListBar
                        variant="more"
                        label="More"
                        shownCount={restShown}
                        totalCount={restTotal}
                        limit={limit}
                        onLimitChange={setLimit}
                        listControls={listControls}
                      />
                      {visibleRest.map((row) => renderItem(row, { condensed: true }))}
                    </>
                  ) : null}
                </>
              );
            })()
          )}
        </div>
      </section>
    </div>
  );
}
