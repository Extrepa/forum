'use client';

import { useEffect, useId, useRef, useState } from 'react';

/**
 * Compact inline cover image picker with a live thumbnail (only when chosen)
 * and Remove button. Keeps a normal <input type="file" name="image"> so
 * multipart <form> submission and native `required` validation work unchanged.
 */
export default function CoverImageField({
  name = 'image',
  label = 'Cover',
  required = false,
  tooltip = 'Top banner image — drop photos into the body to place them between text.',
}) {
  const inputRef = useRef(null);
  const inputId = useId();
  const [preview, setPreview] = useState(null);

  useEffect(() => {
    return () => {
      if (preview?.url) URL.revokeObjectURL(preview.url);
    };
  }, [preview]);

  const handleChange = (event) => {
    const file = event.target.files?.[0];
    if (file && file.type?.startsWith('image/')) {
      setPreview({ url: URL.createObjectURL(file), name: file.name });
    } else {
      setPreview(null);
    }
  };

  const clear = () => {
    if (inputRef.current) inputRef.current.value = '';
    setPreview(null);
  };

  return (
    <div className="cover-image-field" data-cover-preview-url={preview?.url || ''}>
      <div className="cover-image-field__row">
        <label htmlFor={inputId} className="composer-chip-btn" title={tooltip}>
          <span>{preview ? `✓ ${label}` : `+ ${label}${required ? ' *' : ''}`}</span>
          <input
            id={inputId}
            ref={inputRef}
            name={name}
            type="file"
            accept="image/*"
            required={required}
            onChange={handleChange}
            className="cover-image-field__native"
          />
        </label>
        {preview ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="cover-image-field__mini-thumb" src={preview.url} alt="Cover preview" />
            <span className="muted cover-image-field__name" title={preview.name}>{preview.name}</span>
            <button type="button" className="cover-image-field__clear" onClick={clear} title="Remove cover image">
              ×
            </button>
          </>
        ) : null}
      </div>
    </div>
  );
}
