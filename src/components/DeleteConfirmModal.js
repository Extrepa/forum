'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

export default function DeleteConfirmModal({
  isOpen,
  onClose,
  onConfirm,
  itemType = 'post',
  title = null,
  message = null,
  confirmLabel = 'Delete',
  busy = false,
}) {
  const modalRef = useRef(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (isOpen) {
      const handleEscape = (e) => {
        if (e.key === 'Escape' && !busy) {
          onClose();
        }
      };
      document.addEventListener('keydown', handleEscape);
      return () => document.removeEventListener('keydown', handleEscape);
    }
  }, [isOpen, onClose, busy]);

  if (!mounted || !isOpen) return null;

  const resolvedTitle = title || `Delete ${itemType}?`;
  const resolvedMessage = message || `Are you sure you want to delete this ${itemType}? This will hide it from view in the goo. This action cannot be undone.`;

  return createPortal(
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.7)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 12000,
        padding: '20px'
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) {
          onClose();
        }
      }}
    >
      <div
        ref={modalRef}
        className="card"
        style={{
          maxWidth: '500px',
          width: '100%',
          padding: '24px',
          height: 'auto',
          minHeight: 0,
          maxHeight: 'min(85vh, 420px)',
          overflow: 'auto'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="section-title" style={{ marginTop: 0 }}>{resolvedTitle}</h3>
        <p style={{ marginBottom: '20px', color: 'var(--muted)' }}>
          {resolvedMessage}
        </p>
        <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end' }}>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="button"
            style={{
              background: 'rgba(2, 7, 10, 0.6)',
              color: 'var(--ink)',
              border: '1px solid rgba(52, 225, 255, 0.3)',
              opacity: busy ? 0.6 : 1,
              cursor: busy ? 'not-allowed' : 'pointer',
            }}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className="button"
            style={{
              background: 'rgba(255, 52, 52, 0.2)',
              borderColor: 'rgba(255, 52, 52, 0.5)',
              color: '#ff6b6b',
              opacity: busy ? 0.6 : 1,
              cursor: busy ? 'not-allowed' : 'pointer',
            }}
          >
            {busy ? 'Working…' : confirmLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
