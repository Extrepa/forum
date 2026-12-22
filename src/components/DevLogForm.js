'use client';

import { useRef, useState } from 'react';
import ComposerBody from './ComposerBody';
import CoverImageField from './CoverImageField';

export default function DevLogForm({ logId, initialData, allowImageUploads = true }) {
  const bodyRef = useRef(null);
  const bodyComponentRef = useRef(null);
  const [quickUpdate, setQuickUpdate] = useState(false);
  const [busy, setBusy] = useState(false);

  const getBody = () => String(bodyRef.current?.value || '').trim();
  const setBody = (text) => {
    bodyComponentRef.current?.setValue?.(text);
  };

  const updateTemplate = `### Update
- 

### Notes
- 

### Links
- 
`;

  const action = logId ? `/api/devlog/${logId}` : '/api/devlog';
  const isEdit = !!logId;

  return (
    <form action={action} method="post" encType="multipart/form-data">
      <label>
        <div className="muted">Title</div>
        <input
          name="title"
          placeholder="Development post title"
          required
          defaultValue={initialData?.title || ''}
        />
      </label>

      {allowImageUploads ? (
        <CoverImageField label="Cover image" />
      ) : (
        <div className="muted image-note">Image uploads are temporarily disabled by the admin.</div>
      )}

      <ComposerBody
        label="Body"
        placeholder="Write your post... (Markdown supported)"
        required
        defaultValue={initialData?.body || ''}
        bodyRef={bodyRef}
        componentRef={bodyComponentRef}
        minHeight={320}
        allowImages={allowImageUploads}
        onBusyChange={setBusy}
        headerExtra={
          <label className="composer-inline-toggle">
            <input
              type="checkbox"
              checked={quickUpdate}
              onChange={(e) => {
                const next = e.target.checked;
                setQuickUpdate(next);
                if (next && !getBody()) {
                  setBody(updateTemplate);
                }
              }}
            />
            <span className="muted">Start from quick-update template</span>
          </label>
        }
      />

      <details className="muted composer-links">
        <summary>Links (optional)</summary>
        <div className="stack" style={{ marginTop: 10 }}>
          <label>
            <div className="muted">GitHub URL (optional)</div>
            <input
              name="github_url"
              type="url"
              placeholder="https://github.com/..."
              defaultValue={initialData?.github_url || ''}
            />
          </label>
          <label>
            <div className="muted">Demo URL (optional)</div>
            <input
              name="demo_url"
              type="url"
              placeholder="https://example.com"
              defaultValue={initialData?.demo_url || ''}
            />
          </label>
          <label>
            <div className="muted">Extra links (one per line)</div>
            <textarea
              name="links"
              placeholder={`https://...\nhttps://...`}
              defaultValue={initialData?.links || ''}
              style={{ minHeight: 90, paddingTop: 12 }}
            />
          </label>
        </div>
      </details>

      <div className="composer-actions">
        <button type="submit" disabled={busy}>
          {busy ? 'Uploading images…' : isEdit ? 'Update Post' : 'Create Post'}
        </button>
      </div>
    </form>
  );
}
