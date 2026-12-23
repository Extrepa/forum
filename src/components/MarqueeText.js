'use client';

import { useEffect, useRef, useState } from 'react';

/**
 * Reveals overflowing single-line text via a gentle horizontal slide.
 * - mode="auto": periodically scrolls to reveal overflowing text (e.g., detail breadcrumb).
 * - mode="tap": scrolls on tap/hover when overflowing (e.g., long post titles in lists).
 */
export default function MarqueeText({ children, mode = 'tap', className = '', title }) {
  const outerRef = useRef(null);
  const innerRef = useRef(null);
  const [shiftPx, setShiftPx] = useState(0);
  const [active, setActive] = useState(false);

  useEffect(() => {
    const outer = outerRef.current;
    const inner = innerRef.current;
    if (!outer || !inner) return undefined;

    const measure = () => {
      const overflow = Math.ceil(inner.scrollWidth - outer.clientWidth);
      setShiftPx(overflow > 6 ? overflow + 12 : 0);
    };

    measure();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(measure);
      ro.observe(outer);
      ro.observe(inner);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', measure, { passive: true });
    return () => window.removeEventListener('resize', measure);
  }, [children]);

  useEffect(() => {
    if (mode !== 'auto' || shiftPx <= 0) {
      setActive(false);
      return undefined;
    }
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      return undefined;
    }
    let mounted = true;
    const durationMs = Math.max(2400, Math.min(7000, shiftPx * 24));
    let timer = null;

    const cycle = () => {
      if (!mounted) return;
      setActive(true);
      timer = setTimeout(() => {
        if (!mounted) return;
        setActive(false);
        timer = setTimeout(cycle, 2600);
      }, durationMs + 1200);
    };

    timer = setTimeout(cycle, 1800);
    return () => {
      mounted = false;
      if (timer) clearTimeout(timer);
    };
  }, [mode, shiftPx]);

  const triggerTap = () => {
    if (shiftPx <= 0 || mode !== 'tap') return;
    setActive(true);
    const durationMs = Math.max(2200, Math.min(6000, shiftPx * 22));
    window.setTimeout(() => setActive(false), durationMs + 900);
  };

  const durationSec = Math.max(2.2, Math.min(6.5, shiftPx * 0.022));

  return (
    <span
      ref={outerRef}
      title={title}
      className={`errl-marquee${shiftPx > 0 ? ' has-overflow' : ''}${active ? ' is-scrolling' : ''} ${className}`.trim()}
      onMouseEnter={mode === 'tap' && shiftPx > 0 ? () => setActive(true) : undefined}
      onMouseLeave={mode === 'tap' ? () => setActive(false) : undefined}
      onTouchStart={mode === 'tap' ? triggerTap : undefined}
      style={
        shiftPx > 0
          ? {
              '--marquee-shift': `-${shiftPx}px`,
              '--marquee-dur': `${durationSec}s`,
            }
          : undefined
      }
    >
      <span ref={innerRef} className="errl-marquee__inner">
        {children}
      </span>
    </span>
  );
}
