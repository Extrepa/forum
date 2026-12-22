import { NextResponse } from 'next/server';
import { getSessionUser } from '../../../../lib/auth';
import { rejectDisallowedOrigin } from '../../../../lib/cors';
import { renderMarkdown } from '../../../../lib/markdown';

export const dynamic = 'force-dynamic';

const MAX_PREVIEW_CHARS = 120_000;

export async function POST(request) {
  const rejected = rejectDisallowedOrigin(request);
  if (rejected) return rejected;

  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Please sign in to preview posts.' }, { status: 401 });
  }

  try {
    const payload = await request.json().catch(() => ({}));
    const rawBody = String(payload?.body || '').slice(0, MAX_PREVIEW_CHARS).trim();
    const html = rawBody ? renderMarkdown(rawBody) : '';
    return NextResponse.json({ ok: true, html });
  } catch (error) {
    console.error('[api/markdown/preview] Failed to render preview:', error?.message || error);
    return NextResponse.json({ error: 'Unable to render preview.' }, { status: 500 });
  }
}
