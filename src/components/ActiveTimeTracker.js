'use client';

import { useEffect, useRef } from 'react';

export default function ActiveTimeTracker({ enabled }) {
  const intervalRef = useRef(null);

  useEffect(() => {
    if (!enabled) {
      return;
    }

    let isMounted = true;

    const ping = () => {
      if (!isMounted || (typeof document !== 'undefined' && document.hidden)) return;
      fetch('/api/account/active-time', { method: 'POST', keepalive: true }).catch(() => {});
    };

    // Delay initial ping so it never contends with initial page-load D1 reads
    const initialTimer = setTimeout(ping, 15 * 1000);
    intervalRef.current = setInterval(ping, 60 * 1000);

    const handlePageHide = () => {
      if (!enabled) return;
      if (navigator?.sendBeacon) {
        try {
          navigator.sendBeacon('/api/account/active-time');
          return;
        } catch (e) {
          // Fall back to fetch.
        }
      }
      fetch('/api/account/active-time', { method: 'POST', keepalive: true }).catch(() => {});
    };

    window.addEventListener('pagehide', handlePageHide);

    return () => {
      isMounted = false;
      clearTimeout(initialTimer);
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
      window.removeEventListener('pagehide', handlePageHide);
    };
  }, [enabled]);

  return null;
}
