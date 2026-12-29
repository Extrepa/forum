'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { ECOSYSTEM_CHANGELOG } from '../lib/ecosystemChangelog';

export const OPEN_CHANGELOG_EVENT = 'errl:open-changelog';

const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'both', label: 'Both' },
  { id: 'portal', label: 'Portal' },
  { id: 'forum', label: 'Forum' },
];

export default function ChangelogModal() {
  const dialogRef = useRef(null);
  const [filter, setFilter] = useState('all');
  const [copyState, setCopyState] = useState('idle');

  const visibleEntries = useMemo(() => {
    if (filter === 'all') return ECOSYSTEM_CHANGELOG;
    return ECOSYSTEM_CHANGELOG.filter((e) => String(e.scope || 'Portal').toLowerCase() === filter);
  }, [filter]);

  useEffect(() => {
    const onOpen = () => {
      const dlg = dialogRef.current;
      if (dlg && !dlg.open) dlg.showModal();
    };
    window.addEventListener(OPEN_CHANGELOG_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_CHANGELOG_EVENT, onOpen);
  }, []);

  const handleCopyMarkdown = async () => {
    const md = visibleEntries
      .map((u) => {
        const num = Number.isFinite(Number(u.updateNumber)) ? ` (Update #${u.updateNumber})` : '';
        const head = `- **${u.date}** [${u.scope || 'Portal'}]${num} ${u.headline || u.title}`;
        if (Array.isArray(u.highlights) && u.highlights.length) {
          return `${head}\n${u.highlights.map((h) => `  - ${h}`).join('\n')}`;
        }
        return head;
      })
      .join('\n');
    try {
      await navigator.clipboard.writeText(md);
      setCopyState('copied');
      window.setTimeout(() => setCopyState('idle'), 1600);
    } catch {
      setCopyState('error');
      window.setTimeout(() => setCopyState('idle'), 1600);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      id="errl-forum-changelog-dialog"
      className="errl-cl-dialog"
      aria-label="Errl Ecosystem What's New & Changelog"
      onClick={(ev) => {
        if (ev.target === dialogRef.current) dialogRef.current?.close();
      }}
    >
      <div className="errl-cl__sheet">
        <div className="errl-cl__head">
          <div>
            <span className="errl-cl__kicker">Errl Ecosystem · Guest Friendly</span>
            <h2 className="errl-cl__title">What&apos;s New &amp; Changelog ({ECOSYSTEM_CHANGELOG.length})</h2>
          </div>
          <div className="errl-cl__head-actions">
            <button type="button" className="errl-cl__copy" onClick={handleCopyMarkdown}>
              {copyState === 'copied' ? 'Copied!' : copyState === 'error' ? 'Copy failed' : 'Copy Markdown'}
            </button>
            <button
              type="button"
              className="errl-cl__close"
              aria-label="Close changelog"
              onClick={() => dialogRef.current?.close()}
            >
              ✕
            </button>
          </div>
        </div>

        <div className="errl-cl__filters" role="group" aria-label="Filter changelog by site">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              className={`errl-cl__filter${filter === f.id ? ' is-active' : ''}`}
              aria-pressed={filter === f.id ? 'true' : 'false'}
              onClick={() => setFilter(f.id)}
            >
              {f.label}
            </button>
          ))}
          <Link
            href="/devlog"
            prefetch={false}
            className="errl-cl__devlog-top"
            onClick={() => dialogRef.current?.close()}
          >
            Full Devlog →
          </Link>
        </div>

        <ul className="errl-cl__list">
          {visibleEntries.map((u, idx) => {
            const scope = String(u.scope || 'Portal');
            const isMajor = Number.isFinite(Number(u.updateNumber)) || Array.isArray(u.highlights);
            return (
              <li key={`${u.date}-${idx}`} className={`errl-cl__item${isMajor ? ' is-major' : ''}`}>
                <span className="errl-cl__meta">
                  {Number.isFinite(Number(u.updateNumber)) ? (
                    <span className="errl-cl__badge">Update #{u.updateNumber}</span>
                  ) : null}
                  <span className="errl-cl__date">{u.date}</span>
                  <span className={`errl-cl__scope errl-cl__scope--${scope.toLowerCase()}`}>{scope}</span>
                </span>
                <span className="errl-cl__text">{u.headline || u.title}</span>
                {Array.isArray(u.highlights) && u.highlights.length > 0 ? (
                  <ul className="errl-cl__highlights">
                    {u.highlights.map((h, hIdx) => (
                      <li key={hIdx}>{h}</li>
                    ))}
                  </ul>
                ) : null}
              </li>
            );
          })}
        </ul>
      </div>
    </dialog>
  );
}
