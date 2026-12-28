import { NextResponse } from 'next/server';
import { getDb } from '../../../../lib/db';
import { getSessionUser } from '../../../../lib/auth';
import { getUploadsBucket, buildImageKey, isAllowedImage } from '../../../../lib/uploads';
import { PROFILE_GALLERY_DISPLAY_LIMIT } from '../../../../lib/mediaLimits';

async function userOwnsMediaKey(db, user, imageKey) {
  const key = String(imageKey || '').trim().replace(/^\/+/, '');
  if (!key || key.includes('..')) return false;
  if (user.avatar_key && user.avatar_key === key) return true;

  try {
    const design = await db
      .prepare('SELECT id FROM user_errl_designs WHERE user_id = ? AND svg_key = ?')
      .bind(user.id, key)
      .first();
    if (design) return true;
  } catch {
    // ignore if migration 0086 not yet applied
  }

  const likePattern = `%/api/media/${key}%`;
  const checks = [
    ['SELECT id FROM forum_threads WHERE author_user_id = ? AND COALESCE(is_deleted, 0) = 0 AND (image_key = ? OR body LIKE ?) LIMIT 1', [user.id, key, likePattern]],
    ['SELECT id FROM posts WHERE author_user_id = ? AND COALESCE(is_deleted, 0) = 0 AND (image_key = ? OR body LIKE ?) LIMIT 1', [user.id, key, likePattern]],
    ['SELECT id FROM dev_logs WHERE author_user_id = ? AND COALESCE(is_deleted, 0) = 0 AND (image_key = ? OR body LIKE ?) LIMIT 1', [user.id, key, likePattern]],
    ['SELECT id FROM music_posts WHERE author_user_id = ? AND COALESCE(is_deleted, 0) = 0 AND (image_key = ? OR body LIKE ?) LIMIT 1', [user.id, key, likePattern]],
    ['SELECT id FROM projects WHERE author_user_id = ? AND COALESCE(is_deleted, 0) = 0 AND (image_key = ? OR description LIKE ?) LIMIT 1', [user.id, key, likePattern]],
    ['SELECT id FROM events WHERE author_user_id = ? AND COALESCE(is_deleted, 0) = 0 AND (image_key = ? OR details LIKE ?) LIMIT 1', [user.id, key, likePattern]],
    ['SELECT id FROM timeline_updates WHERE author_user_id = ? AND COALESCE(is_deleted, 0) = 0 AND (image_key = ? OR body LIKE ?) LIMIT 1', [user.id, key, likePattern]],
    ['SELECT id FROM project_replies WHERE author_user_id = ? AND COALESCE(is_deleted, 0) = 0 AND (image_key = ? OR body LIKE ?) LIMIT 1', [user.id, key, likePattern]],
    ['SELECT id FROM project_updates WHERE author_user_id = ? AND COALESCE(is_deleted, 0) = 0 AND (image_key = ? OR body LIKE ?) LIMIT 1', [user.id, key, likePattern]],
    ['SELECT id FROM forum_replies WHERE author_user_id = ? AND COALESCE(is_deleted, 0) = 0 AND (image_key = ? OR body LIKE ?) LIMIT 1', [user.id, key, likePattern]],
  ];

  for (const [sql, params] of checks) {
    try {
      const row = await db.prepare(sql).bind(...params).first();
      if (row) return true;
    } catch {
      // ignore missing optional table/column
    }
  }
  return false;
}

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }

  const db = await getDb();
  const { results: rows } = await db
    .prepare(
      `SELECT id, user_id, image_key, caption, is_cover, order_index, created_at
       FROM user_gallery_images
       WHERE user_id = ?
       ORDER BY is_cover DESC, order_index ASC, created_at DESC
       LIMIT ?`
    )
    .bind(user.id, PROFILE_GALLERY_DISPLAY_LIMIT)
    .all();

  const entries = (rows || []).map((r) => ({
    id: r.id,
    image_key: r.image_key,
    caption: r.caption || '',
    is_cover: Boolean(r.is_cover),
    order_index: r.order_index,
    created_at: r.created_at,
  }));

  return NextResponse.json({ entries, limit: PROFILE_GALLERY_DISPLAY_LIMIT });
}

