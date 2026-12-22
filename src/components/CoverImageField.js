'use client';

import { useEffect, useRef, useState } from 'react';

/**
 * Cover image picker with a live thumbnail and a Remove button.
 * Renders a normal <input type="file" name="image"> so the surrounding
 * multipart <form> submits it exactly like before.
 */
export default function CoverImageField({
  name = 'image',
  label = 'Cover image',
  required = false,
  helper = 'Shown at the top of the post. To place pictures inside the text, drop them into the body below.',
}) {
  const inputRef = useRef(null);
  const [preview, setPreview] = useState(null);

  useEffect(() => {
    return () => {
      if (preview?.url) URL.revokeObjectURL(preview.url);
    };
  }, [preview]);

  const handleChange = (event) => {
    const file = event.target.files?.[0];
    if (file && file.type?.startsWith('image/')) {
      setPreview({ url: URL.createObjectURL(file), name: file.name, size: file.size });
    } else {
      setPreview(null);
    }
  };

  const clear = () => {
    if (inputRef.current) inputRef.current.value = '';
    setPreview(null);
  };

  const inputId = `cover-image-${name}`;

  return (
    <div className="cover-image-field">
      <label htmlFor={inputId} className="muted">
        {label} {required ? '(required)' : '(optional)'}
      </label>
      <input
        id={inputId}
        ref={inputRef}
        name={name}
        type="file"
        accept="image/*"
        required={required}
        onChange={handleChange}
      />
      {preview ? (
        <div className="cover-image-field__preview">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={preview.url} alt="Cover preview" />
          <div className="cover-image-field__meta">
            <span className="muted" title={preview.name}>{preview.name}</span>
            <button type="button" className="ghost mini" onClick={clear}>
              Remove
            </button>
          </div>
        </div>
      ) : null}
      {helper ? <div className="muted cover-image-field__helper">{helper}</div> : null}
    </div>
  );
}
