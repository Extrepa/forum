'use client';

import { useRef, useState } from 'react';
import ComposerBody from './ComposerBody';
import CoverImageField from './CoverImageField';

export default function GenericPostForm({
  action,
  type,
  allowedTypes,
  hiddenFields,
  titleLabel = 'Title',
  titlePlaceholder = 'Title',
  bodyLabel = 'Body',
  bodyPlaceholder = 'Write something...',
  buttonLabel = 'Post',
  requireImage = false,
  showImage = false,
  allowImageUploads = true,
  allowMarkdownUpload = true,
  showPrivateToggle = true,
  defaultPrivate = false,
  titleRequired = false,
  bodyRequired = true,
  showNomadVisibilityToggle = false,
}) {
  const bodyRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [selectedType, setSelectedType] = useState(type || (allowedTypes && allowedTypes.length > 0 ? allowedTypes[0] : ''));
  const [nomadOnly, setNomadOnly] = useState(false);

  // Type label mapping for display
  const typeLabels = {
    'nomads': 'Nomad section-only',
    'lore': 'Lore',
    'memories': 'Memories',
    'bugs': 'Bugs',
    'rant': 'Rant',
    'art': 'Art',
    'nostalgia': 'Nostalgia',
    'about': 'About'
  };

  // Type-specific configurations for dynamic labels and placeholders
  const typeConfigs = {
    'lore': {
      titlePlaceholder: 'The story, the legend...',
      bodyLabel: 'Lore',
      bodyPlaceholder: 'Write the lore... Share the story that followed us home.',
      buttonLabel: 'Post Lore'
    },
    'memories': {
      titlePlaceholder: 'A moment in time...',
      bodyLabel: 'Memory',
      bodyPlaceholder: 'Share the memory... What moment do you want to preserve?',
      buttonLabel: 'Post Memory'
    },
    'bugs': {
      titlePlaceholder: 'Short summary',
      bodyLabel: 'Bug Details',
      bodyPlaceholder: 'What happened? What did you expect? Steps to reproduce? Screenshots/links?',
      buttonLabel: 'Report Bug'
    },
    'rant': {
      titlePlaceholder: 'What\'s on your mind?',
      bodyLabel: 'Rant',
      bodyPlaceholder: 'Let it out... What\'s got you fired up?',
      buttonLabel: 'Post Rant'
    },
    'art': {
      titlePlaceholder: 'Untitled',
      bodyLabel: 'Caption (optional)',
      bodyPlaceholder: 'Add a caption (optional)',
      buttonLabel: 'Post Art'
    },
    'nostalgia': {
      titlePlaceholder: 'A blast from the past...',
      bodyLabel: 'Caption (optional)',
      bodyPlaceholder: 'What does this remind you of? Share the nostalgia...',
      buttonLabel: 'Post Nostalgia'
    }
  };

  // Get dynamic values based on selected type, fallback to props
  const currentConfig = typeConfigs[selectedType] || {};
  const dynamicTitlePlaceholder = allowedTypes && allowedTypes.length > 1 
    ? (currentConfig.titlePlaceholder || titlePlaceholder)
    : titlePlaceholder;
  const dynamicBodyLabel = allowedTypes && allowedTypes.length > 1
    ? (currentConfig.bodyLabel || bodyLabel)
    : bodyLabel;
  const dynamicBodyPlaceholder = allowedTypes && allowedTypes.length > 1
    ? (currentConfig.bodyPlaceholder || bodyPlaceholder)
    : bodyPlaceholder;
  const dynamicButtonLabel = allowedTypes && allowedTypes.length > 1
    ? (currentConfig.buttonLabel || buttonLabel)
    : buttonLabel;

  const showImageField = showImage && allowImageUploads;
  const showImageDisabled = showImage && !allowImageUploads;

  return (
    <form action={action} method="post" encType="multipart/form-data">
      {hiddenFields
        ? Object.entries(hiddenFields).map(([name, value]) => (
            <input key={name} type="hidden" name={name} value={String(value)} />
          ))
        : null}
      {allowedTypes && allowedTypes.length > 1 ? (
        <label>
          <div className="muted">Post type</div>
          <select 
            name="type" 
            value={selectedType} 
            onChange={(e) => setSelectedType(e.target.value)}
            required
          >
            {allowedTypes.map(t => (
              <option key={t} value={t}>{typeLabels[t] || t}</option>
            ))}
          </select>
        </label>
      ) : (
        <input type="hidden" name="type" value={type || selectedType} />
      )}

      <label>
        <div className="muted">{titleLabel}</div>
        <input name="title" placeholder={dynamicTitlePlaceholder} required={titleRequired} />
      </label>

      {showPrivateToggle ? (
        <label style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <input type="checkbox" name="is_private" value="1" defaultChecked={defaultPrivate} />
          <span className="muted">Members-only</span>
        </label>
      ) : null}
      {showNomadVisibilityToggle ? (
        <label style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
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
        label={dynamicBodyLabel}
        placeholder={dynamicBodyPlaceholder}
        required={bodyRequired}
        bodyRef={bodyRef}
        minHeight={180}
        allowImages={allowImageUploads}
        allowMarkdownImport={allowMarkdownUpload}
        coverSlot={
          showImage ? (
            showImageField ? (
              <CoverImageField
                label={selectedType === 'art' ? 'Image' : 'Cover image'}
                required={selectedType === 'art' || requireImage}
              />
            ) : (
              <span className="muted image-note">Image uploads disabled</span>
            )
          ) : null
        }
        onBusyChange={setBusy}
      />

      <div className="composer-actions">
        <button type="submit" disabled={busy}>
          {busy ? 'Uploading images…' : dynamicButtonLabel}
        </button>
      </div>
    </form>
  );
}
