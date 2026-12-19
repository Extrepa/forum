'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';

const SORT_OPTIONS = [
  { id: 'recent', label: 'Recent', desc: 'Latest activity first' },
  { id: 'hot', label: 'Hot', desc: 'Active discussions' },
  { id: 'top', label: 'Top', desc: 'Most liked & discussed' },
];

export default function FeedSortMenu({ sortMode = 'recent' }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);

  const active = SORT_OPTIONS.find((opt) => opt.id === sortMode) || SORT_OPTIONS[0];

  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <div className={`feed-sort-menu${open ? ' is-open' : ''}`} ref={wrapRef}>
      <button
        type="button"
        className="feed-sort-menu__trigger"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={`Sort feed: ${active.label}`}
      >
        <span className="feed-sort-menu__prefix">Sort:</span>
        <span className="feed-sort-menu__current">{active.label}</span>
        <span className="feed-sort-menu__caret" aria-hidden="true">{open ? '▴' : '▾'}</span>
      </button>

      {open ? (
        <div className="feed-sort-menu__popover" role="menu" aria-label="Sort feed options">
          {SORT_OPTIONS.map((opt) => {
            const isActive = opt.id === active.id;
            return (
              <Link
                key={opt.id}
                href={`/feed?sort=${opt.id}`}
                prefetch={false}
                role="menuitemradio"
                aria-checked={isActive}
                className={`feed-sort-menu__item${isActive ? ' is-active' : ''}`}
                onClick={() => setOpen(false)}
              >
                <span className="feed-sort-menu__item-label">{opt.label}</span>
                <span className="feed-sort-menu__item-desc">{opt.desc}</span>
              </Link>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
