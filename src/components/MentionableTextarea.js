'use client';

import { useState, useEffect, useRef, useCallback, useImperativeHandle, useMemo, forwardRef } from 'react';
import Username from './Username';
import {
  cleanAltFromFileName,
  extractDroppedFiles,
  extractImageFiles,
  dataTransferHasFiles,
  replaceImagePlaceholdersByFilename,
  uploadInlineImage,
} from '../lib/inlineImages';

/**
 * Parses text before cursor for @mention trigger.
 * Returns { query, startIndex } if we're in a mention context, else null.
 * Query is the fragment after @ (e.g. "jo" from "@jo").
 */
function parseMentionTrigger(text, cursorPos) {
  const before = text.slice(0, cursorPos);
  const lastAt = before.lastIndexOf('@');
  if (lastAt === -1) return null;
  // @ must be at start or preceded by whitespace (not part of email)
  const charBefore = lastAt > 0 ? before[lastAt - 1] : ' ';
  if (charBefore !== ' ' && charBefore !== '\n') return null;
  const afterAt = before.slice(lastAt + 1);
  // Query cannot contain spaces
  if (afterAt.includes(' ') || afterAt.includes('\n')) return null;
  return { query: afterAt, startIndex: lastAt };
}

const MentionableTextarea = forwardRef(function MentionableTextarea({
  value: controlledValue,
  onChange: controlledOnChange,
  defaultValue,
  placeholder,
  rows = 4,
  style,
  innerRef,
  className,
  forMentions = true, // true = forum-wide users (posts/comments), false = messageable only (DMs)
  allowImageDrop = true,
  onUploadingChange,
  onMarkdownDrop,
  ...rest
}, ref) {
  const isControlled = controlledValue !== undefined && controlledOnChange !== undefined;
  const [internalValue, setInternalValue] = useState(defaultValue ?? '');
  const value = isControlled ? controlledValue : internalValue;
  const setValue = useMemo(
    () => (isControlled ? controlledOnChange : (v) => setInternalValue(typeof v === 'string' ? v : '')),
    [isControlled, controlledOnChange]
  );
  const latestValueRef = useRef(value);
  latestValueRef.current = value;

  const [mentionUsers, setMentionUsers] = useState([]);
  const [mentionTrigger, setMentionTrigger] = useState(null);
  const [mentionLoading, setMentionLoading] = useState(false);
  const [mentionIndex, setMentionIndex] = useState(0);
  const [isDraggingImage, setIsDraggingImage] = useState(false);
  const [uploadingCount, setUploadingCount] = useState(0);
  const [uploadError, setUploadError] = useState('');
  const dragDepthRef = useRef(0);
  const mentionDebounceRef = useRef(null);
  const textareaRef = useRef(null);
  const containerRef = useRef(null);

  const textareaRefOrInner = innerRef || textareaRef;

  const commitValue = useCallback((nextVal) => {
    latestValueRef.current = nextVal;
    setValue(nextVal);
  }, [setValue]);

  const uploadAndInsertImages = useCallback(async (files) => {
    if (!allowImageDrop || !files || files.length === 0) return;
    setUploadError('');

    const ta = textareaRefOrInner?.current;
    const current = ta ? (ta.value ?? '') : (latestValueRef.current ?? '');
    latestValueRef.current = current;
    const startPos = ta ? (ta.selectionStart ?? current.length) : current.length;
    const endPos = ta ? (ta.selectionEnd ?? startPos) : startPos;

    // Split files into those matching an existing filename reference in the body
    // vs. brand-new images to insert at the cursor.
    const matchedJobs = [];
    const cursorJobs = [];
    files.forEach((file, idx) => {
      const alt = cleanAltFromFileName(file.name);
      const token = `uploading-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 7)}`;
      const placeholderText = `![Uploading ${alt}...](${token})`;
      const probe = replaceImagePlaceholdersByFilename(current, file.name, token);
      if (probe.matched) {
        matchedJobs.push({ file, alt, token, placeholderText, inPlace: true });
      } else {
        cursorJobs.push({ file, alt, token, placeholderText, inPlace: false });
      }
    });

    const jobs = [...matchedJobs, ...cursorJobs];
    let nextBody = current;
    if (cursorJobs.length > 0) {
      const before = current.slice(0, startPos);
      const after = current.slice(endPos);
      const needsLeadingNewline = before.length > 0 && !before.endsWith('\n');
      const needsTrailingNewline = after.length > 0 && !after.startsWith('\n');
      const block =
        (needsLeadingNewline ? '\n\n' : '') +
        cursorJobs.map((j) => j.placeholderText).join('\n\n') +
        (needsTrailingNewline ? '\n\n' : '');
      nextBody = before + block + after;
    }

    commitValue(nextBody);
    setUploadingCount((c) => c + jobs.length);

    for (const job of jobs) {
      try {
        const url = await uploadInlineImage(job.file);
        const now = latestValueRef.current ?? '';
        if (job.inPlace) {
          const replaced = replaceImagePlaceholdersByFilename(now, job.file.name, url);
          commitValue(replaced.text);
        } else {
          const replacement = `![${job.alt}](${url})`;
          commitValue(now.replace(job.placeholderText, replacement));
        }
      } catch (err) {
        const now = latestValueRef.current ?? '';
        if (!job.inPlace) {
          commitValue(now.replace(job.placeholderText, '').replace(/\n{3,}/g, '\n\n'));
        }
        setUploadError(err?.message || 'Failed to upload image.');
      } finally {
        setUploadingCount((c) => Math.max(0, c - 1));
      }
    }
  }, [allowImageDrop, commitValue, textareaRefOrInner]);

  const handleDragEnter = (e) => {
    if (!allowImageDrop) return;
    if (dataTransferHasFiles(e.dataTransfer)) {
      e.preventDefault();
      dragDepthRef.current += 1;
      setIsDraggingImage(true);
    }
  };

  const handleDragOver = (e) => {
    if (!allowImageDrop) return;
    if (dataTransferHasFiles(e.dataTransfer)) {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
      if (!isDraggingImage) setIsDraggingImage(true);
    }
  };

  const handleDragLeave = (e) => {
    if (!allowImageDrop) return;
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) {
      setIsDraggingImage(false);
    }
  };

  const handleDrop = (e) => {
    if (!allowImageDrop && !onMarkdownDrop) return;
    dragDepthRef.current = 0;
    setIsDraggingImage(false);
    const { markdownFile, imageFiles } = extractDroppedFiles(e.dataTransfer);
    if (markdownFile && onMarkdownDrop) {
      e.preventDefault();
      onMarkdownDrop(markdownFile, imageFiles);
      return;
    }
    if (allowImageDrop && imageFiles.length > 0) {
      e.preventDefault();
      uploadAndInsertImages(imageFiles);
    }
  };

  const handlePaste = (e) => {
    if (!allowImageDrop) return;
    const images = extractImageFiles(e.clipboardData);
    if (images.length > 0) {
      e.preventDefault();
      uploadAndInsertImages(images);
    }
  };

  useEffect(() => {
    onUploadingChange?.(uploadingCount);
  }, [uploadingCount, onUploadingChange]);

  useImperativeHandle(ref, () => ({
    setValue: (v) => setValue(typeof v === 'string' ? v : ''),
    focus: () => textareaRefOrInner?.current?.focus?.(),
    insertImages: (fileList) => {
      const images = Array.from(fileList || []).filter((f) => f?.type?.startsWith('image/'));
      return uploadAndInsertImages(images);
    },
  }), [setValue, textareaRefOrInner, uploadAndInsertImages]);

  const fetchMentionUsers = useCallback(async (query) => {
    setMentionLoading(true);
    try {
      const mentionParam = forMentions ? '&for=mentions' : '';
      const url = query
        ? `/api/messages/users?q=${encodeURIComponent(query)}${mentionParam}`
        : `/api/messages/users?list=all${mentionParam}`;
      const res = await fetch(url);
      const data = await res.json();
      setMentionUsers(data.users || []);
      setMentionIndex(0);
    } catch {
      setMentionUsers([]);
    } finally {
      setMentionLoading(false);
    }
  }, [forMentions]);

  const handleChange = (e) => {
    const v = e.target.value;
    const pos = e.target.selectionStart ?? v.length;
    setValue(v);

    const trigger = parseMentionTrigger(v, pos);
    if (!trigger) {
      setMentionTrigger(null);
      setMentionUsers([]);
      return;
    }

    setMentionTrigger(trigger);

    if (mentionDebounceRef.current) clearTimeout(mentionDebounceRef.current);
    mentionDebounceRef.current = setTimeout(() => {
      fetchMentionUsers(trigger.query);
    }, 150);
  };

  const insertMention = useCallback((username) => {
    if (!textareaRefOrInner?.current || !mentionTrigger) return;
    const ta = textareaRefOrInner.current;
    const { startIndex } = mentionTrigger;
    const currentVal = ta.value ?? '';
    const before = currentVal.slice(0, startIndex);
    const after = currentVal.slice(ta.selectionStart ?? currentVal.length);
    const replacement = `@${username} `;
    const next = before + replacement + after;
    setValue(next);
    setMentionTrigger(null);
    setMentionUsers([]);
    setTimeout(() => {
      ta.focus();
      const pos = startIndex + replacement.length;
      ta.setSelectionRange(pos, pos);
    }, 0);
  }, [textareaRefOrInner, mentionTrigger, setValue]);

  const handleKeyDown = (e) => {
    if (!mentionTrigger || mentionUsers.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setMentionIndex((i) => (i + 1) % mentionUsers.length);
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      setMentionIndex((i) => (i - 1 + mentionUsers.length) % mentionUsers.length);
      return;
    }
    if (e.key === 'Enter' || e.key === 'Tab') {
      e.preventDefault();
      const u = mentionUsers[mentionIndex];
      if (u) insertMention(u.username);
      return;
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      setMentionTrigger(null);
      setMentionUsers([]);
    }
  };

  // Close mention popover on click outside
  useEffect(() => {
    if (!mentionTrigger) return;
    const onPointerDown = (ev) => {
      if (containerRef.current && !containerRef.current.contains(ev.target)) {
        setMentionTrigger(null);
        setMentionUsers([]);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [mentionTrigger]);

  const showMentionPopover = mentionTrigger && (mentionUsers.length > 0 || mentionLoading);

  return (
    <div
      ref={containerRef}
      className="mentionable-textarea-wrap"
      style={{ position: 'relative', flex: '1 1 auto', minWidth: 0, width: '100%' }}
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <textarea
        ref={textareaRefOrInner}
        value={value}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        onPaste={handlePaste}
        placeholder={placeholder}
        rows={rows}
        className={className}
        style={{ ...style, width: '100%' }}
        {...rest}
      />
      {isDraggingImage && (
        <div className="textarea-drop-overlay">
          Drop image to upload &amp; insert
        </div>
      )}
      {uploadingCount > 0 && (
        <div className="textarea-upload-status" role="status" aria-live="polite">
          Uploading {uploadingCount > 1 ? `${uploadingCount} images` : 'image'}…
        </div>
      )}
      {uploadError && (
        <div className="textarea-upload-error" role="alert">
          <span>{uploadError}</span>
          <button
            type="button"
            className="ghost"
            style={{ padding: '2px 8px', fontSize: 11 }}
            onClick={() => setUploadError('')}
          >
            Dismiss
          </button>
        </div>
      )}
      {showMentionPopover && (
        <div
          className="messages-compose-userlist"
          style={{
            position: 'absolute',
            bottom: '100%',
            left: 0,
            right: 0,
            marginBottom: 4,
            zIndex: 100,
          }}
        >
          <div className="muted" style={{ padding: '6px 10px', fontSize: 11 }}>
            {mentionLoading ? 'Loading...' : 'Mention a user'}
          </div>
          {!mentionLoading &&
            mentionUsers.map((u, i) => (
              <button
                key={u.id}
                type="button"
                className="messages-compose-user-option"
                style={{
                  background: i === mentionIndex ? 'rgba(52, 225, 255, 0.15)' : undefined,
                }}
                onClick={() => insertMention(u.username)}
              >
                <Username name={u.username} preferredColorIndex={u.preferred_username_color_index} />
              </button>
            ))}
        </div>
      )}
    </div>
  );
});

export default MentionableTextarea;
