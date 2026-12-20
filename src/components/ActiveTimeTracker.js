'use client';

import { useEffect, useRef } from 'react';

const PING_INTERVAL_MS = 180 * 1000; // 3 minutes
const IDLE_CUTOFF_MS = 5 * 60 * 1000; // 5 minutes without interaction

export default function ActiveTimeTracker({ enabled }) {
  const intervalRef = useRef(null);

  useEffect(() => {
    if (!enabled) {
      return;
    }

    let isMounted = true;
    let lastInteractionAt = Date.now();
    let flushedWhileHidden = false;

    const markActive = () => {
      lastInteractionAt = Date.now();
    };

    const isRecentlyActive = () => Date.now() - lastInteractionAt <= IDLE_CUTOFF_MS;

    const sendPing = ({ initial = false, useBeacon = false } = {}) => {
      if (!isMounted && !useBeacon) return;
      const body = JSON.stringify({ initial });

      if (useBeacon && navigator?.sendBeacon) {
        try {
          const blob = new Blob([body], { type: 'application/json' });
          navigator.sendBeacon('/api/account/active-time', blob);
          return;
        } catch {
          // Fall back to fetch.
        }
      }

      fetch('/api/account/active-time', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
        keepalive: true,
      }).catch(() => {});
    };

    // Anchor session start so offline time since the previous visit is never counted
    if (typeof document !== 'undefined' && !document.hidden) {
      sendPing({ initial: true });
    }

    const ping = () => {
      if (!isMounted || (typeof document !== 'undefined' && document.hidden)) return;
      if (!isRecentlyActive()) return;
      sendPing({ initial: false });
    };

    // Ping every 3 minutes while tab is visible and user is active
    intervalRef.current = setInterval(ping, PING_INTERVAL_MS);

    const handleVisibilityChange = () => {
      if (typeof document === 'undefined') return;
      if (document.hidden) {
        if (!flushedWhileHidden && isRecentlyActive()) {
          flushedWhileHidden = true;
          sendPing({ initial: false, useBeacon: true });
        }
      } else {
        flushedWhileHidden = false;
        markActive();
        // Reset server anchor when returning to tab so backgrounded time is never counted
        sendPing({ initial: true });
      }
    };

    const handlePageHide = () => {
      if (!enabled || flushedWhileHidden) return;
      if (typeof document !== 'undefined' && document.hidden) return;
      if (!isRecentlyActive()) return;
      flushedWhileHidden = true;
      sendPing({ initial: false, useBeacon: true });
    };

    const activityEvents = ['pointerdown', 'keydown', 'scroll', 'touchstart'];
    activityEvents.forEach((evt) => window.addEventListener(evt, markActive, { passive: true }));
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('pagehide', handlePageHide);

    return () => {
      isMounted = false;
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
      activityEvents.forEach((evt) => window.removeEventListener(evt, markActive));
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('pagehide', handlePageHide);
    };
  }, [enabled]);

  return null;
}
