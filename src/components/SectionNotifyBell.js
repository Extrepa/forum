'use client';

import { useEffect, useMemo, useState } from 'react';

const SUBS_UPDATED_EVENT = 'errl:section-subs-updated';

// Module-level shared store so mounting 11+ bells on Home triggers only 1 GET request.
let cachedState = null; // { signedIn: boolean, canUseNomads: boolean, sections: Record<string, boolean> }
let inflightPromise = null;

async function fetchSectionSubs(force = false) {
  if (!force && cachedState) return cachedState;
  if (!force && inflightPromise) return inflightPromise;

  inflightPromise = fetch('/api/notifications/section-subscribe', {
    method: 'GET',
    cache: 'no-store'
  })
    .then(async (res) => {
      if (!res.ok) return { signedIn: false, canUseNomads: false, sections: {} };
      const data = await res.json();
      return {
        signedIn: Boolean(data?.signedIn),
        canUseNomads: Boolean(data?.canUseNomads),
        sections: data?.sections && typeof data.sections === 'object' ? data.sections : {}
      };
    })
    .catch(() => ({ signedIn: false, canUseNomads: false, sections: {} }))
    .then((state) => {
      cachedState = state;
      inflightPromise = null;
      return state;
    });

  return inflightPromise;
}

function broadcastSections(nextSections) {
  cachedState = {
    ...(cachedState || { signedIn: true, canUseNomads: false }),
    signedIn: true,
    sections: nextSections
  };
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(SUBS_UPDATED_EVENT, { detail: { sections: nextSections } }));
  }
}

export default function SectionNotifyBell({
  sectionKeys,
  label = 'this section',
  size = 'md',
  stopPropagation = false,
  className = ''
}) {
  const keys = useMemo(() => {
    if (Array.isArray(sectionKeys)) return sectionKeys.filter(Boolean);
    return sectionKeys ? [sectionKeys] : [];
  }, [sectionKeys]);

  const [store, setStore] = useState(cachedState);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    fetchSectionSubs().then((state) => {
      if (active) setStore(state);
    });

    const onUpdate = (event) => {
      const sections = event?.detail?.sections;
      if (!sections || typeof sections !== 'object') return;
      cachedState = {
        ...(cachedState || { signedIn: true, canUseNomads: false }),
        sections
      };
      if (active) setStore(cachedState);
    };

    window.addEventListener(SUBS_UPDATED_EVENT, onUpdate);
    return () => {
      active = false;
      window.removeEventListener(SUBS_UPDATED_EVENT, onUpdate);
    };
  }, []);

  if (!store?.signedIn || keys.length === 0) {
    return null;
  }

  // Hide nomad bell if the user is not authorized for nomad notifications.
  if (keys.includes('nomads') && !store.canUseNomads) {
    return null;
  }

  const subscribed = keys.every((k) => Boolean(store.sections?.[k]));
  const isCompact = size === 'sm';
  const actionLabel = subscribed
    ? `Notifications on for ${label} — click to mute`
    : `Notify me about new posts in ${label}`;

  const handleToggle = async (event) => {
    if (stopPropagation) {
      event.preventDefault();
      event.stopPropagation();
    }
    if (saving) return;

    const nextEnabled = !subscribed;
    const prevSections = { ...(store.sections || {}) };
    const optimisticSections = { ...prevSections };
    for (const k of keys) {
      optimisticSections[k] = nextEnabled;
    }

    setSaving(true);
    broadcastSections(optimisticSections);

    try {
      const res = await fetch('/api/notifications/section-subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sectionKeys: keys, enabled: nextEnabled })
      });
      if (!res.ok) {
        throw new Error('Failed to update subscription');
      }
      const data = await res.json();
      if (data?.sections && typeof data.sections === 'object') {
        broadcastSections(data.sections);
      }
    } catch {
      broadcastSections(prevSections);
    } finally {
      setSaving(false);
    }
  };

  const handleKeyDown = (event) => {
    if (stopPropagation && (event.key === 'Enter' || event.key === ' ')) {
      event.stopPropagation();
    }
  };

  return (
    <button
      type="button"
      onClick={handleToggle}
      onKeyDown={handleKeyDown}
      disabled={saving}
      aria-pressed={subscribed}
      aria-label={actionLabel}
      title={actionLabel}
      className={`section-notify-bell ${isCompact ? 'section-notify-bell--sm' : ''} ${subscribed ? 'is-subscribed' : ''} ${className}`.trim()}
    >
      <svg
        width={isCompact ? 12 : 14}
        height={isCompact ? 12 : 14}
        viewBox="0 0 24 24"
        fill={subscribed ? 'currentColor' : 'none'}
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
        <path d="M13.73 21a2 2 0 0 1-3.46 0" />
      </svg>
    </button>
  );
}
