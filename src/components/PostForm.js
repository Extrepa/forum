'use client';

import { useRef, useState } from 'react';
import ComposerBody from './ComposerBody';
import CoverImageField from './CoverImageField';
import {
  formatDateTimeLocalInputInForumTime,
  getCurrentDateTimeLocalInputInForumTime
} from '../lib/dates';

export default function PostForm({
  action,
  titleLabel,
  bodyLabel,
  buttonLabel,
  showDate = false,
  showOptionalEndDate = false,
  endDateLabel = 'End date and time (optional)',
  titleRequired = true,
  bodyRequired = true,
  showImage = false,
  allowImageUploads = true,
  allowMarkdownUpload = true,
  initialData,
  showNomadVisibilityToggle = false
}) {
  const bodyRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [useEndDate, setUseEndDate] = useState(Boolean(initialData?.ends_at));
  const [nomadOnly, setNomadOnly] = useState(Boolean(initialData?.visibility_scope === 'nomads'));

  const shouldShowImageInput = showImage && allowImageUploads;

  return (
    <form action={action} method="post" encType="multipart/form-data">
      <label>
        <div className="muted">{titleLabel}</div>
        <input name="title" placeholder={titleLabel || 'Title'} required={titleRequired} defaultValue={initialData?.title || ''} />
      </label>
      {showDate ? (
        <>
          <label>
            <div className="muted">Date and time</div>
            <input
              name="starts_at"
              type="datetime-local"
              required
              defaultValue={initialData?.starts_at ? formatDateTimeLocalInputInForumTime(initialData.starts_at) : getCurrentDateTimeLocalInputInForumTime()}
            />
          </label>
          {showOptionalEndDate ? (
            <>
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <input
                  type="checkbox"
                  checked={useEndDate}
                  onChange={(e) => setUseEndDate(e.target.checked)}
                />
                <span>{endDateLabel}</span>
              </label>
              {useEndDate ? (
                <label>
                  <div className="muted">End date and time</div>
                  <input
                    name="ends_at"
                    type="datetime-local"
                    defaultValue={initialData?.ends_at ? formatDateTimeLocalInputInForumTime(initialData.ends_at) : ''}
                  />
                </label>
              ) : null}
            </>
          ) : null}
        </>
      ) : null}
      {showNomadVisibilityToggle ? (
        <label style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          <input
            type="checkbox"
            name="visibility_scope_nomads"
            value="1"
            checked={nomadOnly}
            onChange={(event) => setNomadOnly(event.target.checked)}
          />
          <span className="muted">Nomads-only</span>
        </label>
      ) : null}
      <ComposerBody
        label={bodyLabel}
        placeholder={bodyLabel || 'Share the details...'}
        required={bodyRequired}
        defaultValue={initialData?.body || initialData?.details || ''}
        bodyRef={bodyRef}
        allowImages={allowImageUploads}
        allowMarkdownImport={allowMarkdownUpload}
        coverSlot={
          showImage ? (
            shouldShowImageInput ? (
              <CoverImageField label="Cover image" />
            ) : (
              <span className="muted image-note">Image uploads disabled</span>
            )
          ) : null
        }
        onBusyChange={setBusy}
      />
      <div className="composer-actions">
        <button type="submit" disabled={busy}>
          {busy ? 'Uploading images…' : buttonLabel}
        </button>
      </div>
    </form>
  );
}
