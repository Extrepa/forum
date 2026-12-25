import { useRef, useEffect, useState } from 'react';
import Link from 'next/link';
import AvatarImage from './AvatarImage';
import { getAvatarUrl } from '../lib/media';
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
  }, [username, anchorRef, viewportWidth, loading]); // Depend on relevant states/props


  const avatarUrl = getAvatarUrl(userInfo?.avatar_key);
  const profileHref = `/profile/${encodeURIComponent(username)}`;
  const preferredIndexRaw = userInfo?.preferred_username_color_index;
  const preferredIndex = Number.isFinite(preferredIndexRaw) ? preferredIndexRaw : Number(preferredIndexRaw);
  const colorIndex = Number.isFinite(preferredIndex)
    ? Math.max(0, Math.min(7, Math.floor(preferredIndex)))
    : 0;

  const safeName = String(username || '').trim();
  const baseWidth = 180;
  const overflowThreshold = 14;
  const extraWidth = Math.max(0, safeName.length - overflowThreshold) * 8;

  const minContentWidth = 140;
  // Keep a compact, content-driven width. Do not force viewport-based stretching.
  const computedWidth = Math.max(minContentWidth, baseWidth + extraWidth);

  const portalTarget = anchorRef?.current?.closest?.('dialog[open]') || document.body;

  return createPortal(
    <div
      ref={popoverRef}
      className="card neon-outline-card user-popover"
      style={{
        position: 'fixed',
        zIndex: 9999,
        top: popoverPosition.top,
        left: popoverPosition.left,
        width: `${computedWidth}px`,
        maxWidth: 'none',
        minWidth: `${minContentWidth}px`,
        maxHeight: 'none',
        overflow: 'visible',
        padding: '6px 8px 2px',
        background: 'var(--errl-panel)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: '2px',
        backdropFilter: 'blur(10px)',
        boxSizing: 'border-box',
        animation: 'popoverIn 0.2s ease-out'
      }}
      onMouseEnter={onPopoverMouseEnter}
      onMouseLeave={onPopoverMouseLeave ?? onClose}
    >
      <style>{`
        @keyframes popoverIn {
          from { opacity: 0; transform: translateY(-10px) scale(0.95); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
      `}</style>

      {loading ? (
        <div style={{ width: '72px', height: '72px', borderRadius: '50%', background: 'rgba(255,255,255,0.05)', animate: 'pulse 1.5s infinite' }} />
      ) : (
        <div style={{ position: 'relative', width: '72px', height: '72px', maxWidth: '100%', flexShrink: 1, minWidth: 0 }}>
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

      <div style={{ textAlign: 'center', wordBreak: 'break-word', maxWidth: '100%', flexShrink: 1, minWidth: 0 }}>
        <div
          className={userInfo ? `username username--${colorIndex}` : ''}
          style={{
            fontSize: '15px',
            fontWeight: '700',
            lineHeight: 1.1,
            color: userInfo ? undefined : 'var(--muted)',
            whiteSpace: 'nowrap',
            maxWidth: '100%',
            flexShrink: 1,
            minWidth: 0
          }}
        >
          {username}
        </div>
        {userInfo?.role && (
          <div style={{ fontSize: '11px', color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.08em', marginTop: '1px', marginBottom: 0, wordBreak: 'break-word', maxWidth: '100%', flexShrink: 1, minWidth: 0, lineHeight: 1.05 }}>
            {userInfo.role === 'admin' ? 'Drip Warden' : userInfo.role === 'mod' ? 'Drip Guardian' : userInfo.role === 'drip_nomad' ? 'Drip Nomad' : 'Driplet'}
          </div>
        )}
        {(userInfo?.profile_mood_text || userInfo?.profile_mood_emoji) && (
          <div style={{ fontSize: '11px', color: 'var(--muted)', marginTop: '1px', textAlign: 'center', maxWidth: '100%', lineHeight: 1.05 }}>
            <span>{userInfo.profile_mood_emoji || ''}</span>
            {userInfo.profile_mood_emoji ? ' ' : ''}
            <span>{userInfo.profile_mood_text || ''}</span>
          </div>
        )}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px', marginTop: '3px', flexWrap: 'wrap' }}>
          <Link
            href={profileHref}
            onClick={onClose} // Close popover when clicking link
            style={{
              fontSize: '11px',
              color: 'var(--accent)',
              textTransform: 'uppercase',
              letterSpacing: '0.08em',
              fontWeight: '700',
              textShadow: '0 0 12px rgba(52, 225, 255, 0.45)',
              lineHeight: 1.1
            }}
          >
            Profile →
          </Link>
          <Link
            href={`/messages?to=${encodeURIComponent(username)}`}
            onClick={onClose}
            style={{
              fontSize: '11px',
              color: 'var(--errl-accent-2, #ff34f5)',
              textTransform: 'uppercase',
              letterSpacing: '0.08em',
              fontWeight: '700',
              lineHeight: 1.1
            }}
          >
            Message
          </Link>
        </div>
      </div>
    </div>,
    portalTarget
  );
}