export async function POST(request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }

  const db = await getDb();
  const contentType = request.headers.get('content-type') || '';

  // JSON path: pin an existing owned Forum photo, Errl Designer SVG, or Avatar onto Profile Gallery
  if (contentType.includes('application/json')) {
    let body;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
    }
    const imageKey = String(body?.image_key || '').trim().replace(/^\/+/, '');
    if (!imageKey) {
      return NextResponse.json({ error: 'Missing image_key' }, { status: 400 });
    }

    const existing = await db
      .prepare('SELECT id, image_key, caption, is_cover, order_index, created_at FROM user_gallery_images WHERE user_id = ? AND image_key = ?')
      .bind(user.id, imageKey)
      .first();
    if (existing) {
      return NextResponse.json({
        success: true,
        alreadyExists: true,
        entry: {
          id: existing.id,
          image_key: existing.image_key,
          caption: existing.caption || '',
          is_cover: Boolean(existing.is_cover),
          order_index: existing.order_index,
          created_at: existing.created_at,
        },
      });
    }

    const owns = await userOwnsMediaKey(db, user, imageKey);
    if (!owns) {
      return NextResponse.json({ error: 'You can only display photos or Errls you own.' }, { status: 403 });
    }

    const countRow = await db
      .prepare('SELECT COUNT(*) as c FROM user_gallery_images WHERE user_id = ?')
      .bind(user.id)
      .first();
    const count = Number(countRow?.c ?? 0);
    if (count >= PROFILE_GALLERY_DISPLAY_LIMIT) {
      return NextResponse.json(
        { error: `Profile Gallery displays up to ${PROFILE_GALLERY_DISPLAY_LIMIT} items. Remove one first.` },
        { status: 400 }
      );
    }

    const caption = String(body?.caption || '').trim().slice(0, 500);
    const id = crypto.randomUUID();
    const created_at = Date.now();
    await db
      .prepare(
        `INSERT INTO user_gallery_images (id, user_id, image_key, caption, is_cover, order_index, created_at)
         VALUES (?, ?, ?, ?, 0, ?, ?)`
      )
      .bind(id, user.id, imageKey, caption || null, count, created_at)
      .run();

    return NextResponse.json({
      success: true,
      entry: { id, image_key: imageKey, caption, is_cover: false, order_index: count, created_at },
    });
  }

  let formData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: 'Invalid form data' }, { status: 400 });
  }

  const imageFile = formData.get('image') ?? formData.get('file');
  if (!imageFile || typeof imageFile === 'string') {
    return NextResponse.json({ error: 'Missing image file' }, { status: 400 });
  }

  const validation = isAllowedImage(imageFile);
  if (!validation.ok) {
    return NextResponse.json({ error: validation.reason === 'too_large' ? 'Image too large' : 'Invalid image type' }, { status: 400 });
  }

  const { results: countRows } = await db
    .prepare('SELECT COUNT(*) as c FROM user_gallery_images WHERE user_id = ?')
    .bind(user.id)
    .all();
  const count = Number(countRows?.[0]?.c ?? 0);
  if (count >= PROFILE_GALLERY_DISPLAY_LIMIT) {
    return NextResponse.json(
      { error: `Gallery limited to ${PROFILE_GALLERY_DISPLAY_LIMIT} items displayed on your profile` },
      { status: 400 }
    );
  }

  const bucket = await getUploadsBucket();
  const imageKey = buildImageKey('gallery', imageFile.name || 'image');
  const caption = String(formData.get('caption') || '').trim().slice(0, 500);
  const id = crypto.randomUUID();
  const created_at = Date.now();

  await bucket.put(imageKey, await imageFile.arrayBuffer(), {
    httpMetadata: { contentType: imageFile.type || 'image/jpeg' },
  });

  const order_index = count;

  await db
    .prepare(
      `INSERT INTO user_gallery_images (id, user_id, image_key, caption, is_cover, order_index, created_at)
       VALUES (?, ?, ?, ?, 0, ?, ?)`
    )
    .bind(id, user.id, imageKey, caption || null, order_index, created_at)
    .run();

  return NextResponse.json({
    success: true,
    entry: { id, image_key: imageKey, caption: caption || '', is_cover: false, order_index, created_at },
  });
}
