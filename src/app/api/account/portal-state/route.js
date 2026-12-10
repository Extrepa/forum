import { NextResponse } from 'next/server';
import { getDb } from '../../../../lib/db';
import { getSessionUser } from '../../../../lib/auth';
import {
  corsPreflight,
  getCorsHeaders,
  rejectDisallowedOrigin,
} from '../../../../lib/cors';

export const dynamic = 'force-dynamic';

const MAX_JSON_BYTES = 65536;
const ALLOWED_SVG_SOURCES = new Set(['default', 'forum-avatar', 'custom-pin']);

function safeParseJson(raw) {
  if (!raw || typeof raw !== 'string') return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export async function OPTIONS(request) {
  return corsPreflight(request, { methods: 'GET, POST, OPTIONS', credentials: true });
}

export async function GET(request) {
  const headers = getCorsHeaders(request, {
    methods: 'GET, POST, OPTIONS',
    credentials: true,
    extraHeaders: { 'Cache-Control': 'no-store' },
  });

  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401, headers });
  }

  try {
    const db = await getDb();
    const row = await db
      .prepare(
        'SELECT settings_json, rb_scores_json, active_svg_source, updated_at FROM user_portal_state WHERE user_id = ?'
      )
      .bind(user.id)
      .first();

    if (!row) {
      return NextResponse.json(
        {
          ok: true,
          settings: null,
          rbScores: null,
          activeSvgSource: 'default',
          updatedAt: null,
        },
        { headers }
      );
    }

    return NextResponse.json(
      {
        ok: true,
        settings: safeParseJson(row.settings_json),
        rbScores: safeParseJson(row.rb_scores_json),
        activeSvgSource: ALLOWED_SVG_SOURCES.has(row.active_svg_source)
          ? row.active_svg_source
          : 'default',
        updatedAt: Number(row.updated_at) || null,
      },
      { headers }
    );
  } catch (error) {
    console.warn('[api/account/portal-state] GET fallback:', error?.message || error);
    return NextResponse.json(
      {
        ok: true,
        settings: null,
        rbScores: null,
        activeSvgSource: 'default',
        updatedAt: null,
        pendingMigration: true,
      },
      { headers }
    );
  }
}

export async function POST(request) {
  const rejected = rejectDisallowedOrigin(request, {
    methods: 'GET, POST, OPTIONS',
    credentials: true,
  });
  if (rejected) return rejected;

  const headers = getCorsHeaders(request, {
    methods: 'GET, POST, OPTIONS',
    credentials: true,
    extraHeaders: { 'Cache-Control': 'no-store' },
  });

  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401, headers });
  }

  let payload = {};
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload.' }, { status: 400, headers });
  }

  const settingsJson =
    payload.settings !== undefined && payload.settings !== null
      ? JSON.stringify(payload.settings)
      : undefined;
  const rbScoresJson =
    payload.rbScores !== undefined && payload.rbScores !== null
      ? JSON.stringify(payload.rbScores)
      : undefined;

  if (
    (settingsJson && settingsJson.length > MAX_JSON_BYTES) ||
    (rbScoresJson && rbScoresJson.length > MAX_JSON_BYTES)
  ) {
    return NextResponse.json({ error: 'Portal state payload too large.' }, { status: 413, headers });
  }

  const activeSvgSource =
    typeof payload.activeSvgSource === 'string' && ALLOWED_SVG_SOURCES.has(payload.activeSvgSource)
      ? payload.activeSvgSource
      : undefined;

  const now = Date.now();
  const db = await getDb();

  try {
    const existing = await db
      .prepare(
        'SELECT settings_json, rb_scores_json, active_svg_source FROM user_portal_state WHERE user_id = ?'
      )
      .bind(user.id)
      .first();

    const nextSettings = settingsJson !== undefined ? settingsJson : existing?.settings_json ?? null;
    const nextScores = rbScoresJson !== undefined ? rbScoresJson : existing?.rb_scores_json ?? null;
    const nextSvgSource =
      activeSvgSource !== undefined ? activeSvgSource : existing?.active_svg_source ?? 'default';

    await db
      .prepare(
        `INSERT INTO user_portal_state (user_id, settings_json, rb_scores_json, active_svg_source, updated_at)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(user_id) DO UPDATE SET
           settings_json = excluded.settings_json,
           rb_scores_json = excluded.rb_scores_json,
           active_svg_source = excluded.active_svg_source,
           updated_at = excluded.updated_at`
      )
      .bind(user.id, nextSettings, nextScores, nextSvgSource, now)
      .run();

    return NextResponse.json(
      {
        ok: true,
        updatedAt: now,
        activeSvgSource: nextSvgSource,
      },
      { headers }
    );
  } catch (error) {
    console.error('[api/account/portal-state] POST failed:', error?.message || error);
    return NextResponse.json(
      { error: 'Portal sync unavailable (ensure migration 0080 is applied).' },
      { status: 409, headers }
    );
  }
}
