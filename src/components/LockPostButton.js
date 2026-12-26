'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function LockPostButton({
  action,
  initialLocked = false,
  onToggled,
}) {
  const router = useRouter();
  const [isLocked, setIsLocked] = useState(!!initialLocked);
  const [isSaving, setIsSaving] = useState(false);

  const handleToggle = async () => {
    if (isSaving || !action) return;
    const nextLocked = !isLocked;
    setIsSaving(true);
    try {
      const formData = new FormData();
      formData.set('locked', nextLocked ? '1' : '0');
      const response = await fetch(action, {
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
        const msg = redirectErr === 'unauthorized'
          ? 'You are not authorized to lock this post.'
          : redirectErr === 'claim'
          ? 'Please sign in again to manage this post.'
          : redirectErr === 'notfound'
          ? 'Post not found.'
          : 'Failed to update lock status.';
        alert(msg);
        return;
      }
      setIsLocked(nextLocked);
      if (onToggled) onToggled(nextLocked);
      router.refresh();
    } catch (_) {
      alert('Error updating lock status');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleToggle}
      disabled={isSaving}
      role="menuitem"
      className={`post-menu-item${isLocked ? ' is-active' : ''}`}
      title={isLocked ? 'Unlock comments' : 'Lock comments'}
      aria-label={isLocked ? 'Unlock comments' : 'Lock comments'}
    >
      <span className="post-menu-item__icon" aria-hidden="true">
        {isLocked ? (
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
            <path d="M7 11V7a5 5 0 0 1 9.9-1" />
          </svg>
        ) : (
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
            <path d="M7 11V7a5 5 0 0 1 10 0v4" />
          </svg>
        )}
      </span>
      <span className="post-menu-item__label">
        {isSaving ? 'Updating…' : isLocked ? 'Unlock comments' : 'Lock comments'}
      </span>
      {isLocked ? <span className="post-menu-item__badge">Locked</span> : null}
    </button>
  );
}
