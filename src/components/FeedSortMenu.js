'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';

const SORT_OPTIONS = [
  { id: 'recent', label: 'Recent', desc: 'Latest activity first' },
  { id: 'hot', label: 'Hot', desc: 'Active discussions' },
  { id: 'top', label: 'Top', desc: 'Most liked & discussed' },
];

export default function FeedSortMenu({ sortMode = 'recent', basePath = '/feed', limitParam = null, label = 'Sort' }) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState(null);
  const triggerRef = useRef(null);
  const popoverRef = useRef(null);

  const active = SORT_OPTIONS.find((opt) => opt.id === sortMode) || SORT_OPTIONS[0];
  const buildHref = (id) => {
    const [pathOnly, existingQs] = String(basePath).split('?');
    const params = new URLSearchParams(existingQs || '');
    params.set('sort', id);
    if (limitParam && limitParam !== '20') {
      params.set('limit', String(limitParam));
    } else if (limitParam === '20') {
      params.delete('limit');
    }
    return `${pathOnly}?${params.toString()}`;
  };

  const updateCoords = () => {
    const btn = triggerRef.current;
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const menuWidth = 192;
    const left = Math.max(10, Math.min(window.innerWidth - menuWidth - 10, rect.right - menuWidth));
    const top = Math.min(window.innerHeight - 160, rect.bottom + 6);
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

  return (
    <div className={`feed-sort-menu${open ? ' is-open' : ''}`}>
      <button
        ref={triggerRef}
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

      {open && coords && typeof document !== 'undefined'
        ? createPortal(
            <div
              ref={popoverRef}
              className="feed-sort-menu__popover"
              role="menu"
              aria-label="Sort feed options"
              style={{
                position: 'fixed',
                top: `${coords.top}px`,
                left: `${coords.left}px`,
                width: `${coords.width}px`,
              }}
            >
              {SORT_OPTIONS.map((opt) => {
                const isActive = opt.id === active.id;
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
                    <span className="feed-sort-menu__item-label">{opt.label}</span>
                    <span className="feed-sort-menu__item-desc">{opt.desc}</span>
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
