'use client';

import { useMemo, useEffect, useRef, useState } from 'react';
import { getUsernameColorIndex, assignUniqueColorsForPage } from '../../lib/usernameColor';
import PostMetaBar from '../../components/PostMetaBar';
import SectionNotifyBell from '../../components/SectionNotifyBell';

export default function LoreClient({
  posts,
  notice,
  headerActions,
  sectionTitle = 'Lore',
  sectionDescription = "Errl's story and history.",
  hrefBase = '/lore',
  emptyLabel = 'No lore yet.',
}) {
  const title = useMemo(() => sectionTitle, [sectionTitle]);
  const description = useMemo(() => sectionDescription, [sectionDescription]);
  const latestPostRef = useRef(null);
  const [viewTracked, setViewTracked] = useState(false);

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
    <div className="stack">
      <section className="card">
        <div className="section-intro">
          <div className="section-intro__meta">
            <div className="section-intro__title-row">
              <h2 className="section-title section-intro__title">{title}</h2>
              <SectionNotifyBell sectionKeys={hrefBase === '/nomads' ? 'nomads' : 'lore'} label={title} />
            </div>
            <p className="section-intro__desc">{description}</p>
          </div>
          {headerActions ? (
            <div className="section-intro__actions">{headerActions}</div>
          ) : null}
        </div>
      </section>

      <section className="card">
        {notice ? <div className="notice">{notice}</div> : null}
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
                      <div className="list-divider" />
                      <h3 className="section-title" style={{ marginTop: 0 }}>More</h3>
                      {rest.map((p) => renderItem(p, { condensed: true }))}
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
