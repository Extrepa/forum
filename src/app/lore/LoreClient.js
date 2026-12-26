'use client';

import { useMemo, useEffect, useRef, useState } from 'react';
import { getUsernameColorIndex, assignUniqueColorsForPage } from '../../lib/usernameColor';
import PostMetaBar from '../../components/PostMetaBar';
import SectionIntroCard from '../../components/SectionIntroCard';
import SectionListBar, { useSectionListLimit } from '../../components/SectionListBar';

export default function LoreClient({
  posts,
  notice,
  headerActions,
  listControls,
  sectionTitle = 'Lore',
  sectionDescription = "Errl's story and history.",
  hrefBase = '/lore',
  emptyLabel = 'No lore yet.',
}) {
  const title = useMemo(() => sectionTitle, [sectionTitle]);
  const description = useMemo(() => sectionDescription, [sectionDescription]);
  const latestPostRef = useRef(null);
  const [viewTracked, setViewTracked] = useState(false);
  const restItems = posts.slice(1);
  const {
    limit,
    setLimit,
    visibleItems: visibleRest,
    totalCount: restTotal,
    shownCount: restShown,
  } = useSectionListLimit(restItems, 10);

  // Track view only if the user scrolls to the bottom inside the scrollable preview window
  useEffect(() => {
    if (!latestPostRef.current || viewTracked || posts.length === 0) return;

    const latestPostId = posts[0].id;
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
        fetch(`/api/posts/${latestPostId}/view`, {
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
  }, [posts, viewTracked]);

  return (
    <div className="stack section-page-stack">
      <SectionIntroCard
        title={title}
        description={description}
        notifySectionKeys={hrefBase === '/nomads' ? 'nomads' : 'lore'}
        headerActions={headerActions}
      />

      <section className="card section-list-card">
        {notice ? <div className="notice">{notice}</div> : null}
        {restItems.length === 0 ? (
          <SectionListBar
            variant="top"
            label={posts.length === 1 ? 'Latest' : 'Posts'}
            shownCount={posts.length}
            totalCount={posts.length}
            listControls={listControls}
          />
        ) : null}
        <div className={`list list--tight${posts.length === 1 ? ' list--single-post' : ''}`}>
          {posts.length === 0 ? (
            <p className="muted">{emptyLabel}</p>
          ) : (
            (() => {
              // Build preferences map and assign unique colors
              const allUsernames = posts.map(p => p.author_name).filter(Boolean);
              const preferredColors = new Map();
              posts.forEach(p => {
                if (p.author_name && p.author_color_preference !== null && p.author_color_preference !== undefined) {
                  preferredColors.set(p.author_name, Number(p.author_color_preference));
                }
              });
              const usernameColorMap = assignUniqueColorsForPage(allUsernames, preferredColors);

              const latest = posts[0];
              const rest = posts.slice(1);

              const renderItem = (p, { condensed }) => {
                const preferredColor = p.author_color_preference !== null && p.author_color_preference !== undefined ? Number(p.author_color_preference) : null;
                const colorIndex = usernameColorMap.get(p.author_name) ?? getUsernameColorIndex(p.author_name, { preferredColorIndex: preferredColor });
                const statusIcons = [];
                if (p.is_pinned) statusIcons.push('📌');
                if (p.is_unread) statusIcons.push('🆕');
                const titleWithIcons = statusIcons.length > 0 
                  ? <><span style={{ marginRight: '6px' }}>{statusIcons.join(' ')}</span>{p.title || 'Untitled'}</>
                  : (p.title || 'Untitled');
                
                return (
                <a
                  key={p.id}
                  href={`${hrefBase}/${p.id}`}
                  className={`list-item ${p.is_unread ? 'thread-unread' : ''}`}
                  style={{ textDecoration: 'none', color: 'inherit', display: 'block', cursor: 'pointer' }}
                >
                  <PostMetaBar
                    title={titleWithIcons}
                    author={p.author_name}
                    authorColorIndex={colorIndex}
                    authorPreferredColorIndex={preferredColor}
                    views={p.views || 0}
                    replies={p.comment_count || 0}
                    likes={p.like_count || 0}
                    createdAt={p.created_at}
                    lastActivity={p.last_activity_at || p.created_at}
                    lastActivityLabel={p.last_activity_label || null}
                    lastActivityBy={p.last_activity_by || null}
                    titleHref={`${hrefBase}/${p.id}`}
                    showTitleLink={false}
                  />
                  {p.is_private ? (
                    <span className="muted" style={{ fontSize: 12, marginTop: '4px', display: 'block' }}>
                      Members-only
                    </span>
                  ) : null}
                  {!condensed && p.bodyHtml ? <div className="post-body post-body-scrollable" style={{ marginTop: '8px', marginBottom: '8px' }} dangerouslySetInnerHTML={{ __html: p.bodyHtml }} /> : null}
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
                      {visibleRest.map((p) => renderItem(p, { condensed: true }))}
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
