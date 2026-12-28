import { NextResponse } from 'next/server';
import { getDb } from '../../../../../lib/db';
import { getSessionUser } from '../../../../../lib/auth';
import { corsPreflight, getCorsHeaders, rejectDisallowedOrigin } from '../../../../../lib/cors';

export const dynamic = 'force-dynamic';

const CORS_OPTS = { methods: 'GET, PATCH, DELETE, OPTIONS', credentials: true };

export async function OPTIONS(request) {
  return corsPreflight(request, CORS_OPTS);
}

export async function GET(request, { params }) {
  const headers = getCorsHeaders(request, {
    ...CORS_OPTS,
    extraHeaders: { 'Cache-Control': 'no-store' },
  });
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401, headers });
  }

  const { id } = await params;
  if (!id) {
    return NextResponse.json({ error: 'Missing id' }, { status: 400, headers });
  }

  try {
    const db = await getDb();
    const row = await db
      .prepare(
        `SELECT id, user_id, name, svg_key, state_json, piece_count, created_at, updated_at
         FROM user_errl_designs
         WHERE id = ?`
      )
      .bind(id)
      .first();

    if (!row) {
      return NextResponse.json({ error: 'Not found' }, { status: 404, headers });
    }
    if (row.user_id !== user.id) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403, headers });
    }

    return NextResponse.json(
      {
        ok: true,
        design: {
          id: row.id,
          name: row.name,
          svg_key: row.svg_key,
          url: `/api/media/${row.svg_key}`,
          state_json: row.state_json || null,
          piece_count: Number(row.piece_count) || 5,
          created_at: Number(row.created_at) || 0,
          updated_at: Number(row.updated_at) || 0,
        },
      },
      { headers }
    );
  } catch (error) {
    console.error('[api/account/errl-designs/[id]] GET failed:', error?.message || error);
    return NextResponse.json({ error: 'Failed to load design.' }, { status: 500, headers });
  }
}

export async function PATCH(request, { params }) {
  const rejected = rejectDisallowedOrigin(request, CORS_OPTS);
  if (rejected) return rejected;

  const headers = getCorsHeaders(request, CORS_OPTS);
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401, headers });
  }

  const { id } = await params;
  if (!id) {
    return NextResponse.json({ error: 'Missing id' }, { status: 400, headers });
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload.' }, { status: 400, headers });
  }

  const name = String(body?.name || '').trim().slice(0, 60);
  if (!name) {
    return NextResponse.json({ error: 'Name cannot be empty.' }, { status: 400, headers });
  }

  const db = await getDb();
  const row = await db
    .prepare('SELECT id, user_id FROM user_errl_designs WHERE id = ?')
    .bind(id)
    .first();

  if (!row) {
    return NextResponse.json({ error: 'Not found' }, { status: 404, headers });
  }
  if (row.user_id !== user.id) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403, headers });
  }

  const now = Date.now();
  await db
    .prepare('UPDATE user_errl_designs SET name = ?, updated_at = ? WHERE id = ? AND user_id = ?')
    .bind(name, now, id, user.id)
    .run();

  return NextResponse.json({ ok: true, id, name, updated_at: now }, { headers });
}

export async function DELETE(request, { params }) {
  const rejected = rejectDisallowedOrigin(request, CORS_OPTS);
  if (rejected) return rejected;

  const headers = getCorsHeaders(request, CORS_OPTS);
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401, headers });
  }

  const { id } = await params;
  if (!id) {
    return NextResponse.json({ error: 'Missing id' }, { status: 400, headers });
  }

  const db = await getDb();
  const row = await db
    .prepare('SELECT id, user_id, svg_key FROM user_errl_designs WHERE id = ?')
    .bind(id)
    .first();

  if (!row) {
    return NextResponse.json({ error: 'Not found' }, { status: 404, headers });
  }
  if (row.user_id !== user.id) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403, headers });
  }

  await db.prepare('DELETE FROM user_errl_designs WHERE id = ? AND user_id = ?').bind(id, user.id).run();
  // Clean up any profile gallery slot referencing this deleted Errl SVG
  if (row.svg_key) {
    await db
      .prepare('DELETE FROM user_gallery_images WHERE user_id = ? AND image_key = ?')
      .bind(user.id, row.svg_key)
      .run();
  }

  return NextResponse.json({ ok: true }, { headers });
}
