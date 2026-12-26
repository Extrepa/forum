'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

function hideUrlFor(postType, postId) {
  if (postType === 'thread') return `/api/forum/${postId}/hide`;
  if (postType === 'project') return `/api/projects/${postId}/hide`;
  if (postType === 'event') return `/api/events/${postId}/hide`;
  if (postType === 'music') return `/api/music/${postId}/hide`;
  if (postType === 'devlog') return `/api/devlog/${postId}/hide`;
  if (postType === 'post') return `/api/posts/${postId}/hide`;
  if (postType === 'timeline') return `/api/timeline/${postId}/hide`;
  return null;
}

export default function HidePostButton({ postId, postType = 'post', initialHidden = false, onToggled }) {
  const router = useRouter();
  const [isHidden, setIsHidden] = useState(!!initialHidden);
  const [isSaving, setIsSaving] = useState(false);

  const handleToggle = async () => {
    if (isSaving) return;
    const url = hideUrlFor(postType, postId);
    if (!url) {
      alert('Hide not yet implemented for this post type');
      return;
    }

    const nextHidden = !isHidden;
    setIsSaving(true);
    try {
      const formData = new FormData();
      formData.set('hidden', nextHidden ? '1' : '0');
      const response = await fetch(url, {
        method: 'POST',
        body: formData,
        credentials: 'include',
      });
      let redirectErr = null;
      try {
        if (response.url) {
          redirectErr = new URL(response.url).searchParams.get('error');
        }
      } catch (_) {}
      if (!response.ok || redirectErr) {
        const data = redirectErr ? null : await response.json().catch(() => ({}));
        const msg = redirectErr === 'unauthorized'
          ? 'You are not authorized to hide this post.'
          : redirectErr === 'claim'
          ? 'Please sign in again to manage this post.'
          : redirectErr === 'notfound'
          ? 'Post not found.'
          : (data?.error || 'Failed to update hidden status');
        alert(msg);
        return;
      }
      setIsHidden(nextHidden);
      if (onToggled) {
        onToggled(nextHidden);
      }
      router.refresh();
    } catch (_) {
      alert('Error updating hidden status');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleToggle}
      role="menuitem"
      className={`post-menu-item${isHidden ? ' is-active' : ''}`}
      title={isHidden ? 'Show post' : 'Hide post'}
      aria-label={isHidden ? 'Show post' : 'Hide post'}
      disabled={isSaving}
    >
      <span className="post-menu-item__icon" aria-hidden="true">
        {isHidden ? (
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
            <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
            <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
            <line x1="1" y1="1" x2="23" y2="23" />
          </svg>
        ) : (
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
            <circle cx="12" cy="12" r="3" />
          </svg>
        )}
      </span>
      <span className="post-menu-item__label">
        {isSaving ? 'Updating…' : isHidden ? 'Show post' : 'Hide post'}
      </span>
      {isHidden ? <span className="post-menu-item__badge">Hidden</span> : null}
    </button>
  );
}
