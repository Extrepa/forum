'use client';

import { useMemo, useRef, useState } from 'react';
import { safeEmbedFromUrl, detectProviderFromUrl } from '../lib/embeds';
import { getSongProviderMeta } from '../lib/songProviders';
import ComposerBody from './ComposerBody';
import CoverImageField from './CoverImageField';

export default function MusicPostForm({ allowImageUploads = true, allowMarkdownUpload = true }) {
  const bodyRef = useRef(null);
  const [url, setUrl] = useState('');
  const [title, setTitle] = useState('');
  const [tags, setTags] = useState('');
  const [embedStyle, setEmbedStyle] = useState('auto');
  const [busy, setBusy] = useState(false);

  const detectedType = useMemo(() => {
    const trimmed = String(url || '').trim();
    return trimmed ? (detectProviderFromUrl(trimmed) || 'youtube') : 'youtube';
  }, [url]);
  const type = detectedType;

  const embed = useMemo(() => {
    const trimmed = String(url || '').trim();
    if (!trimmed) return null;
    return safeEmbedFromUrl(type, trimmed, embedStyle);
  }, [type, url, embedStyle]);

  return (
    <form action="/api/music/posts" method="post" encType="multipart/form-data" style={{ width: '100%', maxWidth: '100%', boxSizing: 'border-box' }}>
      <label>
        <div className="muted">Title</div>
        <input
          name="title"
          placeholder="Song title"
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
      </label>

      <label>
        <div className="muted">Song or embed URL</div>
        <input
          name="url"
          placeholder="Paste a YouTube, YouTube Music, Spotify, or SoundCloud link"
          required
          value={url}
          onChange={(e) => setUrl(e.target.value)}
        />
        {url.trim() ? (
          <div className="muted" style={{ fontSize: '12px', marginTop: '4px' }}>
            Detected: {getSongProviderMeta(type).label}
          </div>
        ) : null}
      </label>
      <input type="hidden" name="type" value={type} />

      {type === 'soundcloud' && (
        <label>
          <div className="muted">Player style</div>
          <select
            name="embed_style"
            value={embedStyle}
            onChange={(e) => setEmbedStyle(e.target.value)}
          >
            <option value="auto">Auto (compact for tracks, full for playlists)</option>
            <option value="compact">Compact (166px - good for single tracks)</option>
            <option value="full">Full (450px - shows tracklist/comments)</option>
          </select>
          <div className="muted" style={{ fontSize: '12px', marginTop: '4px' }}>
            {embedStyle === 'auto' && url && (
              url.includes('/sets/')
                ? 'Detected: Playlist - will use full player'
                : 'Detected: Single track - will use compact player'
            )}
          </div>
        </label>
      )}

      <label>
        <div className="muted">Tags (comma separated)</div>
        <input
          name="tags"
          placeholder="ambient, friend, live"
          value={tags}
          onChange={(e) => setTags(e.target.value)}
        />
      </label>

      {embed ? (
        <section className="card" style={{ padding: 12, boxSizing: 'border-box', width: '100%', maxWidth: '100%', overflow: 'hidden' }}>
          <div className="muted" style={{ fontSize: 12, marginBottom: 6 }}>Preview</div>
          <div
            className={`embed-frame ${embed.aspect}`}
            style={{
              width: '100%',
              maxWidth: '100%',
              boxSizing: 'border-box',
              ...(embed.height ? { height: `${embed.height}px`, minHeight: `${embed.height}px` } : {})
            }}
          >
            <iframe
              src={embed.src}
              title={title || 'Preview'}
              allow={embed.allow}
              allowFullScreen={embed.allowFullScreen}
              style={{ width: '100%', maxWidth: '100%', boxSizing: 'border-box', height: '100%' }}
            />
          </div>
        </section>
      ) : null}

      <ComposerBody
        label="Notes"
        placeholder="Why you love this..."
        bodyRef={bodyRef}
        minHeight={140}
        allowImages={allowImageUploads}
        allowMarkdownImport={allowMarkdownUpload}
        coverSlot={
          allowImageUploads ? (
            <CoverImageField label="Cover image" />
          ) : (
            <span className="muted image-note">Image uploads disabled</span>
          )
        }
        onBusyChange={setBusy}
      />

      <div className="composer-actions">
        <button type="submit" disabled={busy}>
          {busy ? 'Uploading images…' : 'Post to Music Feed'}
        </button>
      </div>
    </form>
  );
}
