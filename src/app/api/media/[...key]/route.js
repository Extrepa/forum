import { NextResponse } from 'next/server';
import { getUploadsBucket } from '../../../../lib/uploads';
import { ALLOWED_ORIGINS } from '../../../../lib/cors';

export const dynamic = 'force-dynamic';

const MIME_BY_EXT = {
  svg: 'image/svg+xml',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
  avif: 'image/avif',
};

function inferContentType(key) {
  const ext = String(key || '').split('.').pop()?.toLowerCase() || '';
  return MIME_BY_EXT[ext] || 'application/octet-stream';
}

export async function GET(request, context) {
  try {
    const resolvedParams = await context?.params;
    const rawKey = resolvedParams?.key;
    const segments = Array.isArray(rawKey) ? rawKey : rawKey ? [rawKey] : [];
    const key = segments
      .map((seg) => {
        try {
          return decodeURIComponent(String(seg));
        } catch {
          return String(seg);
        }
      })
      .filter((seg) => seg && seg !== '.' && seg !== '..')
      .join('/');

    if (!key) {
      return NextResponse.json({ error: 'Missing key.' }, { status: 400 });
    }

    const bucket = await getUploadsBucket();
    const object = await bucket.get(key);
    if (!object) {
      return NextResponse.json({ error: 'Not found.' }, { status: 404 });
    }

    const headers = new Headers();
    if (typeof object.writeHttpMetadata === 'function') {
      object.writeHttpMetadata(headers);
    }
    if (!headers.get('content-type')) {
      headers.set('content-type', inferContentType(key));
    }
    if ((headers.get('content-type') || '').toLowerCase().includes('svg')) {
      headers.set('content-security-policy', "default-src 'none'; style-src 'unsafe-inline'; sandbox");
    }
    if (object.httpEtag) {
      headers.set('etag', object.httpEtag);
    }
    headers.set('cache-control', 'public, max-age=31536000, immutable');
    headers.set('x-content-type-options', 'nosniff');
    const origin = request.headers.get('origin') || '';
    if ((key.startsWith('avatars/') || key.startsWith('errl-designs/')) && ALLOWED_ORIGINS.has(origin)) {
      headers.set('access-control-allow-origin', origin);
      headers.set('vary', 'Origin');
    }

    const body = await object.arrayBuffer();
    return new Response(body, { status: 200, headers });
  } catch (error) {
    console.error('[api/media] Failed to serve media:', error?.message || error);
    return NextResponse.json(
      { error: 'Unable to load media object.' },
      { status: 500 }
    );
  }
}
