'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

/**
 * Global click-to-expand lightbox for inline post images (`img.post-inline-image`).
 * Skips images inside clickable `.list-item` category cards so list navigation
 * still works as expected.
 */
export default function PostImageLightbox() {
  const [active, setActive] = useState(null); // { src, alt }
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    const handleClick = (event) => {
      const img = event.target?.closest?.('img.post-inline-image');
      if (!img) return;
      // Don't hijack clicks inside category list cards (those navigate to the post)
      if (img.closest('a.list-item')) return;
      const src = img.getAttribute('src');
      if (!src) return;
      event.preventDefault();
      event.stopPropagation();
      setActive({ src, alt: img.getAttribute('alt') || '' });
    };

    document.addEventListener('click', handleClick);
    return () => document.removeEventListener('click', handleClick);
  }, []);

  useEffect(() => {
    if (!active) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setActive(null);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [active]);

  if (!mounted || !active) return null;

  return createPortal(
    <div
      className="post-lightbox"
      role="dialog"
      aria-modal="true"
      aria-label={active.alt || 'Expanded image'}
      onClick={() => setActive(null)}
    >
      <button
        type="button"
        className="post-lightbox__close"
        aria-label="Close expanded image"
        onClick={() => setActive(null)}
      >
        ×
      </button>
      <div className="post-lightbox__inner" onClick={(e) => e.stopPropagation()}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={active.src}
          alt={active.alt}
          className="post-lightbox__img"
          onClick={() => setActive(null)}
        />
        {active.alt ? (
          <div className="post-lightbox__caption">{active.alt}</div>
        ) : null}
      </div>
    </div>,
    document.body
  );
}
