'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import DeleteConfirmModal from './DeleteConfirmModal';

export default function DeletePostButton({
  postId,
  postType = 'thread',
  replyId = null,
  onDeleted,
  iconOnly = false
}) {
  const router = useRouter();
  const [showModal, setShowModal] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const handleDelete = async () => {
    setIsDeleting(true);
    try {
      let url;
      if (replyId) {
        // Reply/comment deletion
        if (postType === 'thread') {
          url = `/api/forum/${postId}/replies/${replyId}/delete`;
        } else if (postType === 'project') {
          url = `/api/projects/${postId}/replies/${replyId}/delete`;
        } else if (postType === 'devlog') {
          url = `/api/devlog/${postId}/comments/${replyId}/delete`;
        } else {
          // For now, only forum threads support reply deletion
          alert('Delete not yet implemented for this post type');
          setIsDeleting(false);
          setShowModal(false);
          return;
        }
      } else {
        // Post deletion
        if (postType === 'thread') {
          url = `/api/forum/${postId}/delete`;
        } else if (postType === 'project') {
          url = `/api/projects/${postId}/delete`;
        } else if (postType === 'event') {
          url = `/api/events/${postId}/delete`;
        } else if (postType === 'music') {
          url = `/api/music/${postId}/delete`;
        } else if (postType === 'devlog') {
          url = `/api/devlog/${postId}/delete`;
        } else if (postType === 'post') {
          url = `/api/posts/${postId}/delete`;
        } else if (postType === 'timeline') {
          url = `/api/timeline/${postId}/delete`;
        } else {
          alert('Delete not yet implemented for this post type');
          setIsDeleting(false);
          setShowModal(false);
          return;
        }
      }
      
      const response = await fetch(url, {
        method: 'POST',
        credentials: 'include',
      });

      if (response.ok) {
        if (onDeleted) {
          onDeleted();
        } else {
          // Redirect or reload
          if (replyId) {
            router.refresh();
          } else {
            if (postType === 'thread') {
              router.push('/lobby');
            } else if (postType === 'project') {
              router.push('/projects');
            } else if (postType === 'event') {
              router.push('/events');
            } else if (postType === 'music') {
              router.push('/music');
            } else if (postType === 'devlog') {
              router.push('/devlog');
            } else if (postType === 'post') {
              router.push('/lore-memories');
            } else if (postType === 'timeline') {
              router.push('/announcements');
            } else {
              router.refresh();
            }
          }
        }
      } else {
        let msg = `Delete failed (${response.status})`;
        try {
          const data = await response.json();
          if (data?.error) msg = data.error;
        } catch (_) {
          // Non-JSON response (e.g. 500 HTML)
        }
        alert(msg);
      }
    } catch (e) {
      console.error('Delete error:', e);
      alert(e?.message || 'Error deleting post');
    } finally {
      setIsDeleting(false);
      setShowModal(false);
    }
  };

  const itemType = replyId ? 'reply' : postType === 'thread' ? 'thread' : 'post';

  return (
    <>
      <button
        type="button"
        onClick={() => setShowModal(true)}
        className={iconOnly ? 'button button--icon-only' : 'button post-delete-btn'}
        style={iconOnly ? {
          fontSize: '12px',
          padding: '6px 10px',
          minHeight: '44px',
          minWidth: '44px',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'rgba(255, 52, 52, 0.1)',
          borderColor: 'rgba(255, 52, 52, 0.3)',
          color: '#ff6b6b',
          position: 'relative',
          overflow: 'hidden',
          transition: 'all 0.2s ease',
        } : undefined}
        title="Delete post"
        disabled={isDeleting}
      >
        {iconOnly ? (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 6h18"></path>
            <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"></path>
            <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"></path>
            <line x1="10" y1="11" x2="10" y2="17"></line>
            <line x1="14" y1="11" x2="14" y2="17"></line>
          </svg>
        ) : (
          <span className="post-delete-btn__inner">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M3 6h18"></path>
              <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"></path>
              <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"></path>
            </svg>
            <span>{isDeleting ? 'Deleting…' : 'Delete post'}</span>
          </span>
        )}
        {iconOnly && <span className="sr-only">{isDeleting ? 'Deleting...' : 'Delete post'}</span>}
      </button>
      <DeleteConfirmModal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        onConfirm={handleDelete}
        itemType={itemType}
      />
    </>
  );
}
