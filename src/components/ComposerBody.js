'use client';

import { useEffect, useRef, useState } from 'react';
import MentionableTextarea from './MentionableTextarea';
import MarkdownUploader from './MarkdownUploader';
import { wrapSelection } from '../lib/formatting';
import {
  cleanAltFromFileName,
  dataTransferHasFiles,
  extractImageFiles,
  isPendingUploadUrl,
  newBlockId,
  parseBodyBlocks,
  serializeBlocks,
  uploadInlineImage,
} from '../lib/inlineImages';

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
  minHeight = 220,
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

  const [mode, setMode] = useState('write');
  const [blocks, setBlocks] = useState([]);
  const [colorsOpen, setColorsOpen] = useState(false);
  const [textUploading, setTextUploading] = useState(0);
  const [arrangeUploading, setArrangeUploading] = useState(0);
  const [error, setError] = useState('');
  const [overGap, setOverGap] = useState(null);
  const [draggingIndex, setDraggingIndex] = useState(null);

  const busy = textUploading > 0 || arrangeUploading > 0;
  useEffect(() => {
    onBusyChange?.(busy);
  }, [busy, onBusyChange]);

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

  const handleMarkdownImported = (content) => {
    if (mode === 'arrange') {
      const parsed = parseBodyBlocks(content);
      blocksRef.current = parsed;
      setBlocks(parsed);
    }
  };

  return (
    <div className="composer-body text-field">
      {coverSlot || allowMarkdownImport ? (
        <div className="composer-file-row">
          <div className="composer-file-row__left">{coverSlot}</div>
          {allowMarkdownImport ? (
            <div className="composer-file-row__right">
              <MarkdownUploader
                targetRef={taRef}
                onContentLoaded={handleMarkdownImported}
                compact
              />
            </div>
          ) : null}
        </div>
      ) : null}

      <div className="composer-body__header">
        <div className="composer-body__header-left">
          <span className="muted composer-body__label">{label}</span>
          {headerExtra && mode === 'write' ? headerExtra : null}
        </div>
        {allowImages ? (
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
          </div>
        ) : null}
      </div>

      {mode === 'write' ? (
        <div className="formatting-toolbar">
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
          style={{ minHeight }}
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
