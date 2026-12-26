'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';

const LIMIT_OPTIONS = [
  { id: '10', label: '10 posts' },
  { id: '20', label: '20 posts' },
  { id: '40', label: '40 posts' },
  { id: 'all', label: 'All' },
];

export default function FeedLimitMenu({
  shownCount = 0,
  totalCount = 0,
  limitParam = '20',
  sortMode = 'recent',
  basePath = '/feed',
}) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState(null);
  const triggerRef = useRef(null);
  const popoverRef = useRef(null);

  const buildHref = (id) => {
    const params = new URLSearchParams();
    if (sortMode && sortMode !== 'recent') params.set('sort', sortMode);
    if (id && id !== '20') params.set('limit', id);
    const qs = params.toString();
    return qs ? `${basePath}?${qs}` : basePath;
  };

  const updateCoords = () => {
    const btn = triggerRef.current;
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const menuWidth = 148;
    const left = Math.max(10, Math.min(window.innerWidth - menuWidth - 10, rect.left));
    const top = Math.min(window.innerHeight - 170, rect.bottom + 6);
    setCoords({ top, left, width: menuWidth });
  };

  useEffect(() => {
    if (!open) return undefined;
    updateCoords();

    const onPointerDown = (e) => {
      if (triggerRef.current?.contains(e.target)) return;
      if (popoverRef.current?.contains(e.target)) return;
      setOpen(false);
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const onScrollOrResize = () => updateCoords();

    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('scroll', onScrollOrResize, { passive: true, capture: true });
    window.addEventListener('resize', onScrollOrResize, { passive: true });
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('scroll', onScrollOrResize, true);
      window.removeEventListener('resize', onScrollOrResize);
    };
  }, [open]);

  const countLabel =
    totalCount > shownCount ? `${shownCount} of ${totalCount}` : `${shownCount}`;

  return (
    <div className={`feed-limit-menu${open ? ' is-open' : ''}`}>
      <button
        ref={triggerRef}
        type="button"
        className="feed-limit-menu__trigger"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={`Latest posts shown: ${countLabel}. Click to change how many posts are shown.`}
        title="Show more or fewer posts"
      >
        <span className="feed-limit-menu__label">Latest</span>
        <span className="feed-limit-menu__sep" aria-hidden="true">·</span>
        <span className="feed-limit-menu__count">{countLabel}</span>
        <span className="feed-sort-menu__caret" aria-hidden="true">{open ? '▴' : '▾'}</span>
      </button>

      {open && coords && typeof document !== 'undefined'
        ? createPortal(
            <div
              ref={popoverRef}
              className="feed-sort-menu__popover"
              role="menu"
              aria-label="Number of posts to show"
              style={{
                position: 'fixed',
                top: `${coords.top}px`,
                left: `${coords.left}px`,
                width: `${coords.width}px`,
              }}
            >
              {LIMIT_OPTIONS.map((opt) => {
                const isActive = opt.id === String(limitParam || '20');
                const label = opt.id === 'all' && totalCount > 0 ? `All (${totalCount})` : opt.label;
                return (
                  <Link
                    key={opt.id}
                    href={buildHref(opt.id)}
                    prefetch={false}
                    role="menuitemradio"
                    aria-checked={isActive}
                    className={`feed-sort-menu__item${isActive ? ' is-active' : ''}`}
                    onClick={() => setOpen(false)}
                  >
                    <span className="feed-sort-menu__item-label">{label}</span>
                  </Link>
                );
              })}
            </div>,
            document.body
          )
        : null}
    </div>
  );
}
