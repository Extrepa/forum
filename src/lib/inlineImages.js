// Client-side helpers for inline (in-body) images: upload, drag/paste detection,
// and a tiny block model so images can be previewed, arranged, and removed
// between paragraphs without a full rich-text editor. The post body stays plain
// Markdown the whole time (`![alt](/api/media/inline/...)`).

const IMAGE_LINE = /^!\[([^\]]*)\]\(([^)\s]+)\)$/;

let blockCounter = 0;
export function newBlockId() {
  blockCounter += 1;
  return `blk-${Date.now().toString(36)}-${blockCounter}`;
}

export function cleanAltFromFileName(name) {
  const base = String(name || 'image')
    .replace(/\.[^.]+$/, '')
    .replace(/[_-]+/g, ' ')
    .replace(/[\[\]()]/g, '')
    .trim();
  return base || 'image';
}

export function extractImageFiles(dataTransfer) {
  if (!dataTransfer) return [];
  const files = [];
  if (dataTransfer.files && dataTransfer.files.length > 0) {
    for (const f of Array.from(dataTransfer.files)) {
      if (f && f.type && f.type.startsWith('image/')) files.push(f);
    }
  } else if (dataTransfer.items && dataTransfer.items.length > 0) {
    for (const item of Array.from(dataTransfer.items)) {
      if (item.kind === 'file' && item.type && item.type.startsWith('image/')) {
        const f = item.getAsFile();
        if (f) files.push(f);
      }
    }
  }
  return files;
}

export function dataTransferHasFiles(dataTransfer) {
  return Boolean(dataTransfer?.types && Array.from(dataTransfer.types).includes('Files'));
}

/** Uploads one image to /api/media/upload and returns its served URL. */
export async function uploadInlineImage(file) {
  const fd = new FormData();
  fd.append('image', file);
  const res = await fetch('/api/media/upload', {
    method: 'POST',
    body: fd,
    credentials: 'same-origin',
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.url) {
    throw new Error(data?.error || 'Image upload failed.');
  }
  return data.url;
}

/**
 * Splits Markdown into blocks: each image-only line becomes an `image` block,
 * everything else is grouped into `text` blocks separated by blank lines.
 * Blank lines inside fenced code blocks are preserved (never split).
 */
export function parseBodyBlocks(text) {
  const lines = String(text || '').replace(/\r\n/g, '\n').split('\n');
  const blocks = [];
  let buf = [];
  let inFence = false;

  const flush = () => {
    const t = buf.join('\n').replace(/^\n+|\n+$/g, '');
    if (t.trim()) blocks.push({ id: newBlockId(), type: 'text', text: t });
    buf = [];
  };

  for (const line of lines) {
    if (/^\s*(```|~~~)/.test(line)) {
      inFence = !inFence;
      buf.push(line);
      continue;
    }
    if (inFence) {
      buf.push(line);
      continue;
    }
    const m = IMAGE_LINE.exec(line.trim());
    if (m) {
      flush();
      blocks.push({ id: newBlockId(), type: 'image', alt: m[1], url: m[2] });
      continue;
    }
    if (line.trim() === '') {
      flush();
      continue;
    }
    buf.push(line);
  }
  flush();
  return blocks;
}

export function serializeBlocks(blocks) {
  return (blocks || [])
    .map((b) => {
      if (b.type === 'image') {
        const alt = String(b.alt || '').replace(/[\[\]]/g, '');
        return `![${alt}](${b.url})`;
      }
      return String(b.text || '').replace(/^\n+|\n+$/g, '');
    })
    .filter((s) => s.trim() !== '')
    .join('\n\n');
}

export function isPendingUploadUrl(url) {
  return String(url || '').startsWith('uploading-');
}
