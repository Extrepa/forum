'use client';

import { useMemo, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Username from '../../components/Username';
import { getUsernameColorIndex } from '../../lib/usernameColor';
import { formatDateTime } from '../../lib/dates';

const FILTER_BUCKETS = [
  { key: 'all', label: 'All' },
  { key: 'posts', label: 'Posts', types: new Set(['thread', 'announcement', 'art', 'bugs', 'rant', 'nostalgia', 'lore', 'memories', 'nomads', 'about']) },
  { key: 'events', label: 'Events', types: new Set(['event']) },
  { key: 'music', label: 'Music', types: new Set(['music']) },
  { key: 'projects', label: 'Projects', types: new Set(['project']) },
  { key: 'devlog', label: 'Dev Logs', types: new Set(['devlog']) },
  { key: 'replies', label: 'Replies', types: new Set(['reply']) },
  { key: 'users', label: 'Users', types: new Set(['user']) },
];

export default function SearchClient({ query: initialQuery, results }) {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState(initialQuery || '');
  const [activeBucket, setActiveBucket] = useState('all');
  const [sortBy, setSortBy] = useState('relevance'); // relevance | newest

  const handleSearch = (e) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      setActiveBucket('all');
      router.push(`/search?q=${encodeURIComponent(searchQuery.trim())}`);
    }
  };

  const bucketCounts = useMemo(() => {
    const counts = { all: results.length };
    for (const bucket of FILTER_BUCKETS) {
      if (bucket.key === 'all') continue;
      counts[bucket.key] = results.filter((r) => bucket.types.has(r.type)).length;
    }
    return counts;
  }, [results]);

  const filteredResults = useMemo(() => {
    const bucket = FILTER_BUCKETS.find((b) => b.key === activeBucket);
    const list =
      !bucket || bucket.key === 'all'
        ? [...results]
        : results.filter((r) => bucket.types.has(r.type));
    if (sortBy === 'newest') {
      list.sort((a, b) => Number(b.created_at || 0) - Number(a.created_at || 0));
    }
    return list;
  }, [results, activeBucket, sortBy]);

  const getTypeLabel = (type) => {
    const labels = {
      thread: 'General Post',
      announcement: 'Announcement',
      event: 'Event',
      music: 'Music',
      project: 'Project',
      devlog: 'Dev Log',
      reply: 'Reply',
      user: 'User',
      art: 'Art',
      bugs: 'Bug Report',
      rant: 'Rant',
      nostalgia: 'Nostalgia',
      lore: 'Lore',
      memories: 'Memories',
    };
    return labels[type] || type;
  };

  const truncateText = (text, maxLength = 150) => {
    if (!text) return '';
    const plainText = typeof text === 'string'
      ? text.replace(/<[^>]*>/g, '').trim()
      : String(text).trim();
    if (plainText.length <= maxLength) return plainText;
    return plainText.substring(0, maxLength) + '...';
  };

  return (
    <div className="stack search-page">
      <section className="card">
        <h2 className="section-title">Search</h2>
        <form onSubmit={handleSearch} className="search-page-form">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search posts, threads, events, music, projects, users..."
            className="search-page-input"
          />
          <button type="submit" className="search-page-button">Search</button>
        </form>
      </section>

      {initialQuery && (
        <section className="card">
          <div className="search-results-topbar">
            <h3 className="section-title" style={{ marginBottom: 0, borderBottom: 'none' }}>
              {filteredResults.length > 0
                ? `${filteredResults.length} result${filteredResults.length === 1 ? '' : 's'} for "${initialQuery}"`
                : `No results found for "${initialQuery}"`
              }
            </h3>
            {results.length > 1 && (
              <div className="search-sort-group" role="group" aria-label="Sort search results">
                <button
                  type="button"
                  className={`feed-sort-tab${sortBy === 'relevance' ? ' is-active' : ''}`}
                  onClick={() => setSortBy('relevance')}
                >
                  Best Match
                </button>
                <button
                  type="button"
                  className={`feed-sort-tab${sortBy === 'newest' ? ' is-active' : ''}`}
                  onClick={() => setSortBy('newest')}
                >
                  Newest
                </button>
              </div>
            )}
          </div>

          {results.length > 0 && (
            <div className="search-filter-tabs" role="tablist" aria-label="Filter search results by type">
              {FILTER_BUCKETS.map((bucket) => {
                const count = bucketCounts[bucket.key] || 0;
                if (bucket.key !== 'all' && count === 0) return null;
                return (
                  <button
                    key={bucket.key}
                    type="button"
                    role="tab"
                    aria-selected={activeBucket === bucket.key}
                    className={`search-filter-tab${activeBucket === bucket.key ? ' is-active' : ''}`}
                    onClick={() => setActiveBucket(bucket.key)}
                  >
                    <span>{bucket.label}</span>
                    <span className="search-filter-tab__count">{count}</span>
                  </button>
                );
              })}
            </div>
          )}

          {filteredResults.length > 0 && (
            <div className="list">
              {filteredResults.map((result) => {
                const preferredColorRaw = result?.author_color_preference;
                const preferredColorIndex =
                  preferredColorRaw === null || preferredColorRaw === undefined
                    ? null
                    : Number(preferredColorRaw);
                const colorIndex = getUsernameColorIndex(result.author_name, {
                  preferredColorIndex: Number.isFinite(preferredColorIndex) ? preferredColorIndex : null,
                });

                return (
                  <div key={`${result.type}-${result.id}`} className="list-item">
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'flex-start',
                        marginBottom: '8px',
                      }}
                    >
                      <div>
                        <h3>
                          <Link href={result.url} style={{ color: 'inherit', textDecoration: 'none' }}>
                            {result.title || result.thread_title || 'Untitled'}
                          </Link>
                        </h3>
                        <span className="muted" style={{ fontSize: '14px' }}>
                          {getTypeLabel(result.type)}
                          {result.type === 'reply' && result.thread_title && ` in "${result.thread_title}"`}
                        </span>
                      </div>
                    </div>
                    {result.image_key && (
                      <Image
                        src={`/api/media/${result.image_key}`}
                        alt=""
                        className="post-image"
                        width={1200}
                        height={800}
                        loading="lazy"
                        unoptimized
                        style={{ maxHeight: '200px', width: 'auto', marginBottom: '8px' }}
                      />
                    )}
                    {(result.bodyHtml || result.detailsHtml || result.descriptionHtml) && (
                      <div
                        className="post-body"
                        style={{ marginBottom: '8px' }}
                        dangerouslySetInnerHTML={{
                          __html: result.bodyHtml || result.detailsHtml || result.descriptionHtml,
                        }}
                      />
                    )}
                    {result.body && !result.bodyHtml && (
                      <p className="muted" style={{ marginBottom: '8px' }}>
                        {truncateText(result.body)}
                      </p>
                    )}
                    <div
                      className="list-meta"
                      style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
                    >
                      <span>
                        <Username
                          name={result.author_name}
                          colorIndex={colorIndex}
                          preferredColorIndex={Number.isFinite(preferredColorIndex) ? preferredColorIndex : null}
                        />
                      </span>
                      <span>
                        <span suppressHydrationWarning>{formatDateTime(result.created_at)}</span>
                        {result.reply_count !== undefined &&
                          ` · ${result.reply_count} ${result.reply_count === 1 ? 'reply' : 'replies'}`}
                        {result.status && (
                          <span className={`status-badge status-${result.status}`} style={{ marginLeft: '8px' }}>
                            {result.status}
                          </span>
                        )}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
