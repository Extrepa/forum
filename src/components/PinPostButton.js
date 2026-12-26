'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

function pinTypeFor(postType) {
  const map = {
    thread: 'forum_thread',
    timeline: 'timeline_update',
    post: 'post',
    event: 'event',
    music: 'music_post',
    project: 'project',
    devlog: 'dev_log',
  };
  return map[postType] || null;
}

export default function PinPostButton({ postId, postType = 'post', initialPinned = false, onToggled }) {
  const router = useRouter();
  const [isPinned, setIsPinned] = useState(!!initialPinned);
  const [isSaving, setIsSaving] = useState(false);

  const apiType = pinTypeFor(postType);
  if (!apiType) {
    return null;
  }

  const handleToggle = async () => {
    if (isSaving) return;

    setIsSaving(true);
    try {
      const response = await fetch(`/api/admin/posts/${postId}/pin`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ type: apiType }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        alert(data.error || 'Failed to update pin status');
        return;
      }
      const nextPinned = !!data.is_pinned;
      setIsPinned(nextPinned);
      if (onToggled) onToggled(nextPinned);
      router.refresh();
    } catch (_) {
      alert('Error updating pin status');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleToggle}
      role="menuitem"
      className={`post-menu-item${isPinned ? ' is-active' : ''}`}
      title={isPinned ? 'Unpin from top' : 'Pin to top'}
      aria-label={isPinned ? 'Unpin from top' : 'Pin to top'}
      disabled={isSaving}
    >
      <span className="post-menu-item__icon" aria-hidden="true">
        <svg width="15" height="15" viewBox="0 0 24 24" fill={isPinned ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 17v5" />
          <path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z" />
        </svg>
      </span>
      <span className="post-menu-item__label">
        {isSaving ? 'Updating…' : isPinned ? 'Unpin post' : 'Pin to top'}
      </span>
      {isPinned ? <span className="post-menu-item__badge">Pinned</span> : null}
    </button>
  );
}
