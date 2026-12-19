'use client';

import { useEffect, useState } from 'react';
import ErrlFaceSvg from './ErrlFaceSvg';

export default function ScrollToTopButton() {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    let rafId = 0;
    const handleScroll = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        const scrollHeight = document.documentElement.scrollHeight;
        const scrollTop = window.scrollY || document.documentElement.scrollTop;
        const clientHeight = window.innerHeight;
        const distanceFromBottom = scrollHeight - (scrollTop + clientHeight);
        const isScrollable = scrollHeight > clientHeight;
        setIsVisible(isScrollable && distanceFromBottom < 300);
      });
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();

    return () => {
      window.removeEventListener('scroll', handleScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  const scrollToTop = () => {
    window.scrollTo({
      top: 0,
      behavior: 'smooth'
    });
  };

  return (
    <div className="scroll-to-top-wrapper">
      <button
        onClick={scrollToTop}
        className={`scroll-to-top-button ${isVisible ? 'scroll-to-top-visible' : ''}`}
        aria-label="Scroll to top"
        type="button"
      >
        <div className="scroll-to-top-content">
          <ErrlFaceSvg
            className="scroll-to-top-face"
            pathClassName="scroll-to-top-path"
            strokeWidth={1.25}
            faceTransform="translate(50,-50) scale(.8)"
          />
          {[0, 1, 2, 3, 4].map((index) => (
            <svg
              key={`arrow-${index}`}
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              className="scroll-to-top-arrow"
              data-arrow-index={index}
              aria-hidden="true"
            >
              <path
                d="M12 4l-8 8h6v8h4v-8h6l-8-8z"
                fill="currentColor"
                stroke="currentColor"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          ))}
        </div>
      </button>
      <span className={`scroll-to-top-tooltip ${isVisible ? 'scroll-to-top-visible' : ''}`}>Scroll to top</span>
    </div>
  );
}
