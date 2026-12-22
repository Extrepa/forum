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

export function isMarkdownFile(file) {
  if (!file?.name) return false;
  const lower = file.name.toLowerCase();
  return lower.endsWith('.md') || lower.endsWith('.markdown');
}

/**
 * Splits a FileList / DataTransfer into `{ markdownFile, imageFiles }`.
 * Lets users drop or multi-select a `.md` file together with its screenshots.
 */
export function extractDroppedFiles(dataTransferOrList) {
  const all = [];
  if (!dataTransferOrList) return { markdownFile: null, imageFiles: [] };
  if (dataTransferOrList.files && dataTransferOrList.files.length > 0) {
    all.push(...Array.from(dataTransferOrList.files));
  } else if (dataTransferOrList.items && dataTransferOrList.items.length > 0) {
    for (const item of Array.from(dataTransferOrList.items)) {
      if (item.kind === 'file') {
        const f = item.getAsFile();
        if (f) all.push(f);
      }
    }
  } else if (typeof dataTransferOrList.length === 'number') {
    all.push(...Array.from(dataTransferOrList));
  }

  let markdownFile = null;
  const imageFiles = [];
  for (const f of all) {
    if (!f) continue;
    if (!markdownFile && isMarkdownFile(f)) {
      markdownFile = f;
    } else if (f.type && f.type.startsWith('image/')) {
      imageFiles.push(f);
    }
  }
  return { markdownFile, imageFiles };
}

/**
 * If a Markdown document begins with `# Title`, splits it into `{ title, body }`
 * so importing a `.md` file can auto-fill an empty Title field cleanly.
 */
export function extractLeadingTitle(markdown) {
  const normalized = String(markdown || '').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
  const match = /^\s*#\s+([^\n]+)\n+([\s\S]*)$/.exec(normalized);
  if (!match) {
    return { title: '', body: normalized };
  }
  return {
    title: match[1].trim(),
    body: match[2].replace(/^\n+/, ''),
  };
}

function escapeRegExp(str) {
  return String(str || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Matches a dropped image filename (case-insensitive basename) against:
 *  1) Standard Markdown links: `![alt](any/path/filename.png)`
 *  2) Attach callout lines: `> **[Attach: `any/path/filename.png`]** — *caption*`
 * Replaces every match in-place with the uploaded R2 URL.
 */
export function replaceImagePlaceholdersByFilename(markdown, fileName, uploadedUrl) {
  const baseName = String(fileName || '').split('/').pop()?.trim();
  if (!baseName) return { text: markdown, matched: false };

  let text = String(markdown || '');
  let matched = false;
  const escaped = escapeRegExp(baseName);

  // 1) Standard markdown image referencing this filename (skip already-uploaded /api/media/ URLs)
  const mdRegex = new RegExp(`!\\[([^\\]]*)\\]\\((?!\\/api\\/media\\/)([^)\\s]*?${escaped})\\)`, 'gi');
  text = text.replace(mdRegex, (_m, alt) => {
    matched = true;
    return `![${alt || cleanAltFromFileName(baseName)}](${uploadedUrl})`;
  });

  // 2) Attach placeholder callout line: > **[Attach: `...filename.png`]** — *caption*
  const attachRegex = new RegExp(
    `^>\\s*\\*\\*\\[(?:Optional\\s+)?Attach:\\s*\`?[^\\n\\]]*${escaped}\`?\\]\\*\\*(?:\\s*[—-]\\s*(.*))?$`,
    'gim'
  );
  text = text.replace(attachRegex, (_m, caption) => {
    matched = true;
    const alt = cleanAltFromFileName(baseName);
    const cleanCaption = String(caption || '').trim();
    return cleanCaption ? `![${alt}](${uploadedUrl})\n${cleanCaption}` : `![${alt}](${uploadedUrl})`;
  });

  return { text, matched };
}
