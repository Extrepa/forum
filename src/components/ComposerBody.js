'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import MentionableTextarea from './MentionableTextarea';
import MarkdownUploader from './MarkdownUploader';
import { setNativeValue, wrapSelection } from '../lib/formatting';
import {
  cleanAltFromFileName,
  dataTransferHasFiles,
  extractImageFiles,
  extractLeadingTitle,
  isPendingUploadUrl,
  newBlockId,
  parseBodyBlocks,
  serializeBlocks,
  uploadInlineImage,
} from '../lib/inlineImages';
import {
  clearDraft,
  draftKeyForForm,
  formatDraftAge,
  loadDraft,
  readFormDraft,
  saveDraft,
} from '../lib/postDrafts';

/**
 * Shared post-body editor used by every create/edit composer.
 *
 * - Write mode: Markdown textarea + formatting toolbar (drop/paste/📷 to add images).
 * - Arrange mode: the body shown as ordered blocks (text + image thumbnails) that
 *   can be dragged, moved up/down, edited, or removed. Changes are written back
 *   to the same Markdown textarea, so the form still submits `body` as before.
 */
export default function ComposerBody({
  label = 'Body',
  name = 'body',
  placeholder,
  required = false,
  defaultValue = '',
  minHeight,
  bodyRef,
  componentRef,
  allowImages = true,
  allowMarkdownImport = true,
  coverSlot = null,
  headerExtra = null,
  onBusyChange,
}) {
  const internalBodyRef = useRef(null);
  const taRef = bodyRef || internalBodyRef;
  const internalComponentRef = useRef(null);
  const compRef = componentRef || internalComponentRef;
  const fileInputRef = useRef(null);
  const arrangeFileTargetRef = useRef(null);
  const blocksRef = useRef([]);
  const dragFromRef = useRef(null);

  const [mode, setMode] = useState('write'); // 'write' | 'arrange' | 'preview'
  const [blocks, setBlocks] = useState([]);
  const [colorsOpen, setColorsOpen] = useState(false);
  const [formatOpen, setFormatOpen] = useState(false);
  const [toolsOpen, setToolsOpen] = useState(false);
  const [textUploading, setTextUploading] = useState(0);
  const [arrangeUploading, setArrangeUploading] = useState(0);
  const [error, setError] = useState('');
  const [overGap, setOverGap] = useState(null);
  const [draggingIndex, setDraggingIndex] = useState(null);

  // Live Preview state
  const [previewHtml, setPreviewHtml] = useState('');
  const [previewTitle, setPreviewTitle] = useState('');
  const [previewCoverUrl, setPreviewCoverUrl] = useState('');
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState('');

  // Draft persistence state
  const [savedDraft, setSavedDraft] = useState(null);
  const [draftStatus, setDraftStatus] = useState('');
  const draftKeyRef = useRef(null);
  const autosaveTimerRef = useRef(null);
  const statusTimerRef = useRef(null);

  const busy = textUploading > 0 || arrangeUploading > 0;
  useEffect(() => {
    onBusyChange?.(busy);
  }, [busy, onBusyChange]);

  const flashDraftStatus = useCallback((text) => {
    setDraftStatus(text);
    if (statusTimerRef.current) clearTimeout(statusTimerRef.current);
    statusTimerRef.current = setTimeout(() => setDraftStatus(''), 2500);
  }, []);

  // Wire per-form draft auto-save, initial restore prompt, and clear-on-submit
  useEffect(() => {
    const form = taRef.current?.closest?.('form');
    if (!form) return undefined;
    const key = draftKeyForForm(form, name);
    draftKeyRef.current = key;

    const existing = loadDraft(key);
    if (existing) {
      const currentBody = String(taRef.current?.value || '').trim();
      const draftBody = String(existing.body || '').trim();
      const draftTitle = String(existing.title || '').trim();
      if ((draftBody && draftBody !== currentBody) || (draftTitle && !currentBody)) {
        setSavedDraft(existing);
      }
    }

    const scheduleAutoSave = () => {
      if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
      autosaveTimerRef.current = setTimeout(() => {
        const snapshot = readFormDraft(form, name);
        saveDraft(key, snapshot);
      }, 900);
    };

    const handleFormSubmit = () => {
      if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
      clearDraft(key);
      setSavedDraft(null);
    };

    form.addEventListener('input', scheduleAutoSave);
    form.addEventListener('submit', handleFormSubmit);
    return () => {
      form.removeEventListener('input', scheduleAutoSave);
      form.removeEventListener('submit', handleFormSubmit);
      if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
      if (statusTimerRef.current) clearTimeout(statusTimerRef.current);
    };
  }, [name, taRef]);

  const handleManualSaveDraft = () => {
    const form = taRef.current?.closest?.('form');
    const key = draftKeyRef.current || draftKeyForForm(form, name);
    if (!form || !key) return;
    const snapshot = readFormDraft(form, name);
    if (saveDraft(key, snapshot)) {
      setSavedDraft(null);
      flashDraftStatus('Draft saved ✓');
    } else {
      flashDraftStatus('Nothing to save yet');
    }
  };

  const handleRestoreDraft = () => {
    if (!savedDraft) return;
    const form = taRef.current?.closest?.('form');
    if (form) {
      const titleEl = form.querySelector('[name="title"]');
      if (titleEl && savedDraft.title !== undefined) {
        setNativeValue(titleEl, savedDraft.title);
        titleEl.dispatchEvent(new Event('input', { bubbles: true }));
      }
      if (savedDraft.extras && typeof savedDraft.extras === 'object') {
        Object.entries(savedDraft.extras).forEach(([field, val]) => {
          const el = form.querySelector(`[name="${field}"]`);
          if (el && val !== undefined) {
            setNativeValue(el, val);
            el.dispatchEvent(new Event('input', { bubbles: true }));
          }
        });
      }
    }
    const restoredBody = String(savedDraft.body || '');
    compRef.current?.setValue?.(restoredBody);
    if (mode === 'arrange') {
      const parsed = parseBodyBlocks(restoredBody);
      blocksRef.current = parsed;
      setBlocks(parsed);
    }
    setSavedDraft(null);
    flashDraftStatus('Draft restored ✓');
  };

  const handleDiscardDraft = () => {
    if (draftKeyRef.current) clearDraft(draftKeyRef.current);
    setSavedDraft(null);
    flashDraftStatus('Draft cleared');
  };

  const apply = (before, after) => {
    wrapSelection(taRef.current, before, after);
  };

  // ---- Mode switching ----------------------------------------------------
  const enterArrange = () => {
    if (busy) return;
    const parsed = parseBodyBlocks(taRef.current?.value ?? '');
    blocksRef.current = parsed;
    setBlocks(parsed);
    setError('');
    setMode('arrange');
  };

  const enterWrite = () => {
    setMode('write');
    setOverGap(null);
    setDraggingIndex(null);
    window.requestAnimationFrame(() => taRef.current?.focus?.());
  };

  const enterPreview = async () => {
    if (busy) return;
    const form = taRef.current?.closest?.('form');
    const titleVal = String(form?.querySelector?.('[name="title"]')?.value || '').trim();
    const coverEl = form?.querySelector?.('[data-cover-preview-url]');
    const coverUrl = coverEl ? String(coverEl.getAttribute('data-cover-preview-url') || '') : '';
    const bodyVal = String(taRef.current?.value || '').trim();

    setPreviewTitle(titleVal);
    setPreviewCoverUrl(coverUrl);
    setPreviewError('');
    setMode('preview');

    if (!bodyVal) {
      setPreviewHtml('');
      setPreviewLoading(false);
      return;
    }

    setPreviewLoading(true);
    try {
      const res = await fetch('/api/markdown/preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ body: bodyVal }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error || 'Could not load preview.');
      }
      setPreviewHtml(String(data.html || ''));
    } catch (err) {
      setPreviewError(err?.message || 'Could not load preview.');
    } finally {
      setPreviewLoading(false);
    }
  };

  // ---- Arrange-mode block operations ---------------------------------------
  const commit = (next) => {
    blocksRef.current = next;
    setBlocks(next);
    compRef.current?.setValue(serializeBlocks(next));
  };

  const moveBlock = (from, toGap) => {
    const list = [...blocksRef.current];
    if (from < 0 || from >= list.length) return;
    const [item] = list.splice(from, 1);
    const target = toGap > from ? toGap - 1 : toGap;
    list.splice(Math.max(0, Math.min(list.length, target)), 0, item);
    commit(list);
  };

  const removeBlock = (index) => {
    commit(blocksRef.current.filter((_, i) => i !== index));
  };

  const updateBlock = (index, patch) => {
    commit(blocksRef.current.map((b, i) => (i === index ? { ...b, ...patch } : b)));
  };

  const addTextAt = (gap) => {
    const list = [...blocksRef.current];
    list.splice(gap, 0, { id: newBlockId(), type: 'text', text: '' });
    commit(list);
  };

  const insertImagesAt = async (gap, files) => {
    const images = Array.from(files || []).filter((f) => f?.type?.startsWith('image/'));
    if (!images.length) return;
    setError('');

    const jobs = images.map((file) => ({
      file,
      block: {
        id: newBlockId(),
        type: 'image',
        alt: cleanAltFromFileName(file.name),
        url: `uploading-${newBlockId()}`,
      },
    }));

    const list = [...blocksRef.current];
    list.splice(gap, 0, ...jobs.map((j) => j.block));
    commit(list);
    setArrangeUploading((c) => c + jobs.length);

    for (const job of jobs) {
      try {
        const url = await uploadInlineImage(job.file);
        commit(blocksRef.current.map((b) => (b.id === job.block.id ? { ...b, url } : b)));
      } catch (err) {
        commit(blocksRef.current.filter((b) => b.id !== job.block.id));
        setError(err?.message || 'Failed to upload image.');
      } finally {
        setArrangeUploading((c) => Math.max(0, c - 1));
      }
    }
  };

  // ---- File picker (toolbar "Image" button + per-gap "+ Image") -----------
  const openPicker = (gap = null) => {
    arrangeFileTargetRef.current = gap;
    fileInputRef.current?.click();
  };

  const handlePicked = (event) => {
    const files = Array.from(event.target.files || []);
    event.target.value = '';
    if (!files.length) return;
    if (mode === 'arrange') {
      const gap = arrangeFileTargetRef.current ?? blocksRef.current.length;
      insertImagesAt(gap, files);
    } else {
      compRef.current?.insertImages?.(files);
    }
    arrangeFileTargetRef.current = null;
  };

  // ---- Drag & drop (reordering + new files) --------------------------------
  const gapFromEvent = (event, index) => {
    const rect = event.currentTarget.getBoundingClientRect();
    return event.clientY < rect.top + rect.height / 2 ? index : index + 1;
  };

  const handleCardDragOver = (event, index) => {
    if (draggingIndex === null && !dataTransferHasFiles(event.dataTransfer)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = draggingIndex !== null ? 'move' : 'copy';
    setOverGap(gapFromEvent(event, index));
  };

  const handleGapDragOver = (event, gap) => {
    if (draggingIndex === null && !dataTransferHasFiles(event.dataTransfer)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = draggingIndex !== null ? 'move' : 'copy';
    setOverGap(gap);
  };

  const handleDrop = (event) => {
    event.preventDefault();
    const gap = overGap ?? blocksRef.current.length;
    const from = dragFromRef.current;
    if (from !== null && from !== undefined) {
      moveBlock(from, gap);
    } else {
      const files = extractImageFiles(event.dataTransfer);
      if (files.length) insertImagesAt(gap, files);
    }
    dragFromRef.current = null;
    setDraggingIndex(null);
    setOverGap(null);
  };

  const imageCount = blocks.filter((b) => b.type === 'image').length;

  const renderGap = (gap) => (
    <div
      key={`gap-${gap}`}
      className={`composer-gap${overGap === gap ? ' composer-gap--active' : ''}`}
      onDragOver={(e) => handleGapDragOver(e, gap)}
    >
      <span className="composer-gap__line" />
      <span className="composer-gap__actions">
        <button type="button" className="composer-gap__btn" onClick={() => addTextAt(gap)}>
          + Text
        </button>
        {allowImages ? (
          <button type="button" className="composer-gap__btn" onClick={() => openPicker(gap)}>
            + Image
          </button>
        ) : null}
      </span>
      <span className="composer-gap__line" />
    </div>
  );

  const applyMarkdownBundle = useCallback(({ content, imageFiles = [] }) => {
    const { title: extractedTitle, body: cleanBody } = extractLeadingTitle(content);
    const form = taRef.current?.closest?.('form');
    if (extractedTitle && form) {
      const titleEl = form.querySelector('[name="title"]');
      if (titleEl && !String(titleEl.value || '').trim()) {
        setNativeValue(titleEl, extractedTitle);
        titleEl.dispatchEvent(new Event('input', { bubbles: true }));
      }
    }
    compRef.current?.setValue?.(cleanBody);
    if (taRef.current) {
      setNativeValue(taRef.current, cleanBody);
      taRef.current.dispatchEvent(new Event('input', { bubbles: true }));
    }
    if (mode === 'arrange') {
      const parsed = parseBodyBlocks(cleanBody);
      blocksRef.current = parsed;
      setBlocks(parsed);
    }
    if (allowImages && imageFiles.length > 0) {
      setTimeout(() => {
        compRef.current?.insertImages?.(imageFiles);
      }, 0);
    }
  }, [allowImages, compRef, mode, taRef]);

  const handleMarkdownDrop = useCallback((markdownFile, imageFiles = []) => {
    const reader = new FileReader();
    reader.onload = (ev) => {
      applyMarkdownBundle({ content: String(ev.target?.result || ''), imageFiles });
    };
    reader.readAsText(markdownFile);
  }, [applyMarkdownBundle]);

  return (
    <div className="composer-body text-field">
      {savedDraft ? (
        <div className="composer-draft-banner" role="status">
          <span className="composer-draft-banner__text">
            Saved draft ({formatDraftAge(savedDraft.savedAt)})
          </span>
          <span className="composer-draft-banner__actions">
            <button type="button" className="composer-mini-pill composer-mini-pill--accent" onClick={handleRestoreDraft}>
              Restore
            </button>
            <button type="button" className="composer-mini-pill composer-mini-pill--danger" onClick={handleDiscardDraft}>
              Discard
            </button>
          </span>
        </div>
      ) : null}

      <div className="composer-top-bar">
        <div className="composer-mode-toggle" role="tablist" aria-label="Body editor mode">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'write'}
            className={mode === 'write' ? 'is-active' : ''}
            onClick={enterWrite}
          >
            Write
          </button>
          {allowImages ? (
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'arrange'}
              className={mode === 'arrange' ? 'is-active' : ''}
              onClick={enterArrange}
              disabled={busy}
              title={busy ? 'Wait for image uploads to finish' : 'Preview, reorder, or remove images between text'}
            >
              Arrange
            </button>
          ) : null}
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'preview'}
            className={mode === 'preview' ? 'is-active' : ''}
            onClick={enterPreview}
            disabled={busy}
            title={busy ? 'Wait for image uploads to finish' : 'See how your post will look before publishing'}
          >
            Preview
          </button>
        </div>

        <div className="composer-top-bar__actions">
          <button
            type="button"
            className={`composer-mini-pill${toolsOpen ? ' is-open' : ''}`}
            onClick={() => setToolsOpen((v) => !v)}
            aria-expanded={toolsOpen}
            aria-controls="composer-tools-drawer"
          >
            {draftStatus || `Tools ${toolsOpen ? '▴' : '▾'}`}
          </button>
        </div>
      </div>

      <div id="composer-tools-drawer" className="composer-tools-drawer" hidden={!toolsOpen}>
        {coverSlot ? <div className="composer-tools-drawer__slot">{coverSlot}</div> : null}
        {allowMarkdownImport ? (
          <MarkdownUploader
            targetRef={taRef}
            onBundleLoaded={applyMarkdownBundle}
            compact
          />
        ) : null}
        {headerExtra && mode === 'write' ? headerExtra : null}
        {mode !== 'write' ? (
          <button
            type="button"
            className="composer-mini-pill"
            onClick={handleManualSaveDraft}
            title="Save a local draft of this post so you can come back to it later"
          >
            {draftStatus || 'Save draft'}
          </button>
        ) : null}
      </div>

      {mode === 'write' ? (
        <div className="formatting-toolbar composer-format-bar">
          <button
            type="button"
            className={`composer-format-toggle${formatOpen ? ' is-open' : ''}`}
            title="Toggle text formatting buttons"
            aria-expanded={formatOpen ? 'true' : 'false'}
            onClick={() => setFormatOpen((v) => !v)}
          >
            Aa {formatOpen ? '▴' : '▾'}
          </button>
          {allowImages ? (
            <button
              type="button"
              className="composer-image-btn"
              title="Add image(s) at the cursor — or drag/paste them into the box"
              onClick={() => openPicker(null)}
            >
              + Image
            </button>
          ) : null}
          <button
            type="button"
            className="composer-mini-pill composer-format-bar__draft"
            onClick={handleManualSaveDraft}
            title="Save a local draft of this post"
          >
            {draftStatus || 'Save draft'}
          </button>
          {formatOpen ? (
            <>
              <button type="button" title="Bold" onClick={() => apply('**', '**')}>B</button>
              <button type="button" title="Italic" onClick={() => apply('*', '*')}>I</button>
              <button type="button" title="Underline" onClick={() => apply('<u>', '</u>')}>U</button>
              <button type="button" title="Bullet list" onClick={() => apply('\n- ', '')}>-</button>
              <button type="button" title="Numbered list" onClick={() => apply('\n1. ', '')}>1.</button>
              <button type="button" title="Quote" onClick={() => apply('\n> ', '')}>&gt;</button>
              <button type="button" title="Inline code" onClick={() => apply('`', '`')}>`</button>
              <button type="button" title="Code block" onClick={() => apply('\n```\n', '\n```\n')}>```</button>
              <button type="button" title="Heading 2" onClick={() => apply('## ', '')}>H2</button>
              <button type="button" title="Heading 3" onClick={() => apply('### ', '')}>H3</button>
              <button type="button" title="Link" onClick={() => apply('[text](', ')')}>[]</button>
              <button type="button" title="Highlight" onClick={() => apply('<mark>', '</mark>')}>HL</button>
              <button
                type="button"
                title="Colors"
                onClick={() => setColorsOpen((v) => !v)}
                aria-expanded={colorsOpen ? 'true' : 'false'}
              >
                Clr
              </button>
              {colorsOpen ? (
                <span className="color-palette">
                  <button type="button" title="Pink" onClick={() => { apply('<span class="text-pink">', '</span>'); setColorsOpen(false); }}>P</button>
                  <button type="button" title="Blue" onClick={() => { apply('<span class="text-blue">', '</span>'); setColorsOpen(false); }}>B</button>
                  <button type="button" title="Green" onClick={() => { apply('<span class="text-green">', '</span>'); setColorsOpen(false); }}>G</button>
                  <button type="button" title="Muted" onClick={() => { apply('<span class="text-muted">', '</span>'); setColorsOpen(false); }}>M</button>
                </span>
              ) : null}
            </>
          ) : null}
        </div>
      ) : null}

      {allowImages ? (
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          hidden
          onChange={handlePicked}
          tabIndex={-1}
        />
      ) : null}

      {/* The textarea stays mounted in both modes so the form always submits `body`. */}
      <div style={{ display: mode === 'write' ? 'block' : 'none' }}>
        <MentionableTextarea
          ref={compRef}
          innerRef={taRef}
          name={name}
          placeholder={placeholder}
          required={required && mode === 'write'}
          defaultValue={defaultValue}
          allowImageDrop={allowImages}
          onUploadingChange={setTextUploading}
          onMarkdownDrop={allowMarkdownImport ? handleMarkdownDrop : undefined}
          style={minHeight ? { minHeight } : undefined}
        />
      </div>

      {mode === 'arrange' ? (
        <div
          className="composer-arrange"
          data-snapshot-ignore="true"
          onDragOver={(e) => {
            if (draggingIndex !== null || dataTransferHasFiles(e.dataTransfer)) e.preventDefault();
          }}
          onDrop={handleDrop}
          onDragLeave={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget)) setOverGap(null);
          }}
        >
          <div className="composer-arrange__hint muted">
            {blocks.length === 0
              ? 'Nothing here yet — add text or drop images in.'
              : `${blocks.length} block${blocks.length === 1 ? '' : 's'} · ${imageCount} image${imageCount === 1 ? '' : 's'}. Drag the ⠿ handle (or use ↑ ↓) to reorder. Drop image files anywhere to add them.`}
          </div>

          {renderGap(0)}
          {blocks.map((block, index) => (
            <div key={block.id}>
              <div
                className={`composer-block composer-block--${block.type}${draggingIndex === index ? ' is-dragging' : ''}`}
                onDragOver={(e) => handleCardDragOver(e, index)}
              >
                <div className="composer-block__rail">
                  <span
                    className="composer-block__handle"
                    draggable
                    title="Drag to reorder"
                    aria-label="Drag to reorder"
                    onDragStart={(e) => {
                      dragFromRef.current = index;
                      setDraggingIndex(index);
                      e.dataTransfer.effectAllowed = 'move';
                      e.dataTransfer.setData('text/plain', block.id);
                      const card = e.currentTarget.closest('.composer-block');
                      if (card) e.dataTransfer.setDragImage(card, 12, 12);
                    }}
                    onDragEnd={() => {
                      dragFromRef.current = null;
                      setDraggingIndex(null);
                      setOverGap(null);
                    }}
                  >
                    ⠿
                  </span>
                  <button
                    type="button"
                    className="composer-block__btn"
                    title="Move up"
                    disabled={index === 0}
                    onClick={() => moveBlock(index, index - 1)}
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    className="composer-block__btn"
                    title="Move down"
                    disabled={index === blocks.length - 1}
                    onClick={() => moveBlock(index, index + 2)}
                  >
                    ↓
                  </button>
                </div>

                <div className="composer-block__main">
                  {block.type === 'image' ? (
                    <>
                      {isPendingUploadUrl(block.url) ? (
                        <div className="composer-block__uploading">Uploading {block.alt}…</div>
                      ) : (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          className="composer-block__thumb"
                          src={block.url}
                          alt={block.alt || 'Image'}
                          loading="lazy"
                          onError={(e) => { e.currentTarget.style.opacity = '0.25'; }}
                        />
                      )}
                      <input
                        type="text"
                        className="composer-block__alt"
                        value={block.alt}
                        placeholder="Describe this image (alt text)"
                        aria-label="Image description"
                        onChange={(e) => updateBlock(index, { alt: e.target.value })}
                      />
                    </>
                  ) : (
                    <textarea
                      className="composer-block__text"
                      value={block.text}
                      placeholder="Write something…"
                      rows={Math.max(2, Math.min(12, block.text.split('\n').length + 1))}
                      onChange={(e) => updateBlock(index, { text: e.target.value })}
                    />
                  )}
                </div>

                <button
                  type="button"
                  className="composer-block__remove"
                  title={block.type === 'image' ? 'Remove image from post' : 'Delete this text block'}
                  aria-label={block.type === 'image' ? 'Remove image' : 'Delete text block'}
                  onClick={() => removeBlock(index)}
                >
                  ×
                </button>
              </div>
              {renderGap(index + 1)}
            </div>
          ))}
        </div>
      ) : null}

      {mode === 'preview' ? (
        <div className="composer-preview" data-snapshot-ignore="true">
          <div className="composer-preview__eyebrow muted">
            Post preview — how it will look when published
          </div>
          {previewCoverUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img className="composer-preview__cover" src={previewCoverUrl} alt="Cover preview" />
          ) : null}
          {previewTitle ? (
            <h3 className="composer-preview__title">{previewTitle}</h3>
          ) : null}
          {previewLoading ? (
            <div className="muted composer-preview__empty">Rendering preview…</div>
          ) : previewError ? (
            <div className="textarea-upload-error" role="alert">{previewError}</div>
          ) : previewHtml ? (
            <div
              className="post-body composer-preview__body"
              dangerouslySetInnerHTML={{ __html: previewHtml }}
            />
          ) : (
            <div className="muted composer-preview__empty">Nothing in the body yet — switch to Write to start drafting.</div>
          )}
        </div>
      ) : null}

      {busy ? (
        <div className="textarea-upload-status" role="status" aria-live="polite">
          Uploading images… posting is paused until they finish.
        </div>
      ) : null}
      {error ? (
        <div className="textarea-upload-error" role="alert">
          <span>{error}</span>
          <button type="button" className="ghost mini" onClick={() => setError('')}>
            Dismiss
          </button>
        </div>
      ) : null}
    </div>
  );
}
