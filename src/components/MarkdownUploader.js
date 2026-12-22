'use client';

import { useId, useRef, useState } from 'react';
import { setNativeValue } from '../lib/formatting';
import { extractDroppedFiles } from '../lib/inlineImages';

const MAX_SIZE = 5 * 1024 * 1024;
const ALLOWED_EXTENSIONS = ['.md', '.markdown'];

export default function MarkdownUploader({
  targetRef,
  onContentLoaded,
  onBundleLoaded,
  label = 'Upload Markdown file (optional)',
  helper,
  disabled = false,
  compact = false,
}) {
  const [fileName, setFileName] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef(null);
  const inputId = useId();

  const clearSelection = () => {
    setFileName(null);
    setError(null);
    setLoading(false);
    if (inputRef.current) {
      inputRef.current.value = '';
    }
  };

  const handleChange = (event) => {
    const fileList = event.target?.files;
    if (!fileList || fileList.length === 0) {
      clearSelection();
      return;
    }
    const { markdownFile, imageFiles } = extractDroppedFiles(fileList);
    const file = markdownFile || fileList[0];
    const extension = file.name.slice(file.name.lastIndexOf('.')).toLowerCase();
    if (!ALLOWED_EXTENSIONS.includes(extension)) {
      setError('Please select a .md or .markdown file (you can also include screenshots).');
      setFileName(null);
      if (inputRef.current) inputRef.current.value = '';
      setLoading(false);
      return;
    }
    if (file.size > MAX_SIZE) {
      const sizeMB = (file.size / (1024 * 1024)).toFixed(2);
      setError(`File is too large (${sizeMB}MB). Maximum is 5MB.`);
      setFileName(null);
      if (inputRef.current) inputRef.current.value = '';
      setLoading(false);
      return;
    }
    setError(null);
    setFileName(imageFiles.length > 0 ? `${file.name} + ${imageFiles.length} img` : file.name);
    setLoading(true);
    const reader = new FileReader();
    reader.onload = (loadEvent) => {
      const content = String(loadEvent.target?.result || '');
      if (onBundleLoaded) {
        onBundleLoaded({ content, imageFiles });
      } else {
        if (targetRef?.current) {
          setNativeValue(targetRef.current, content);
          targetRef.current.dispatchEvent(new Event('input', { bubbles: true }));
        }
        onContentLoaded?.(content);
      }
      setLoading(false);
    };
    reader.onerror = () => {
      setError('Error reading file. Please try again.');
      setFileName(null);
      setLoading(false);
    };
    reader.readAsText(file);
  };

  if (compact) {
    return (
      <div className="md-upload-compact">
        <label htmlFor={inputId} className="composer-chip-btn" title="Import a .md file — or multi-select a .md file + its screenshots together">
          <span>{loading ? 'Loading…' : fileName ? `✓ ${fileName}` : '+ Import .md'}</span>
          <input
            id={inputId}
            ref={inputRef}
            type="file"
            accept=".md,.markdown,image/*"
            multiple
            onChange={handleChange}
            disabled={disabled}
            className="cover-image-field__native"
          />
        </label>
        {fileName ? (
          <button
            type="button"
            onClick={clearSelection}
            className="cover-image-field__clear"
            title="Clear imported file name"
          >
            ×
          </button>
        ) : null}
        {error ? <span className="md-upload-compact__error">{error}</span> : null}
      </div>
    );
  }

  return (
    <label className="markdown-upload" style={{ display: 'block' }}>
      <div className="muted" style={{ marginBottom: '6px' }}>{label}</div>
      <input
        ref={inputRef}
        type="file"
        accept=".md,.markdown"
        onChange={handleChange}
        disabled={disabled}
      />
      {loading ? (
        <div className="muted" style={{ fontSize: '13px', marginTop: '6px' }}>Loading...</div>
      ) : null}
      {fileName ? (
        <div className="muted" style={{ fontSize: '13px', marginTop: '6px', display: 'flex', gap: '8px', alignItems: 'center' }}>
          <span>✓ {fileName}</span>
          <button
            type="button"
            onClick={clearSelection}
            className="button ghost mini"
            style={{ padding: '2px 6px' }}
          >
            Clear
          </button>
        </div>
      ) : null}
      {error ? (
        <div className="notice" style={{ marginTop: '6px' }}>{error}</div>
      ) : null}
      {helper ? <div className="muted" style={{ fontSize: '12px', marginTop: '4px' }}>{helper}</div> : null}
    </label>
  );
}
