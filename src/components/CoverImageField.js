'use client';

import { useEffect, useId, useRef, useState } from 'react';

/**
 * Compact cover image picker with a live thumbnail and Remove button.
 * Keeps a normal <input type="file" name="image"> so multipart <form>
 * submission and native `required` validation work unchanged.
 */
export default function CoverImageField({
  name = 'image',
  label = 'Cover image',
  required = false,
  helper = 'Top banner only — drop photos into the body to place them between text.',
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
    <div className="cover-image-field">
      <div className="cover-image-field__row">
        <span className="muted cover-image-field__label">
          {label} {required ? '(required)' : '(optional)'}
        </span>
        <label htmlFor={inputId} className="cover-image-field__trigger">
          <span>{preview ? 'Change image' : '+ Choose image'}</span>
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
          <button type="button" className="cover-image-field__clear" onClick={clear}>
            Remove
          </button>
        ) : null}
      </div>
      {preview ? (
        <div className="cover-image-field__preview">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={preview.url} alt="Cover preview" />
          <span className="muted" title={preview.name}>{preview.name}</span>
        </div>
      ) : helper ? (
        <div className="muted cover-image-field__helper">{helper}</div>
      ) : null}
    </div>
  );
}
