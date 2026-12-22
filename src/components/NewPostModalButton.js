'use client';

import { useState } from 'react';
import CreatePostModal from './CreatePostModal';
import HeaderActionSlot from './HeaderActionSlot';

export default function NewPostModalButton({
  label = 'New Post',
  title = 'New Post',
  disabled = false,
  variant = 'default',
  className = 'create-post-modal',
  maxWidth,
  maxHeight,
  inHeader = false,
  children
}) {
  const [open, setOpen] = useState(false);

  const trigger = inHeader ? (
    <HeaderActionSlot replaceNewPost>
      <button
        type="button"
        onClick={() => setOpen(true)}
        disabled={disabled}
        className="global-new-post-btn global-new-post-btn--compact header-new-post-btn"
        title={disabled ? 'Complete account setup to create posts' : label}
        aria-label={label}
      >
        <span className="global-new-post-btn__plus" aria-hidden="true">+</span>
        <span className="global-new-post-btn__label">{label}</span>
      </button>
    </HeaderActionSlot>
  ) : (
    <button
      type="button"
      onClick={() => setOpen(true)}
      disabled={disabled}
      className="global-new-post-btn global-new-post-btn--compact section-new-post-btn"
      title={disabled ? 'Complete account setup to create posts' : label}
      aria-label={label}
    >
      <span className="global-new-post-btn__plus" aria-hidden="true">+</span>
      <span className="global-new-post-btn__label">{label}</span>
    </button>
  );

  return (
    <>
      {trigger}
      <CreatePostModal
        isOpen={open}
        onClose={() => setOpen(false)}
        title={title}
        className={className}
        variant={variant}
        maxWidth={maxWidth}
        maxHeight={maxHeight}
      >
        {children}
      </CreatePostModal>
    </>
  );
}
