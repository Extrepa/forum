'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
import Link from 'next/link';
import CreatePostModal from './CreatePostModal';
import DeleteConfirmModal from './DeleteConfirmModal';
import FormattedDate from './FormattedDate';
import ErrlSelect from './ErrlSelect';
import { PROFILE_GALLERY_DISPLAY_LIMIT } from '../lib/mediaLimits';

function isSvgKey(key) {
  return String(key || '').toLowerCase().endsWith('.svg');
}

export default function AccountMediaLibraryModal({
  isOpen,
  onClose,
  initialTab = 'photos',
  galleryEntries = [],
  userAvatarKey = null,
  onGalleryChanged,
}) {
  const [activeTab, setActiveTab] = useState(initialTab);
  const [photos, setPhotos] = useState([]);
  const [errls, setErrls] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [filterMode, setFilterMode] = useState('all'); // 'all' | 'in_gallery'
  const [roomFilter, setRoomFilter] = useState('all');
  const [selected, setSelected] = useState(null); // { kind: 'photo'|'errl'|'avatar', item }
  const [captionDraft, setCaptionDraft] = useState('');
  const [actionBusy, setActionBusy] = useState(false);
  const [actionFeedback, setActionFeedback] = useState(null);
  const [pendingConfirm, setPendingConfirm] = useState(null);

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab || 'photos');
      setSelected(null);
      setActionFeedback(null);
    }
  }, [isOpen, initialTab]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [photosRes, errlsRes] = await Promise.all([
        fetch('/api/account/posted-media', { cache: 'no-store' }),
        fetch('/api/account/errl-designs', { cache: 'no-store' }),
      ]);
      if (photosRes.ok) {
        const data = await photosRes.json();
        setPhotos(Array.isArray(data.items) ? data.items : []);
      } else {
        setPhotos([]);
      }
      if (errlsRes.ok) {
        const data = await errlsRes.json();
        setErrls(Array.isArray(data.designs) ? data.designs : []);
      } else {
        setErrls([]);
      }
    } catch {
      setError('Could not load your media library right now.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isOpen) {
      loadData();
    }
  }, [isOpen, loadData]);

  const galleryByKey = useMemo(() => {
    const map = new Map();
    for (const g of galleryEntries || []) {
      if (g?.image_key) map.set(g.image_key, g);
    }
    return map;
  }, [galleryEntries]);

  const roomOptions = useMemo(() => {
    const set = new Set();
    for (const p of photos) {
      if (p.sourceLabel) set.add(p.sourceLabel);
    }
    return Array.from(set).sort();
  }, [photos]);

  const filteredPhotos = useMemo(() => {
    return photos.filter((p) => {
      const inGal = galleryByKey.has(p.imageKey);
      if (filterMode === 'in_gallery' && !inGal) return false;
      if (roomFilter !== 'all' && p.sourceLabel !== roomFilter) return false;
      return true;
    });
  }, [photos, galleryByKey, filterMode, roomFilter]);

  const openItem = (kind, item) => {
    const key = kind === 'photo' ? item.imageKey : kind === 'errl' ? item.svg_key : userAvatarKey;
    const gal = galleryByKey.get(key) || null;
    setSelected({ kind, item, imageKey: key });
    setCaptionDraft(gal?.caption || (kind === 'errl' ? item.name : '') || '');
    setActionFeedback(null);
  };

  const galleryCount = galleryEntries.length;
  const selectedGalleryEntry = selected?.imageKey ? galleryByKey.get(selected.imageKey) || null : null;

  const handleAddToGallery = async () => {
    if (!selected?.imageKey || actionBusy) return;
    setActionBusy(true);
    setActionFeedback(null);
    try {
      const res = await fetch('/api/account/gallery', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          image_key: selected.imageKey,
          caption: captionDraft.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setActionFeedback({ type: 'error', text: data.error || 'Could not add to Profile Gallery.' });
        return;
      }
      setActionFeedback({ type: 'success', text: 'Added to Profile Gallery!' });
      if (onGalleryChanged) await onGalleryChanged();
    } catch {
      setActionFeedback({ type: 'error', text: 'Network error. Please try again.' });
    } finally {
      setActionBusy(false);
    }
  };

  const handleSaveCaption = async () => {
    if (!selectedGalleryEntry || actionBusy) return;
    setActionBusy(true);
    setActionFeedback(null);
    try {
      const res = await fetch(`/api/account/gallery/${encodeURIComponent(selectedGalleryEntry.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ caption: captionDraft.trim(), setCover: false }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setActionFeedback({ type: 'error', text: data.error || 'Failed to update caption.' });
        return;
      }
      setActionFeedback({ type: 'success', text: 'Caption updated!' });
      if (onGalleryChanged) await onGalleryChanged();
    } catch {
      setActionFeedback({ type: 'error', text: 'Network error.' });
    } finally {
      setActionBusy(false);
    }
  };

  const handleSetCover = async () => {
    if (!selectedGalleryEntry || actionBusy) return;
    setActionBusy(true);
    setActionFeedback(null);
    try {
      const res = await fetch(`/api/account/gallery/${encodeURIComponent(selectedGalleryEntry.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ setCover: true }),
      });
      if (!res.ok) {
        setActionFeedback({ type: 'error', text: 'Failed to set cover photo.' });
        return;
      }
      setActionFeedback({ type: 'success', text: 'Set as profile cover!' });
      if (onGalleryChanged) await onGalleryChanged();
    } catch {
      setActionFeedback({ type: 'error', text: 'Network error.' });
    } finally {
      setActionBusy(false);
    }
  };

  const executeConfirmedDelete = async () => {
    if (!pendingConfirm || actionBusy) return;
    setActionBusy(true);
    setActionFeedback(null);
    try {
      if (pendingConfirm.kind === 'remove_gallery') {
        const res = await fetch(`/api/account/gallery/${encodeURIComponent(pendingConfirm.galleryId)}`, {
          method: 'DELETE',
        });
        if (!res.ok) {
          setActionFeedback({ type: 'error', text: 'Could not remove from Gallery.' });
          return;
        }
        setActionFeedback({ type: 'success', text: 'Removed from Profile Gallery (original stays safe).' });
        if (onGalleryChanged) await onGalleryChanged();
      } else if (pendingConfirm.kind === 'delete_errl') {
        const res = await fetch(`/api/account/errl-designs/${encodeURIComponent(pendingConfirm.designId)}`, {
          method: 'DELETE',
        });
        if (!res.ok) {
          setActionFeedback({ type: 'error', text: 'Could not delete saved Errl.' });
          return;
        }
        setErrls((prev) => prev.filter((e) => e.id !== pendingConfirm.designId));
        setSelected(null);
        if (onGalleryChanged) await onGalleryChanged();
      }
      setPendingConfirm(null);
    } finally {
      setActionBusy(false);
    }
  };

  return (
    <>
      <CreatePostModal
        isOpen={isOpen}
        onClose={onClose}
        title="My Forum Photos & Errls"
        className="account-media-library-modal"
        variant="wide"
        maxWidth="880px"
        maxHeight="90vh"
        confirmOnUnsavedChanges={false}
      >
        <div className="media-lib">
          <div className="media-lib__top">
            <div className="media-lib__tabs" role="tablist" aria-label="Media library tabs">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'photos'}
                className={`media-lib__tab${activeTab === 'photos' ? ' is-active' : ''}`}
                onClick={() => { setActiveTab('photos'); setSelected(null); }}
              >
                Forum Photos ({photos.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'errls'}
                className={`media-lib__tab${activeTab === 'errls' ? ' is-active' : ''}`}
                onClick={() => { setActiveTab('errls'); setSelected(null); }}
              >
                My Errls ({errls.length + (userAvatarKey ? 1 : 0)})
              </button>
            </div>
            <span className="media-lib__counter">
              On Profile: <strong>{galleryCount} / {PROFILE_GALLERY_DISPLAY_LIMIT}</strong>
            </span>
          </div>

          {activeTab === 'photos' && !selected ? (
            <div className="media-lib__filters">
              <button
                type="button"
                className={`media-lib__pill${filterMode === 'all' ? ' is-active' : ''}`}
                onClick={() => setFilterMode('all')}
              >
                All
              </button>
              <button
                type="button"
                className={`media-lib__pill${filterMode === 'in_gallery' ? ' is-active' : ''}`}
                onClick={() => setFilterMode('in_gallery')}
              >
                On Profile
              </button>
              {roomOptions.length > 1 ? (
                <ErrlSelect
                  className="errl-select--compact errl-select--inline media-lib__room-select"
                  value={roomFilter}
                  ariaLabel="Filter by forum room"
                  options={[
                    { value: 'all', label: 'All rooms' },
                    ...roomOptions.map((room) => ({ value: room, label: room })),
                  ]}
                  onChange={(val) => setRoomFilter(val)}
                />
              ) : null}
            </div>
          ) : null}

          {error ? <div className="errl-studio-notice is-error">{error}</div> : null}

          {selected ? (
            <div className="media-lib__detail">
              <button
                type="button"
                className="media-lib__back"
                onClick={() => { setSelected(null); setActionFeedback(null); }}
              >
                ← Back to {activeTab === 'photos' ? 'Forum Photos' : 'My Errls'}
              </button>

              <div className={`media-lib__preview-box${isSvgKey(selected.imageKey) ? ' is-svg' : ''}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`/api/media/${selected.imageKey}`}
                  alt={selected.kind === 'errl' ? selected.item.name : selected.item?.sourceTitle || 'Media preview'}
                  style={{
                    maxWidth: '100%',
                    maxHeight: '340px',
                    objectFit: 'contain',
                    display: 'block',
                    borderRadius: '8px',
                  }}
                />
              </div>

              <div className="media-lib__meta">
                {selected.kind === 'photo' ? (
                  <>
                    <div className="media-lib__title">{selected.item.sourceTitle}</div>
                    <div className="muted" style={{ fontSize: '12px' }}>
                      {selected.item.sourceLabel}
                      {selected.item.createdAt ? (
                        <> · <FormattedDate timestamp={selected.item.createdAt} /></>
                      ) : null}
                    </div>
                  </>
                ) : selected.kind === 'errl' ? (
                  <>
                    <div className="media-lib__title">{selected.item.name}</div>
                    <div className="muted" style={{ fontSize: '12px' }}>
                      {selected.item.piece_count} pieces · Saved in Errl Designer
                      {selected.item.updated_at ? (
                        <> · <FormattedDate timestamp={selected.item.updated_at} /></>
                      ) : null}
                    </div>
                  </>
                ) : (
                  <div className="media-lib__title">Current Forum Avatar</div>
                )}
              </div>

              <label className="media-lib__caption-field">
                <span>Profile Gallery caption (optional)</span>
                <input
                  type="text"
                  maxLength={500}
                  value={captionDraft}
                  onChange={(e) => setCaptionDraft(e.target.value)}
                  placeholder="Shown under this item on your Profile Gallery"
                />
              </label>

              <div className="media-lib__actions">
                {selectedGalleryEntry ? (
                  <>
                    <button
                      type="button"
                      className="errl-studio-save-btn errl-studio-save-btn--sm"
                      onClick={handleSaveCaption}
                      disabled={actionBusy}
                    >
                      Save caption
                    </button>
                    <button
                      type="button"
                      className="errl-studio-reset-btn"
                      onClick={handleSetCover}
                      disabled={actionBusy || selectedGalleryEntry.is_cover}
                    >
                      {selectedGalleryEntry.is_cover ? 'Profile Cover' : 'Set as Cover'}
                    </button>
                    <button
                      type="button"
                      className="errl-studio-reset-btn errl-studio-reset-btn--danger"
                      onClick={() =>
                        setPendingConfirm({
                          kind: 'remove_gallery',
                          galleryId: selectedGalleryEntry.id,
                          title: 'Remove from Profile Gallery?',
                          message:
                            selected.kind === 'photo'
                              ? 'This only hides the photo from your Profile Gallery. Your original forum post stays untouched.'
                              : 'This only hides the design from your Profile Gallery. Your saved Errl stays in your library.',
                          confirmLabel: 'Remove',
                        })
                      }
                      disabled={actionBusy}
                    >
                      Remove from Profile Gallery
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    className="errl-studio-save-btn errl-studio-save-btn--sm"
                    onClick={handleAddToGallery}
                    disabled={actionBusy || galleryCount >= PROFILE_GALLERY_DISPLAY_LIMIT}
                  >
                    {galleryCount >= PROFILE_GALLERY_DISPLAY_LIMIT
                      ? `Gallery Full (${PROFILE_GALLERY_DISPLAY_LIMIT}/${PROFILE_GALLERY_DISPLAY_LIMIT})`
                      : 'Display on Profile Gallery'}
                  </button>
                )}

                {selected.kind === 'photo' && selected.item.sourceHref ? (
                  <Link
                    href={selected.item.sourceHref}
                    className="errl-studio-reset-btn"
                    onClick={onClose}
                  >
                    Open Post to Edit / Remove ↗
                  </Link>
                ) : null}

                {selected.kind === 'errl' ? (
                  <>
                    <a
                      href={`https://errl.wtf/errl-designer/?design=${encodeURIComponent(selected.item.id)}`}
                      className="errl-studio-reset-btn"
                    >
                      Open in Errl Designer ↗
                    </a>
                    <button
                      type="button"
                      className="errl-studio-reset-btn errl-studio-reset-btn--danger"
                      onClick={() =>
                        setPendingConfirm({
                          kind: 'delete_errl',
                          designId: selected.item.id,
                          title: 'Delete saved Errl?',
                          message: `Delete "${selected.item.name}" from your saved Errls library? If it is displayed on your Profile Gallery, it will be removed there too.`,
                          confirmLabel: 'Delete Errl',
                        })
                      }
                      disabled={actionBusy}
                    >
                      Delete Saved Errl
                    </button>
                  </>
                ) : null}
              </div>

              {selected.kind === 'photo' ? (
                <p className="muted" style={{ fontSize: '11.5px', margin: 0 }}>
                  To delete this photo permanently from the forum, open the original post and use its Edit modal.
                </p>
              ) : null}

              {actionFeedback ? (
                <div className={`errl-studio-notice${actionFeedback.type === 'error' ? ' is-error' : ''}`}>
                  {actionFeedback.text}
                </div>
              ) : null}
            </div>
          ) : loading ? (
            <div className="muted" style={{ padding: '24px 0', textAlign: 'center' }}>Loading your library…</div>
          ) : activeTab === 'photos' ? (
            filteredPhotos.length > 0 ? (
              <div className="media-lib__grid">
                {filteredPhotos.map((item) => {
                  const inGal = galleryByKey.has(item.imageKey);
                  const isCov = galleryByKey.get(item.imageKey)?.is_cover;
                  return (
                    <button
                      key={item.imageKey}
                      type="button"
                      className={`media-lib__tile${inGal ? ' is-pinned' : ''}`}
                      onClick={() => openItem('photo', item)}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={item.url} alt={item.sourceTitle} />
                      <span className="media-lib__badge">{item.sourceLabel}</span>
                      {inGal ? (
                        <span className="media-lib__pin-dot">{isCov ? 'Cover' : 'On Profile'}</span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="muted" style={{ padding: '24px 0', textAlign: 'center', fontSize: '13px' }}>
                {filterMode === 'in_gallery'
                  ? 'No forum photos are currently displayed on your Profile Gallery.'
                  : 'No photos found in your forum posts yet. Attach or paste an image in any post and it will show up here.'}
              </div>
            )
          ) : (
            <div className="media-lib__grid">
              {userAvatarKey ? (
                <button
                  type="button"
                  className={`media-lib__tile is-svg${galleryByKey.has(userAvatarKey) ? ' is-pinned' : ''}`}
                  onClick={() => openItem('avatar', { name: 'Current Avatar' })}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/api/media/${userAvatarKey}`} alt="Current avatar" />
                  <span className="media-lib__badge">Active Avatar</span>
                  {galleryByKey.has(userAvatarKey) ? (
                    <span className="media-lib__pin-dot">On Profile</span>
                  ) : null}
                </button>
              ) : null}
              {errls.map((design) => {
                const inGal = galleryByKey.has(design.svg_key);
                const isCov = galleryByKey.get(design.svg_key)?.is_cover;
                return (
                  <button
                    key={design.id}
                    type="button"
                    className={`media-lib__tile is-svg${inGal ? ' is-pinned' : ''}`}
                    onClick={() => openItem('errl', design)}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={design.url} alt={design.name} />
                    <span className="media-lib__badge">{design.name}</span>
                    {inGal ? (
                      <span className="media-lib__pin-dot">{isCov ? 'Cover' : 'On Profile'}</span>
                    ) : null}
                  </button>
                );
              })}
              {!userAvatarKey && errls.length === 0 ? (
                <div className="muted" style={{ gridColumn: '1 / -1', padding: '24px 0', textAlign: 'center', fontSize: '13px' }}>
                  No saved Errl designs yet. Create and save one in{' '}
                  <a href="https://errl.wtf/errl-designer/" style={{ color: 'var(--accent)' }}>Errl Designer ↗</a>{' '}
                  while signed in and it will sync right here!
                </div>
              ) : null}
            </div>
          )}
        </div>
      </CreatePostModal>

      <DeleteConfirmModal
        isOpen={Boolean(pendingConfirm)}
        onClose={() => setPendingConfirm(null)}
        onConfirm={executeConfirmedDelete}
        title={pendingConfirm?.title || 'Are you sure?'}
        message={pendingConfirm?.message || ''}
        confirmLabel={pendingConfirm?.confirmLabel || 'Delete'}
        busy={actionBusy}
      />
    </>
  );
}
