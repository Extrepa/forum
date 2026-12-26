'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

export function useSectionListLimit(items, defaultLimit = 10) {
  const [limit, setLimit] = useState(String(defaultLimit));
  const list = useMemo(() => (Array.isArray(items) ? items : []), [items]);
  const totalCount = list.length;
  const numericLimit = limit === 'all' ? totalCount : Number(limit) || defaultLimit;
  const shownCount = Math.min(totalCount, numericLimit);
  const visibleItems = useMemo(
    () => (limit === 'all' ? list : list.slice(0, numericLimit)),
    [list, limit, numericLimit]
  );

  return {
    limit,
    setLimit,
    visibleItems,
    totalCount,
    shownCount,
  };
}

export default function SectionListBar({
  label = 'More',
  shownCount = 0,
  totalCount = 0,
  limit = '10',
  onLimitChange = null,
  listControls = null,
  variant = 'more',
}) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState(null);
  const triggerRef = useRef(null);
  const popoverRef = useRef(null);

  const countLabel =
    totalCount > shownCount ? `${shownCount} of ${totalCount}` : `${shownCount}`;
  const canPickLimit = typeof onLimitChange === 'function' && totalCount > 5;

  const limitOptions = useMemo(() => {
    if (!canPickLimit) return [];
    const presets = [5, 10, 20]
      .filter((n) => n < totalCount)
      .map((n) => ({ id: String(n), label: `${n} posts` }));
    presets.push({ id: 'all', label: `All (${totalCount})` });
    return presets;
  }, [canPickLimit, totalCount]);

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

  return (
    <div className={`feed-list-toolbar section-list-toolbar section-list-toolbar--${variant}`}>
      {canPickLimit ? (
        <div className={`feed-limit-menu${open ? ' is-open' : ''}`}>
          <button
            ref={triggerRef}
            type="button"
            className="feed-limit-menu__trigger"
            onClick={() => setOpen((prev) => !prev)}
            aria-expanded={open}
            aria-haspopup="menu"
            aria-label={`${label} posts shown: ${countLabel}. Click to change how many posts are shown.`}
            title="Show more or fewer posts"
          >
            <span className="feed-limit-menu__label">{label}</span>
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
                  {limitOptions.map((opt) => {
                    const isActive = opt.id === String(limit);
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        role="menuitemradio"
                        aria-checked={isActive}
                        className={`feed-sort-menu__item${isActive ? ' is-active' : ''}`}
                        onClick={() => {
                          onLimitChange(opt.id);
                          setOpen(false);
                        }}
                      >
                        <span className="feed-sort-menu__item-label">{opt.label}</span>
                      </button>
                    );
                  })}
                </div>,
                document.body
              )
            : null}
        </div>
      ) : (
        <span className="feed-limit-menu__trigger feed-limit-menu__trigger--static">
          <span className="feed-limit-menu__label">{label}</span>
          <span className="feed-limit-menu__sep" aria-hidden="true">·</span>
          <span className="feed-limit-menu__count">{countLabel}</span>
        </span>
      )}

      {listControls ? (
        <div className="section-list-toolbar__controls">{listControls}</div>
      ) : null}
    </div>
  );
}
