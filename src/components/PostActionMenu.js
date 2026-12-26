'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import EditPostModal from './EditPostModal';

export default function PostActionMenu({
  buttonLabel = 'Edit',
  editModal,
  children,
  rightChildren = null,
}) {
  const hasExtras = Boolean(children) || Boolean(rightChildren);
  const [menuOpen, setMenuOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [coords, setCoords] = useState({ top: 0, left: 0 });
  const [mounted, setMounted] = useState(false);
  const containerRef = useRef(null);
  const moreBtnRef = useRef(null);
  const popoverRef = useRef(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  const updatePosition = useCallback(() => {
    if (!moreBtnRef.current || typeof window === 'undefined') return;
    const anchorRect = moreBtnRef.current.getBoundingClientRect();
    const panelWidth = 212;
    const edgePadding = 10;
    const left = Math.max(
      edgePadding,
      Math.min(anchorRect.right - panelWidth, window.innerWidth - panelWidth - edgePadding)
    );
    const estHeight = popoverRef.current?.offsetHeight || 190;
    const fitsBelow = anchorRect.bottom + 6 + estHeight <= window.innerHeight - edgePadding;
    const top = fitsBelow
      ? anchorRect.bottom + 6
      : Math.max(edgePadding, anchorRect.top - estHeight - 6);
    setCoords({ top, left });
  }, []);

  useEffect(() => {
    if (!hasExtras || !menuOpen) return undefined;
    updatePosition();

    const handlePointerDown = (event) => {
      if (containerRef.current?.contains(event.target)) return;
      if (popoverRef.current?.contains(event.target)) return;
      setMenuOpen(false);
    };

    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
        moreBtnRef.current?.focus();
      }
    };

    const onScrollOrResize = () => updatePosition();

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleEscape);
    window.addEventListener('resize', onScrollOrResize, { passive: true });
    window.addEventListener('scroll', onScrollOrResize, { passive: true, capture: true });
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleEscape);
      window.removeEventListener('resize', onScrollOrResize);
      window.removeEventListener('scroll', onScrollOrResize, true);
    };
  }, [hasExtras, menuOpen, updatePosition]);

  const handleToggleMenu = (event) => {
    event.stopPropagation();
    setMenuOpen((prev) => !prev);
  };

  const handleOpenEdit = (event) => {
    event.stopPropagation();
    setMenuOpen(false);
    setIsEditModalOpen(true);
  };

  // Close the dropdown visually on item click while keeping children mounted
  // so nested confirmation modals (like DeleteConfirmModal) stay open.
  const handleMenuBodyClick = (event) => {
    const clickedInteractive = event.target?.closest?.('button, a');
    if (clickedInteractive) {
      window.setTimeout(() => setMenuOpen(false), 120);
    }
  };

  const compactEditLabel = buttonLabel === 'Edit Post' ? 'Edit' : buttonLabel;

  const menuPortal =
    mounted && hasExtras
      ? createPortal(
          <div
            ref={popoverRef}
            className={`post-action-menu__dropdown${menuOpen ? ' is-open' : ''}`}
            role="menu"
            aria-label="Post actions"
            aria-hidden={!menuOpen}
            style={{
              position: 'fixed',
              top: `${coords.top}px`,
              left: `${coords.left}px`,
              width: '212px',
              zIndex: 5000,
              display: menuOpen ? 'flex' : 'none',
            }}
            onClick={handleMenuBodyClick}
          >
            {children ? (
              <div className="post-action-menu__group">
                {children}
              </div>
            ) : null}
            {children && rightChildren ? <div className="post-action-menu__divider" role="separator" /> : null}
            {rightChildren ? (
              <div className="post-action-menu__group post-action-menu__group--danger">
                {rightChildren}
              </div>
            ) : null}
          </div>,
          document.body
        )
      : null;

  return (
    <div
      className={`post-action-menu${menuOpen ? ' post-action-menu--active' : ''}`}
      ref={containerRef}
    >
      {editModal ? (
        <button
          type="button"
          className="post-action-menu__trigger"
          onClick={handleOpenEdit}
          title={buttonLabel}
          aria-label={buttonLabel}
        >
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 20h9" />
            <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
          </svg>
          <span>{compactEditLabel}</span>
        </button>
      ) : null}

      {hasExtras ? (
        <button
          ref={moreBtnRef}
          type="button"
          className={`post-action-menu__more${menuOpen ? ' is-open' : ''}`}
          onClick={handleToggleMenu}
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          aria-label="Manage post"
          title="Manage post"
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <circle cx="5" cy="12" r="2" />
            <circle cx="12" cy="12" r="2" />
            <circle cx="19" cy="12" r="2" />
          </svg>
        </button>
      ) : null}

      {menuPortal}

      {editModal ? (
        <EditPostModal
          isOpen={isEditModalOpen}
          onClose={() => setIsEditModalOpen(false)}
        >
          {editModal}
        </EditPostModal>
      ) : null}
    </div>
  );
}
