import { useRef, useEffect, useState } from 'react';
import Link from 'next/link';
import AvatarImage from './AvatarImage';
import { getAvatarUrl } from '../lib/media';
import { roleDisplayLabel, roleColorVar } from '../lib/roles';
import { createPortal } from 'react-dom';

export default function UserPopover({
  username,
  onClose,
  anchorRef,
  onPopoverMouseEnter = () => {},
  onPopoverMouseLeave,
}) {
  const popoverRef = useRef(null);
  const [userInfo, setUserInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [viewportWidth, setViewportWidth] = useState(0);
  const [popoverPosition, setPopoverPosition] = useState({ top: 0, left: 0 });

  useEffect(() => {
    const handleResize = () => {
      setViewportWidth(window.innerWidth);
    };

    handleResize(); // Set initial width
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    fetch(`/api/user/${encodeURIComponent(username)}`)
      .then(res => {
        if (!res.ok) {
          throw new Error(`HTTP error! status: ${res.status}`);
        }
        return res.json();
      })
      .then(data => {
        if (!data.error) {
          setUserInfo(data);
        }
        setLoading(false);
      })
      .catch(() => {
        setLoading(false);
      });
  }, [username]);

  useEffect(() => {
    const handlePointerDown = event => {
      if (!popoverRef.current || !anchorRef?.current) return;
      if (popoverRef.current.contains(event.target)) return;
      if (anchorRef.current.contains(event.target)) return;
      onClose?.();
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown, { passive: true });
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
    };
  }, [anchorRef, onClose]);

  useEffect(() => {
    const handleEscape = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose?.();
      }
    };
    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, [onClose]);

  useEffect(() => {
    const calculatePosition = () => {
      if (!anchorRef.current || !popoverRef.current) return;

      const anchorRect = anchorRef.current.getBoundingClientRect();
      const popoverRect = popoverRef.current.getBoundingClientRect();
      const viewportHeight = window.innerHeight;
      const viewportWidth = window.innerWidth;

      let newLeft, newTop;

      // Default to "above and to the right" for desktop
      if (viewportWidth > 640) {
        newLeft = anchorRect.right + 4; // 4px to the right of the anchor
        newTop = anchorRect.top - 4 - popoverRect.height; // 4px above the anchor

        // Fallback to "below and to the right" if not enough space above
        if (newTop < 16) { // 16px from top edge
          newTop = anchorRect.bottom + 4; // 4px below the anchor
        }

        // Clamp to viewport edges
        newLeft = Math.max(16, Math.min(newLeft, viewportWidth - popoverRect.width - 16));
        newTop = Math.max(16, Math.min(newTop, viewportHeight - popoverRect.height - 16));

      } else { // Mobile (viewportWidth <= 640) - centered horizontally, prioritize below
        newLeft = anchorRect.left + (anchorRect.width / 2) - (popoverRect.width / 2);
        newTop = anchorRect.bottom + 4; // Default to below with a small offset

        // Clamp horizontally first
        newLeft = Math.max(16, Math.min(newLeft, viewportWidth - popoverRect.width - 16));

        // If it goes off-screen below, try above
        if (newTop + popoverRect.height > viewportHeight - 16 && anchorRect.top - 4 - popoverRect.height >= 16) {
          newTop = anchorRect.top - 4 - popoverRect.height;
        }

        // Final vertical clamping
        newTop = Math.max(16, Math.min(newTop, viewportHeight - popoverRect.height - 16));
      }

      setPopoverPosition({ top: newTop, left: newLeft });
    };

    calculatePosition();
    window.addEventListener('resize', calculatePosition);
    return () => window.removeEventListener('resize', calculatePosition);
  }, [username, anchorRef, viewportWidth, loading, userInfo]); // Depend on relevant states/props


  const avatarUrl = getAvatarUrl(userInfo?.avatar_key);
  const profileHref = `/profile/${encodeURIComponent(username)}`;
  const preferredIndexRaw = userInfo?.preferred_username_color_index;
  const preferredIndex = Number.isFinite(preferredIndexRaw) ? preferredIndexRaw : Number(preferredIndexRaw);
  const colorIndex = Number.isFinite(preferredIndex)
    ? Math.max(0, Math.min(7, Math.floor(preferredIndex)))
    : 0;

  const portalTarget = anchorRef?.current?.closest?.('dialog[open]') || document.body;

  return createPortal(
    <div
      ref={popoverRef}
      className="card neon-outline-card user-popover"
      aria-label={`${username} quick profile`}
      style={{
        position: 'fixed',
        top: popoverPosition.top,
        left: popoverPosition.left,
      }}
      onMouseEnter={onPopoverMouseEnter}
      onMouseLeave={onPopoverMouseLeave ?? onClose}
    >
      {loading ? (
        <div className="user-popover__avatar-skeleton" />
      ) : (
        <div className="user-popover__avatar-wrap">
          <AvatarImage
            src={avatarUrl}
            alt={`${username}'s avatar`}
            size={72}
            style={{
              width: '72px',
              height: '72px',
              borderRadius: '50%',
              background: 'rgba(0,0,0,0.3)'
            }}
          />
        </div>
      )}

      <div className="user-popover__body">
        <div
          className={userInfo ? `user-popover__username username username--${colorIndex}` : 'user-popover__username'}
          style={userInfo ? undefined : { color: 'var(--muted)' }}
        >
          {username}
        </div>
        {userInfo?.role && (
          <div
            className="user-popover__role"
            style={{ '--popover-role-color': roleColorVar(userInfo.role) }}
          >
            {roleDisplayLabel(userInfo.role)}
          </div>
        )}
        {(userInfo?.profile_mood_text || userInfo?.profile_mood_emoji) && (
          <div className="user-popover__mood">
            {userInfo.profile_mood_emoji ? <span aria-hidden="true">{userInfo.profile_mood_emoji}</span> : null}
            {userInfo.profile_mood_text ? <span>{userInfo.profile_mood_text}</span> : null}
          </div>
        )}
        <div className="user-popover__actions">
          <Link
            href={profileHref}
            onClick={onClose}
            className="user-popover__action-btn"
            aria-label={`View ${username}'s profile`}
            title="View profile"
          >
            <svg
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              focusable="false"
            >
              <circle cx="12" cy="7" r="4" />
              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
            </svg>
          </Link>
          <Link
            href={`/messages?to=${encodeURIComponent(username)}`}
            onClick={onClose}
            className="user-popover__action-btn user-popover__action-btn--message"
            aria-label={`Message ${username}`}
            title="Message"
          >
            <svg
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              focusable="false"
            >
              <path d="M21 15a2 2 0 0 1-2 2H8l-5 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
            </svg>
          </Link>
        </div>
      </div>
    </div>,
    portalTarget
  );
}
