import { NextResponse } from 'next/server';
import { getDb } from '../../../../lib/db';
import { getSessionUser } from '../../../../lib/auth';
import { getUploadsBucket, buildImageKey } from '../../../../lib/uploads';
import { corsPreflight, getCorsHeaders, rejectDisallowedOrigin } from '../../../../lib/cors';
import {
  ERRL_DESIGNS_MAX,
  MAX_ERRL_STATE_BYTES,
  sanitizeErrlSvg,
} from '../../../../lib/mediaLimits';

export const dynamic = 'force-dynamic';

const CORS_OPTS = { methods: 'GET, POST, OPTIONS', credentials: true };

export async function OPTIONS(request) {
  return corsPreflight(request, CORS_OPTS);
}

export async function GET(request) {
  const headers = getCorsHeaders(request, {
    ...CORS_OPTS,
    extraHeaders: { 'Cache-Control': 'no-store' },
  });
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401, headers });
  }

  const includeState = new URL(request.url).searchParams.get('includeState') === '1';

  try {
    const db = await getDb();
    const { results: designRows } = await db
      .prepare(
        includeState
          ? `SELECT id, name, svg_key, state_json, piece_count, created_at, updated_at
             FROM user_errl_designs
             WHERE user_id = ?
             ORDER BY updated_at DESC
             LIMIT ?`
          : `SELECT id, name, svg_key, piece_count, created_at, updated_at
             FROM user_errl_designs
             WHERE user_id = ?
             ORDER BY updated_at DESC
             LIMIT ?`
      )
      .bind(user.id, ERRL_DESIGNS_MAX)
      .all();

    const { results: galleryRows } = await db
      .prepare('SELECT id, image_key, is_cover, caption FROM user_gallery_images WHERE user_id = ?')
      .bind(user.id)
      .all();

    const galleryByKey = new Map();
    for (const g of galleryRows || []) {
      if (g.image_key) galleryByKey.set(g.image_key, g);
    }

    const designs = (designRows || []).map((row) => {
      const gal = galleryByKey.get(row.svg_key) || null;
      return {
        id: row.id,
        name: row.name,
        svg_key: row.svg_key,
        url: `/api/media/${row.svg_key}`,
        piece_count: Number(row.piece_count) || 5,
        created_at: Number(row.created_at) || 0,
        updated_at: Number(row.updated_at) || 0,
        in_gallery: Boolean(gal),
        gallery_id: gal?.id || null,
        is_cover: Boolean(gal?.is_cover),
        gallery_caption: gal?.caption || '',
        ...(includeState ? { state_json: row.state_json || null } : {}),
      };
    });

    return NextResponse.json(
      { ok: true, designs, limit: ERRL_DESIGNS_MAX },
      { headers }
    );
  } catch (error) {
    console.error('[api/account/errl-designs] GET failed:', error?.message || error);
    return NextResponse.json(
      { ok: true, designs: [], limit: ERRL_DESIGNS_MAX, pendingMigration: true },
      { headers }
    );
  }
}

export async function POST(request) {
  const rejected = rejectDisallowedOrigin(request, CORS_OPTS);
  if (rejected) return rejected;

  const headers = getCorsHeaders(request, {
    ...CORS_OPTS,
    extraHeaders: { 'Cache-Control': 'no-store' },
  });
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401, headers });
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload.' }, { status: 400, headers });
  }

  const name = String(body?.name || 'Untitled Errl').trim().slice(0, 60) || 'Untitled Errl';
  const pieceCount = Math.max(1, Math.min(200, Math.round(Number(body?.pieceCount) || 5)));

  const svgCheck = sanitizeErrlSvg(body?.svg);
  if (!svgCheck.ok) {
    return NextResponse.json({ error: svgCheck.error }, { status: 400, headers });
  }

  let stateJson = null;
  if (body?.state !== undefined && body?.state !== null) {
    try {
      stateJson = typeof body.state === 'string' ? body.state : JSON.stringify(body.state);
      if (new TextEncoder().encode(stateJson).byteLength > MAX_ERRL_STATE_BYTES) {
        return NextResponse.json(
          { error: `Design state is too large (max ${Math.round(MAX_ERRL_STATE_BYTES / 1024)} KB).` },
          { status: 413, headers }
        );
      }
    } catch {
      return NextResponse.json({ error: 'Invalid design state JSON.' }, { status: 400, headers });
    }
  }

  const db = await getDb();
  const bucket = await getUploadsBucket();
  const now = Date.now();
  const requestedId = typeof body?.id === 'string' ? body.id.trim().slice(0, 80) : '';

  try {
    let existing = null;
    if (requestedId) {
      existing = await db
        .prepare('SELECT id, user_id, svg_key, created_at FROM user_errl_designs WHERE id = ?')
        .bind(requestedId)
        .first();
      if (existing && existing.user_id !== user.id) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403, headers });
      }
    }

    if (!existing) {
      const countRow = await db
        .prepare('SELECT COUNT(*) AS c FROM user_errl_designs WHERE user_id = ?')
        .bind(user.id)
        .first();
      if (Number(countRow?.c || 0) >= ERRL_DESIGNS_MAX) {
        return NextResponse.json(
          { error: `Saved Errl library is full (max ${ERRL_DESIGNS_MAX}). Delete an older design first.` },
          { status: 400, headers }
        );
      }
    }

    const svgKey = buildImageKey('errl-designs', `${user.id.slice(0, 8)}-errl.svg`);
    await bucket.put(svgKey, svgCheck.svg, {
      httpMetadata: { contentType: 'image/svg+xml' },
    });

    const id = existing ? existing.id : (requestedId && !requestedId.startsWith('builtin-') ? requestedId : crypto.randomUUID());
    const createdAt = existing ? Number(existing.created_at) || now : now;

    if (existing) {
      await db
        .prepare(
          `UPDATE user_errl_designs
           SET name = ?, svg_key = ?, state_json = ?, piece_count = ?, updated_at = ?
           WHERE id = ? AND user_id = ?`
        )
        .bind(name, svgKey, stateJson, pieceCount, now, id, user.id)
        .run();
      // Keep any existing gallery entry pointing to the updated SVG revision
      await db
        .prepare('UPDATE user_gallery_images SET image_key = ? WHERE user_id = ? AND image_key = ?')
        .bind(svgKey, user.id, existing.svg_key)
        .run();
    } else {
      await db
        .prepare(
          `INSERT INTO user_errl_designs (id, user_id, name, svg_key, state_json, piece_count, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .bind(id, user.id, name, svgKey, stateJson, pieceCount, createdAt, now)
        .run();
    }

    return NextResponse.json(
      {
        ok: true,
        design: {
          id,
          name,
          svg_key: svgKey,
          url: `/api/media/${svgKey}`,
          piece_count: pieceCount,
          created_at: createdAt,
          updated_at: now,
        },
      },
      { headers }
    );
  } catch (error) {
    console.error('[api/account/errl-designs] POST failed:', error?.message || error);
    return NextResponse.json(
      { error: 'Could not save Errl design (ensure migration 0086 is applied).' },
      { status: 500, headers }
    );
  }
}
