'use client';

import Image from 'next/image';
import { getUsernameColorIndex, assignUniqueColorsForPage } from '../../lib/usernameColor';
import { useUiPrefs } from '../../components/UiPrefsProvider';
import { getForumStrings } from '../../lib/forum-texts';
import PostMetaBar from '../../components/PostMetaBar';
import SectionIntroCard from '../../components/SectionIntroCard';
import SectionListBar, { useSectionListLimit } from '../../components/SectionListBar';

export default function TimelineClient({ updates, notice, basePath = '/timeline', headerActions, listControls }) {
  const { loreEnabled } = useUiPrefs();
  const strings = getForumStrings({ useLore: loreEnabled });
  const restItems = updates.slice(1);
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
        title={strings.cards.announcements.title}
        description={strings.cards.announcements.description}
        notifySectionKeys="announcements"
        headerActions={headerActions}
      />

      <section className="card section-list-card">
        {notice ? <div className="notice">{notice}</div> : null}
        {restItems.length === 0 ? (
          <SectionListBar
            variant="top"
            label={updates.length === 1 ? 'Latest' : 'Posts'}
            shownCount={updates.length}
            totalCount={updates.length}
            listControls={listControls}
          />
        ) : null}
        <div className={`list list--tight${updates.length === 1 ? ' list--single-post' : ''}`}>
          {updates.length === 0 ? (
            <p className="muted">{strings.cards.announcements.empty}</p>
          ) : (
            (() => {
              // Build preferences map and assign unique colors
              const allUsernames = updates.map(u => u.author_name).filter(Boolean);
              const preferredColors = new Map();
              updates.forEach(u => {
                if (u.author_name && u.author_color_preference !== null && u.author_color_preference !== undefined) {
                  preferredColors.set(u.author_name, Number(u.author_color_preference));
                }
              });
              const usernameColorMap = assignUniqueColorsForPage(allUsernames, preferredColors);

              const latest = updates[0];
              const rest = updates.slice(1);

              const renderItem = (row, { condensed }) => {
                const preferredColor = row.author_color_preference !== null && row.author_color_preference !== undefined ? Number(row.author_color_preference) : null;
                const colorIndex = usernameColorMap.get(row.author_name) ?? getUsernameColorIndex(row.author_name, { preferredColorIndex: preferredColor });
                const statusIcons = [];
                if (row.is_pinned) statusIcons.push('📌');
                if (row.is_unread) statusIcons.push('🆕');
                const titleWithIcons = statusIcons.length > 0 
                  ? <><span style={{ marginRight: '6px' }}>{statusIcons.join(' ')}</span>{row.title || 'Update'}</>
                  : (row.title || 'Update');

                return (
                  <a
                    key={row.id}
                    href={`${basePath}/${row.id}`}
                    className={`list-item ${row.is_unread ? 'thread-unread' : ''}`}
                    style={{ textDecoration: 'none', color: 'inherit', display: 'block', cursor: 'pointer' }}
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
                      titleHref={`${basePath}/${row.id}`}
                      showTitleLink={false}
                    />
                    {row.image_key && (!condensed || row.is_pinned) ? (
                      <Image
                        src={`/api/media/${row.image_key}`}
                        alt=""
                        className="post-image"
                        width={1200}
                        height={800}
                        loading="lazy"
                        unoptimized
                        style={{ marginTop: '8px' }}
                      />
                    ) : null}
                    {!condensed ? <div className="post-body post-body-scrollable" style={{ marginTop: '8px', marginBottom: '8px' }} dangerouslySetInnerHTML={{ __html: row.bodyHtml }} /> : null}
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
