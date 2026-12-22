'use client';

import { useRef, useState } from 'react';
import ComposerBody from './ComposerBody';
import CoverImageField from './CoverImageField';

const UPDATE_TEMPLATE = `### Update
- 

### Notes
- 

### Links
- 
`;

export default function DevLogForm({ logId, initialData, allowImageUploads = true }) {
  const bodyRef = useRef(null);
  const bodyComponentRef = useRef(null);
  const [busy, setBusy] = useState(false);

  const insertTemplate = () => {
    const existing = String(bodyRef.current?.value || '').trim();
    if (!existing) {
      bodyComponentRef.current?.setValue?.(UPDATE_TEMPLATE);
      bodyRef.current?.focus?.();
      return;
    }
    if (window.confirm('Append the quick-update template to your current text?')) {
      bodyComponentRef.current?.setValue?.(`${existing}\n\n${UPDATE_TEMPLATE}`);
      bodyRef.current?.focus?.();
    }
  };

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

      <ComposerBody
        label="Body"
        placeholder="Write your post... (Markdown supported — drag or paste images anywhere)"
        required
        defaultValue={initialData?.body || ''}
        bodyRef={bodyRef}
        componentRef={bodyComponentRef}
        minHeight={300}
        allowImages={allowImageUploads}
        onBusyChange={setBusy}
        coverSlot={
          allowImageUploads ? (
            <CoverImageField label="Cover image" />
          ) : (
            <span className="muted image-note">Image uploads disabled</span>
          )
        }
        headerExtra={
          <button
            type="button"
            className="composer-mini-pill"
            onClick={insertTemplate}
            title="Insert the quick-update Markdown template"
          >
            + Template
          </button>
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
