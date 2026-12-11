'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';

const VISITOR_COOKIE = 'errl_vid';
const VISITOR_STORAGE_KEY = 'errl_visitor_id';
const FLUSH_INTERVAL_MS = 6000;
const MAX_BATCH_SIZE = 10;

function readCookie(name) {
  if (typeof document === 'undefined') return null;
  const parts = document.cookie ? document.cookie.split('; ') : [];
  for (const part of parts) {
    const idx = part.indexOf('=');
    if (idx > 0 && part.slice(0, idx) === name) {
      return decodeURIComponent(part.slice(idx + 1));
    }
  }
  return null;
}

function writeVisitorCookie(id) {
  if (typeof document === 'undefined') return;
  const host = window.location.hostname.toLowerCase();
  const domainAttr = host === 'errl.wtf' || host.endsWith('.errl.wtf') ? '; Domain=.errl.wtf' : '';
  const secureAttr = window.location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${VISITOR_COOKIE}=${encodeURIComponent(id)}; Path=/; Max-Age=31536000; SameSite=Lax${domainAttr}${secureAttr}`;
}

function getOrCreateVisitorId() {
  if (typeof window === 'undefined') return null;
  let id = readCookie(VISITOR_COOKIE);
  if (!id) {
    try {
      id = window.localStorage.getItem(VISITOR_STORAGE_KEY);
    } catch {
      id = null;
    }
  }
  if (!id) {
    id = typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `v-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  }
  writeVisitorCookie(id);
  try {
    window.localStorage.setItem(VISITOR_STORAGE_KEY, id);
  } catch {
    // ignore storage errors
  }
  return id;
}

function readLabel(element) {
  if (!element) return null;
  const aria = element.getAttribute('aria-label');
  if (aria && aria.trim()) return aria.trim().slice(0, 240);
  const title = element.getAttribute('title');
  if (title && title.trim()) return title.trim().slice(0, 240);
  const text = (element.textContent || '').replace(/\s+/g, ' ').trim();
  return text ? text.slice(0, 240) : null;
}

export default function ClickTracker() {
  const pathname = usePathname();
  const queueRef = useRef([]);
  const visitorIdRef = useRef(null);

  const flush = (useBeacon = false) => {
    const events = queueRef.current;
    if (!events.length) return;
    queueRef.current = [];

    const payload = JSON.stringify({
      visitorId: visitorIdRef.current,
      source: 'forum',
      events
    });

    if (useBeacon && typeof navigator !== 'undefined' && navigator.sendBeacon) {
      const blob = new Blob([payload], { type: 'application/json' });
      if (navigator.sendBeacon('/api/telemetry/click', blob)) {
        return;
      }
    }

    fetch('/api/telemetry/click', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payload,
      keepalive: true
    }).catch(() => {});
  };

  useEffect(() => {
    visitorIdRef.current = getOrCreateVisitorId();

    const enqueue = (eventItem) => {
      queueRef.current.push(eventItem);
      if (queueRef.current.length >= MAX_BATCH_SIZE) {
        flush(false);
      }
    };

    const onClick = (event) => {
      const target = event.target;
      if (!target || !(target instanceof Element)) return;

      const clickable = target.closest(
        'a,button,summary,[role="button"],input[type="button"],input[type="submit"]'
      );
      if (!clickable) return;

      const hrefValue = clickable instanceof HTMLAnchorElement
        ? clickable.href
        : clickable.getAttribute('href');

      enqueue({
        eventType: 'click',
        path: `${window.location.pathname}${window.location.search || ''}`,
        href: hrefValue || null,
        tagName: clickable.tagName.toLowerCase(),
        label: readLabel(clickable),
        createdAt: Date.now()
      });
    };

    const intervalId = setInterval(() => flush(false), FLUSH_INTERVAL_MS);
    const onVisibilityChange = () => {
      if (document.hidden) flush(true);
    };
    const onPageHide = () => flush(true);

    document.addEventListener('click', onClick, true);
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('pagehide', onPageHide);

    return () => {
      clearInterval(intervalId);
      document.removeEventListener('click', onClick, true);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('pagehide', onPageHide);
      flush(true);
    };
  }, []);

  // Track route changes / pageviews in the same batched queue
  useEffect(() => {
    if (!pathname) return;
    if (!visitorIdRef.current) {
      visitorIdRef.current = getOrCreateVisitorId();
    }
    const fullPath = typeof window !== 'undefined'
      ? `${window.location.pathname}${window.location.search || ''}`
      : pathname;
    queueRef.current.push({
      eventType: 'pageview',
      path: fullPath,
      href: null,
      tagName: 'page',
      label: typeof document !== 'undefined' ? (document.title || pathname).slice(0, 240) : pathname,
      createdAt: Date.now()
    });
  }, [pathname]);

  return null;
}
