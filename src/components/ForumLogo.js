'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import ErrlFaceSvg from './ErrlFaceSvg';

export default function ForumLogo({
  variant = 'nav',
  href = '/lobby',
  showText = true,
  as = 'link', // link | button | span
  onActivate,
  badgeCount = 0,
  ariaLabel,
  disabled = false,
  interactive = true
}) {
  const [isClicked, setIsClicked] = useState(false);
  const [logoHue, setLogoHue] = useState(193);

  const handleClick = () => {
    if (typeof onActivate === 'function') {
      onActivate();
    }
    setIsClicked(true);
    setTimeout(() => setIsClicked(false), 320);
  };

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    let cancelled = false;
    let timeoutId = null;

    const scheduleNext = () => {
      if (cancelled) return;
      const nextHue = Math.floor(Math.random() * 360);
      setLogoHue(nextHue);
      const nextDelayMs = 20000 + Math.floor(Math.random() * 8000);
      timeoutId = window.setTimeout(scheduleNext, nextDelayMs);
    };

    timeoutId = window.setTimeout(scheduleNext, 2500);

    return () => {
      cancelled = true;
      if (timeoutId) window.clearTimeout(timeoutId);
    };
  }, []);

  const getLinkAriaLabel = () => {
    if (ariaLabel) return ariaLabel;
    if (as === 'button') return 'Open notifications';
    if (href === '/') return 'Navigate to home';
    if (href === '/forum') return 'Navigate to Forum';
    const pathName = href.split('/').filter(Boolean).pop() || href;
    return `Navigate to ${pathName}`;
  };

  const isButton = as === 'button';
  const isSpan = as === 'span';
  const Element = isSpan ? 'span' : (isButton ? 'button' : Link);

  return (
    <Element
      {...(isButton ? { type: 'button' } : (!isSpan ? { href, prefetch: false } : {}))}
      aria-label={getLinkAriaLabel()}
      className={`forum-logo forum-logo-${variant} ${isClicked ? 'forum-logo-clicked' : ''} ${
        isButton ? 'forum-logo-button' : ''
      }`}
      onClick={(e) => {
        if (!interactive) return;
        if (disabled) {
          e.preventDefault();
          return;
        }
        if (isButton) {
          e.preventDefault();
        }
        handleClick();
      }}
      style={{ '--logo-hue': String(logoHue) }}
    >
      <div className="forum-logo-container">
        <div className="forum-logo-face-wrapper">
          <ErrlFaceSvg
            className="forum-logo-face"
            pathClassName="forum-logo-path"
            strokeWidth={1.25}
            faceTransform={variant === 'header' ? 'translate(38,-62) scale(.88)' : 'translate(50,-50) scale(.8)'}
            ariaHidden={false}
            ariaLabel="Errl Forum logo"
          />
          {badgeCount > 0 ? <span className="forum-logo-badge">{badgeCount}</span> : null}
        </div>
        {showText && <span className="forum-logo-text">Forum</span>}
      </div>
    </Element>
  );
}
