'use client';

import { useRef, useState } from 'react';
import ComposerBody from './ComposerBody';
import CoverImageField from './CoverImageField';

export default function PostEditForm({
  action,
  initialData,
  titleLabel = 'Title',
  bodyLabel = 'Body',
  buttonLabel = 'Update Post',
  showImage = false,
  allowImageUploads = true,
  allowMarkdownUpload = true,
}) {
  const bodyRef = useRef(null);
  const [busy, setBusy] = useState(false);

  const shouldShowImageInput = showImage && allowImageUploads;

  return (
    <form action={action} method="post" encType="multipart/form-data">
      <label>
        <div className="muted">{titleLabel}</div>
        <input 
          name="title" 
          placeholder={titleLabel} 
          required 
          defaultValue={initialData?.title || ''} 
        />
      </label>

      <ComposerBody
        label={bodyLabel}
        placeholder={bodyLabel}
        required
        defaultValue={initialData?.body || ''}
        bodyRef={bodyRef}
        minHeight={180}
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
