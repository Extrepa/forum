'use client';

import { useRef, useState } from 'react';
import ComposerBody from './ComposerBody';
import CoverImageField from './CoverImageField';

export default function ProjectForm({ projectId, initialData, allowImageUploads = true, allowMarkdownUpload = true }) {
  const descriptionRef = useRef(null);
  const [busy, setBusy] = useState(false);

  const action = projectId ? `/api/projects/${projectId}` : '/api/projects';
  const isEdit = !!projectId;

  return (
    <form action={action} method="post" encType="multipart/form-data">
      <label>
        <div className="muted">Title</div>
        <input
          name="title"
          placeholder="Project title"
          required
          defaultValue={initialData?.title || ''}
        />
      </label>

      <label>
        <div className="muted">Status</div>
        <select name="status" required defaultValue={initialData?.status || 'active'}>
          <option value="active">Active</option>
          <option value="on-hold">On Hold</option>
          <option value="completed">Completed</option>
          <option value="archived">Archived</option>
        </select>
      </label>

      <ComposerBody
        label="Description"
        name="description"
        placeholder="Describe the idea... (bullets, links, images, whatever helps)"
        required
        defaultValue={initialData?.description || ''}
        bodyRef={descriptionRef}
        minHeight={180}
        allowImages={allowImageUploads}
        allowMarkdownImport={allowMarkdownUpload}
        coverSlot={
          allowImageUploads ? (
            <CoverImageField label="Cover image" />
          ) : (
            <span className="muted image-note">Image uploads disabled</span>
          )
        }
        onBusyChange={setBusy}
      />

      <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', margin: '2px 0' }}>
        <input
          type="checkbox"
          name="updates_enabled"
          defaultChecked={!!initialData?.updates_enabled}
          style={{ width: 'auto', minHeight: 0, margin: 0 }}
        />
        <span className="muted" style={{ fontSize: '13px' }}>Enable &quot;Project Updates&quot; log for this project</span>
      </label>

      <details className="muted">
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
        </div>
      </details>

      <div className="composer-actions">
        <button type="submit" disabled={busy}>
          {busy ? 'Uploading images…' : isEdit ? 'Update Project' : 'Create Project'}
        </button>
      </div>
    </form>
  );
}
