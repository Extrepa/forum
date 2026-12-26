'use client';

import { useMemo } from 'react';
import Image from 'next/image';
import { getUsernameColorIndex, assignUniqueColorsForPage } from '../../lib/usernameColor';
import PostMetaBar from '../../components/PostMetaBar';
import SectionIntroCard from '../../components/SectionIntroCard';
import SectionListBar, { useSectionListLimit } from '../../components/SectionListBar';

export default function ArtNostalgiaClient({ posts, notice, headerActions, listControls }) {
  const title = useMemo(() => 'Art & Nostalgia', []);
  const description = useMemo(() => 'Image-only posts and memories from the 2000s, childhood, and everything in between.', []);
  const restItems = posts.slice(1);
  const {
    limit,
    setLimit,
    visibleItems: visibleRest,
    totalCount: restTotal,
    shownCount: restShown,
  } = useSectionListLimit(restItems, 10);

  return (
    <div className="stack section-page-stack">
      <SectionIntroCard
        title={title}
        description={description}
        notifySectionKeys={['art', 'nostalgia']}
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
            <p className="muted">No posts yet.</p>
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
                
                return (
                  <a
                    key={p.id}
                    href={`/${p.type}/${p.id}`}
                    className="list-item"
                    style={{ textDecoration: 'none', color: 'inherit', display: 'block', cursor: 'pointer' }}
                  >
                    <PostMetaBar
                      title={p.title || 'Untitled'}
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
                      titleHref={`/${p.type}/${p.id}`}
                      showTitleLink={false}
                    />
                    <span className="muted" style={{ fontSize: 12, marginTop: '4px', display: 'block' }}>
                      {p.type === 'art' ? 'Art' : 'Nostalgia'}
                      {p.is_private ? ' · Members-only' : ''}
                    </span>
                    {p.image_key && (!condensed || p.is_pinned) ? (
                    <Image
                      src={`/api/media/${p.image_key}`}
                      alt=""
                      className="post-image"
                      width={1200}
                      height={800}
                      loading="lazy"
                      unoptimized
                      style={{ marginTop: '8px' }}
                    />
                    ) : null}
                    {!condensed && p.bodyHtml ? <div className="post-body post-body-scrollable" style={{ marginTop: '8px', marginBottom: '8px' }} dangerouslySetInnerHTML={{ __html: p.bodyHtml }} /> : null}
                  </a>
                );
              };

              return (
                <>
                  {renderItem(latest, { condensed: false })}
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
