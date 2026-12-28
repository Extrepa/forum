import { NextResponse } from 'next/server';
import { getDb } from '../../../../lib/db';
import { getSessionUser } from '../../../../lib/auth';
import { postTypeLabel, postTypePath } from '../../../../lib/contentTypes';
import { POSTED_MEDIA_QUERY_LIMIT, PROFILE_GALLERY_DISPLAY_LIMIT } from '../../../../lib/mediaLimits';

export const dynamic = 'force-dynamic';

const INLINE_MEDIA_RE = /\/api\/media\/([a-zA-Z0-9._\-/%]+)/g;

function extractInlineKeys(text) {
  if (!text || typeof text !== 'string') return [];
  const keys = [];
  let match;
  INLINE_MEDIA_RE.lastIndex = 0;
  while ((match = INLINE_MEDIA_RE.exec(text)) !== null) {
    try {
      const decoded = decodeURIComponent(match[1]).replace(/[),.;:!?]+$/, '');
      if (decoded && !decoded.includes('..')) keys.push(decoded);
    } catch {
      // ignore malformed uri sequences
    }
  }
  return keys;
}

async function safeAll(db, sql, userId) {
  try {
    const res = await db.prepare(sql).bind(userId).all();
    return Array.isArray(res?.results) ? res.results : [];
  } catch {
    return [];
  }
}

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }

  const db = await getDb();
  const byKey = new Map();

  const record = (rawKey, meta) => {
    const key = String(rawKey || '').trim().replace(/^\/+/, '');
    if (!key || key.includes('..')) return;
    if (byKey.has(key)) return;
    byKey.set(key, {
      imageKey: key,
      url: `/api/media/${key}`,
      sourceType: meta.sourceType,
      sourceLabel: meta.sourceLabel,
      sourceId: meta.sourceId,
      sourceTitle: meta.sourceTitle || 'Untitled post',
      sourceHref: meta.sourceHref,
      createdAt: Number(meta.createdAt) || 0,
    });
  };

  const sources = [
    {
      sql: `SELECT id, title, body, image_key, is_shitpost, created_at FROM forum_threads WHERE author_user_id = ? AND COALESCE(is_deleted, 0) = 0 ORDER BY created_at DESC LIMIT 80`,
      map: (r) => ({
        body: r.body,
        sourceType: r.is_shitpost ? 'shitpost' : 'forum_thread',
        sourceLabel: r.is_shitpost ? 'Shitposts' : 'General',
        sourceId: r.id,
        sourceTitle: r.title,
        sourceHref: r.is_shitpost ? `/shitposts/${r.id}` : `/lobby/${r.id}`,
        createdAt: r.created_at,
      }),
    },
    {
      sql: `SELECT id, type, section_scope, title, body, image_key, created_at FROM posts WHERE author_user_id = ? AND COALESCE(is_deleted, 0) = 0 ORDER BY created_at DESC LIMIT 80`,
      map: (r) => ({
        body: r.body,
        sourceType: r.type || 'post',
        sourceLabel: r.section_scope === 'nomads' ? 'Nomads' : postTypeLabel(r.type),
        sourceId: r.id,
        sourceTitle: r.title,
        sourceHref: `${r.section_scope === 'nomads' ? '/nomads' : postTypePath(r.type)}/${r.id}`,
        createdAt: r.created_at,
      }),
    },
    {
      sql: `SELECT id, title, body, image_key, created_at FROM dev_logs WHERE author_user_id = ? AND COALESCE(is_deleted, 0) = 0 ORDER BY created_at DESC LIMIT 80`,
      map: (r) => ({
        body: r.body,
        sourceType: 'dev_log',
        sourceLabel: 'Development',
        sourceId: r.id,
        sourceTitle: r.title,
        sourceHref: `/devlog/${r.id}`,
        createdAt: r.created_at,
      }),
    },
    {
      sql: `SELECT id, title, body, image_key, created_at FROM music_posts WHERE author_user_id = ? AND COALESCE(is_deleted, 0) = 0 ORDER BY created_at DESC LIMIT 80`,
      map: (r) => ({
        body: r.body,
        sourceType: 'music_post',
        sourceLabel: 'Music',
        sourceId: r.id,
        sourceTitle: r.title,
        sourceHref: `/music/${r.id}`,
        createdAt: r.created_at,
      }),
    },
    {
      sql: `SELECT id, title, description AS body, image_key, created_at FROM projects WHERE author_user_id = ? AND COALESCE(is_deleted, 0) = 0 ORDER BY created_at DESC LIMIT 80`,
      map: (r) => ({
        body: r.body,
        sourceType: 'project',
        sourceLabel: 'Projects',
        sourceId: r.id,
        sourceTitle: r.title,
        sourceHref: `/projects/${r.id}`,
        createdAt: r.created_at,
      }),
    },
    {
      sql: `SELECT id, title, details AS body, image_key, created_at FROM events WHERE author_user_id = ? AND COALESCE(is_deleted, 0) = 0 ORDER BY created_at DESC LIMIT 80`,
      map: (r) => ({
        body: r.body,
        sourceType: 'event',
        sourceLabel: 'Events',
        sourceId: r.id,
        sourceTitle: r.title,
        sourceHref: `/events/${r.id}`,
        createdAt: r.created_at,
      }),
    },
    {
      sql: `SELECT id, title, body, image_key, created_at FROM timeline_updates WHERE author_user_id = ? AND COALESCE(is_deleted, 0) = 0 ORDER BY created_at DESC LIMIT 80`,
      map: (r) => ({
        body: r.body,
        sourceType: 'timeline_update',
        sourceLabel: 'Announcements',
        sourceId: r.id,
        sourceTitle: r.title,
        sourceHref: `/announcements/${r.id}`,
        createdAt: r.created_at,
      }),
    },
    {
      sql: `SELECT pr.id, pr.project_id, pr.body, pr.image_key, pr.created_at, p.title AS parent_title
            FROM project_replies pr
            LEFT JOIN projects p ON p.id = pr.project_id
            WHERE pr.author_user_id = ? AND COALESCE(pr.is_deleted, 0) = 0
            ORDER BY pr.created_at DESC LIMIT 60`,
      map: (r) => ({
        body: r.body,
        sourceType: 'project_reply',
        sourceLabel: 'Projects',
        sourceId: r.project_id,
        sourceTitle: r.parent_title ? `Reply on: ${r.parent_title}` : 'Project reply',
        sourceHref: `/projects/${r.project_id}`,
        createdAt: r.created_at,
      }),
    },
    {
      sql: `SELECT pu.id, pu.project_id, pu.body, pu.image_key, pu.created_at, p.title AS parent_title
            FROM project_updates pu
            LEFT JOIN projects p ON p.id = pu.project_id
            WHERE pu.author_user_id = ? AND COALESCE(pu.is_deleted, 0) = 0
            ORDER BY pu.created_at DESC LIMIT 60`,
      map: (r) => ({
        body: r.body,
        sourceType: 'project_update',
        sourceLabel: 'Projects',
        sourceId: r.project_id,
        sourceTitle: r.parent_title ? `Update on: ${r.parent_title}` : 'Project update',
        sourceHref: `/projects/${r.project_id}`,
        createdAt: r.created_at,
      }),
    },
    {
      sql: `SELECT fr.id, fr.thread_id, fr.body, fr.image_key, fr.created_at, ft.title AS parent_title, ft.is_shitpost
            FROM forum_replies fr
            LEFT JOIN forum_threads ft ON ft.id = fr.thread_id
            WHERE fr.author_user_id = ? AND COALESCE(fr.is_deleted, 0) = 0
            ORDER BY fr.created_at DESC LIMIT 60`,
      map: (r) => ({
        body: r.body,
        sourceType: 'forum_reply',
        sourceLabel: r.is_shitpost ? 'Shitposts' : 'General',
        sourceId: r.thread_id,
        sourceTitle: r.parent_title ? `Reply on: ${r.parent_title}` : 'Forum reply',
        sourceHref: r.is_shitpost ? `/shitposts/${r.thread_id}` : `/lobby/${r.thread_id}`,
        createdAt: r.created_at,
      }),
    },
  ];

  const batches = await Promise.all(
    sources.map(async (src) => {
      const rows = await safeAll(db, src.sql, user.id);
      return { rows, map: src.map };
    })
  );

  for (const { rows, map } of batches) {
    for (const r of rows) {
      const meta = map(r);
      if (r.image_key) record(r.image_key, meta);
      for (const inlineKey of extractInlineKeys(meta.body)) {
        record(inlineKey, meta);
      }
    }
  }

  const { results: galleryRows } = await db
    .prepare('SELECT id, image_key, caption, is_cover FROM user_gallery_images WHERE user_id = ?')
    .bind(user.id)
    .all();

  const galleryByKey = new Map();
  for (const g of galleryRows || []) {
    if (g.image_key) galleryByKey.set(g.image_key, g);
  }

  const items = Array.from(byKey.values())
    .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
    .slice(0, POSTED_MEDIA_QUERY_LIMIT)
    .map((item) => {
      const gal = galleryByKey.get(item.imageKey) || null;
      return {
        ...item,
        inGallery: Boolean(gal),
        galleryId: gal?.id || null,
        isCover: Boolean(gal?.is_cover),
        galleryCaption: gal?.caption || '',
      };
    });

  return NextResponse.json({
    ok: true,
    items,
    galleryCount: (galleryRows || []).length,
    galleryLimit: PROFILE_GALLERY_DISPLAY_LIMIT,
  });
}
