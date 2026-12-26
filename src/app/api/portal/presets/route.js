import { NextResponse } from 'next/server';
import { getDb } from '../../../../lib/db';
import { getSessionUser } from '../../../../lib/auth';
import { isAdminUser } from '../../../../lib/admin';
import {
  corsPreflight,
  getCorsHeaders,
  rejectDisallowedOrigin,
} from '../../../../lib/cors';

export const dynamic = 'force-dynamic';

const MAX_PAYLOAD_BYTES = 32768;
const MAX_USER_PRESETS = 12;
const SITE_DEFAULT_SLUG = '__site_default__';
const CORS_OPTS = {
  methods: 'GET, POST, DELETE, OPTIONS',
  credentials: true,
  extraHeaders: { 'Cache-Control': 'no-store' },
};

function safeParseJson(raw) {
  if (!raw || typeof raw !== 'string') return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function slugify(name) {
  const s = String(name || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return s || `preset-${Date.now()}`;
}

export async function OPTIONS(request) {
  return corsPreflight(request, CORS_OPTS);
}

export async function GET(request) {
  const headers = getCorsHeaders(request, CORS_OPTS);
  const user = await getSessionUser();

  try {
    const db = await getDb();
    let rows = [];
    if (user) {
      const out = await db
        .prepare(
          `SELECT id, slug, name, blurb, scope, owner_user_id, payload_json, created_at, updated_at
           FROM portal_presets
           WHERE scope = 'global' OR (scope = 'user' AND owner_user_id = ?)
           ORDER BY CASE scope WHEN 'global' THEN 0 ELSE 1 END, updated_at DESC
           LIMIT 50`
        )
        .bind(user.id)
        .all();
      rows = out?.results || [];
    } else {
      const out = await db
        .prepare(
          `SELECT id, slug, name, blurb, scope, owner_user_id, payload_json, created_at, updated_at
           FROM portal_presets
           WHERE scope = 'global'
           ORDER BY updated_at DESC
           LIMIT 30`
        )
        .all();
      rows = out?.results || [];
    }

    let siteDefault = null;
    const presets = [];
    for (const row of rows) {
      const payload = safeParseJson(row.payload_json) || {};
      if (!payload || typeof payload !== 'object') continue;
      if (row.scope === 'global' && row.slug === SITE_DEFAULT_SLUG) {
        siteDefault = {
          id: row.id,
          payload,
          updatedAt: row.updated_at,
        };
        continue;
      }
      presets.push({
        id: row.id,
        slug: row.slug,
        name: row.name,
        blurb: row.blurb || '',
        scope: row.scope,
        canDelete: Boolean(user && (isAdminUser(user) || row.owner_user_id === user.id)),
        payload,
        updatedAt: row.updated_at,
      });
    }

    return NextResponse.json(
      {
        ok: true,
        isAdmin: Boolean(user && isAdminUser(user)),
        presets,
        siteDefault,
      },
      { headers }
    );
  } catch (err) {
    // Rollout-safe if migration 0084 hasn't been applied yet
    return NextResponse.json(
      { ok: true, isAdmin: Boolean(user && isAdminUser(user)), presets: [], siteDefault: null, notReady: true },
      { headers }
    );
  }
}

export async function POST(request) {
  const rejected = rejectDisallowedOrigin(request, CORS_OPTS);
  if (rejected) return rejected;
  const headers = getCorsHeaders(request, CORS_OPTS);
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Sign in to save presets.' }, { status: 401, headers });
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload.' }, { status: 400, headers });
  }

  const isSiteDefault = body?.kind === 'site_default';
  if (isSiteDefault) {
    if (!isAdminUser(user)) {
      return NextResponse.json({ error: 'Only admins can update the global site default.' }, { status: 403, headers });
    }
    const payload = body?.payload;
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      return NextResponse.json({ error: 'Preset payload object is required.' }, { status: 400, headers });
    }
    const payloadJson = JSON.stringify(payload);
    if (payloadJson.length > MAX_PAYLOAD_BYTES) {
      return NextResponse.json({ error: 'Site default payload is too large.' }, { status: 400, headers });
    }
    const now = Date.now();
    try {
      const db = await getDb();
      const existing = await db
        .prepare("SELECT id FROM portal_presets WHERE scope = 'global' AND slug = ?")
        .bind(SITE_DEFAULT_SLUG)
        .first();
      if (existing?.id) {
        await db
          .prepare('UPDATE portal_presets SET name = ?, blurb = ?, owner_user_id = ?, payload_json = ?, updated_at = ? WHERE id = ?')
          .bind('Site Default', 'Global default Errl Phone settings', user.id, payloadJson, now, existing.id)
          .run();
        return NextResponse.json(
          { ok: true, kind: 'site_default', id: existing.id, slug: SITE_DEFAULT_SLUG, payload, updatedAt: now },
          { headers }
        );
      }
      const id = crypto.randomUUID();
      await db
        .prepare(
          `INSERT INTO portal_presets (id, slug, name, blurb, scope, owner_user_id, payload_json, created_at, updated_at)
           VALUES (?, ?, ?, ?, 'global', ?, ?, ?, ?)`
        )
        .bind(id, SITE_DEFAULT_SLUG, 'Site Default', 'Global default Errl Phone settings', user.id, payloadJson, now, now)
        .run();
      return NextResponse.json(
        { ok: true, kind: 'site_default', id, slug: SITE_DEFAULT_SLUG, payload, updatedAt: now },
        { headers }
      );
    } catch (err) {
      return NextResponse.json(
        { error: 'Site default storage not ready yet (apply migration 0084_portal_presets.sql).' },
        { status: 503, headers }
      );
    }
  }

  const name = String(body?.name || '').trim().slice(0, 48);
  const blurb = String(body?.blurb || '').trim().slice(0, 140);
  const requestedScope = body?.scope === 'global' ? 'global' : 'user';
  if (requestedScope === 'global' && !isAdminUser(user)) {
    return NextResponse.json({ error: 'Only admins can publish global presets.' }, { status: 403, headers });
  }
  if (!name) {
    return NextResponse.json({ error: 'Preset name is required.' }, { status: 400, headers });
  }

  const payload = body?.payload;
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return NextResponse.json({ error: 'Preset payload object is required.' }, { status: 400, headers });
  }

  const payloadJson = JSON.stringify(payload);
  if (payloadJson.length > MAX_PAYLOAD_BYTES) {
    return NextResponse.json({ error: 'Preset payload is too large.' }, { status: 400, headers });
  }

  const slug = slugify(name);
  const now = Date.now();
  const id = crypto.randomUUID();

  try {
    const db = await getDb();
    if (requestedScope === 'user') {
      const countRow = await db
        .prepare("SELECT COUNT(*) AS count FROM portal_presets WHERE scope = 'user' AND owner_user_id = ?")
        .bind(user.id)
        .first();
      const existing = await db
        .prepare("SELECT id FROM portal_presets WHERE scope = 'user' AND owner_user_id = ? AND slug = ?")
        .bind(user.id, slug)
        .first();
      if (!existing && Number(countRow?.count || 0) >= MAX_USER_PRESETS) {
        return NextResponse.json(
          { error: `Maximum ${MAX_USER_PRESETS} custom presets reached. Delete one to add another.` },
          { status: 400, headers }
        );
      }
    }

    const existing = await db
      .prepare('SELECT id FROM portal_presets WHERE scope = ? AND owner_user_id = ? AND slug = ?')
      .bind(requestedScope, user.id, slug)
      .first();

    if (existing?.id) {
      await db
        .prepare('UPDATE portal_presets SET name = ?, blurb = ?, payload_json = ?, updated_at = ? WHERE id = ?')
        .bind(name, blurb, payloadJson, now, existing.id)
        .run();
      return NextResponse.json(
        { ok: true, id: existing.id, slug, name, blurb, scope: requestedScope, payload, updatedAt: now },
        { headers }
      );
    }

    await db
      .prepare(
        `INSERT INTO portal_presets (id, slug, name, blurb, scope, owner_user_id, payload_json, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(id, slug, name, blurb, requestedScope, user.id, payloadJson, now, now)
      .run();

    return NextResponse.json(
      { ok: true, id, slug, name, blurb, scope: requestedScope, payload, updatedAt: now },
      { headers }
    );
  } catch (err) {
    return NextResponse.json(
      { error: 'Preset storage not ready yet (apply migration 0084_portal_presets.sql).' },
      { status: 503, headers }
    );
  }
}

export async function DELETE(request) {
  const rejected = rejectDisallowedOrigin(request, CORS_OPTS);
  if (rejected) return rejected;
  const headers = getCorsHeaders(request, CORS_OPTS);
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401, headers });
  }

  const url = new URL(request.url);
  if (url.searchParams.get('kind') === 'site_default') {
    if (!isAdminUser(user)) {
      return NextResponse.json({ error: 'Only admins can clear the global site default.' }, { status: 403, headers });
    }
    try {
      const db = await getDb();
      await db
        .prepare("DELETE FROM portal_presets WHERE scope = 'global' AND slug = ?")
        .bind(SITE_DEFAULT_SLUG)
        .run();
      return NextResponse.json({ ok: true, kind: 'site_default', cleared: true }, { headers });
    } catch (err) {
      return NextResponse.json({ error: 'Unable to clear site default.' }, { status: 500, headers });
    }
  }

  const id = String(url.searchParams.get('id') || '').trim();
  if (!id) {
    return NextResponse.json({ error: 'Preset id is required.' }, { status: 400, headers });
  }

  try {
    const db = await getDb();
    const row = await db
      .prepare('SELECT id, owner_user_id FROM portal_presets WHERE id = ?')
      .bind(id)
      .first();
    if (!row) {
      return NextResponse.json({ error: 'Preset not found.' }, { status: 404, headers });
    }
    if (!isAdminUser(user) && row.owner_user_id !== user.id) {
      return NextResponse.json({ error: 'forbidden' }, { status: 403, headers });
    }

    await db.prepare('DELETE FROM portal_presets WHERE id = ?').bind(id).run();
    return NextResponse.json({ ok: true, id }, { headers });
  } catch (err) {
    return NextResponse.json({ error: 'Unable to delete preset.' }, { status: 500, headers });
  }
}
