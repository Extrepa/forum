import { NextResponse } from 'next/server';
import { getCloudflareContext } from '@opennextjs/cloudflare';
import { getDb } from '../../../lib/db';
import { getSessionUser } from '../../../lib/auth';
import { buildImageKey, canUploadImages, getUploadsBucket, isAllowedImage } from '../../../lib/uploads';
import { createMentionNotifications } from '../../../lib/mentions';
import { isImageUploadsEnabled } from '../../../lib/settings';
import { isValidPostType, postTypeCollectionPath } from '../../../lib/contentTypes';
import { notifyAdminsOfNewPost } from '../../../lib/adminNotifications';
import { notifyUsersOfNewContent } from '../../../lib/siteNotifications';
import { normalizeVisibilityScope } from '../../../lib/visibility';
import { isDripNomadUser } from '../../../lib/roles';
import { logUserActivity } from '../../../lib/audit';

function normalizeType(raw) {
  return String(raw || '').trim().toLowerCase();
}

export async function GET(request) {
  const user = await getSessionUser();
  const url = new URL(request.url);
  const type = normalizeType(url.searchParams.get('type'));
  const includePrivate = !!user;
  const canViewNomads = isDripNomadUser(user);

  if (!isValidPostType(type)) {
    return NextResponse.json({ error: 'invalid_type' }, { status: 400 });
  }

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const db = await getDb();
  try {
    const out = await db
      .prepare(
        `SELECT posts.id, posts.type, posts.title, posts.body, posts.image_key, posts.is_private,
                COALESCE(posts.visibility_scope, 'members') AS visibility_scope,
                posts.created_at, posts.updated_at,
                users.username AS author_name
         FROM posts
         JOIN users ON users.id = posts.author_user_id
         WHERE posts.type = ?
           AND (${includePrivate ? '1=1' : 'posts.is_private = 0'})
           AND (${canViewNomads ? "1=1" : "(posts.visibility_scope IS NULL OR posts.visibility_scope = 'members')"})
         ORDER BY posts.created_at DESC
         LIMIT 50`
      )
      .bind(type)
      .all();
    return NextResponse.json(out?.results || []);
  } catch (e) {
    // Rollout compatibility if table isn't migrated yet.
    return NextResponse.json({ error: 'notready' }, { status: 409 });
  }
}

export async function POST(request) {
  const user = await getSessionUser();
  const redirectUrl = new URL('/', request.url);

  if (!user || !user.password_hash) {
    redirectUrl.searchParams.set('error', 'claim');
    return NextResponse.redirect(redirectUrl, 303);
  }

  const db = await getDb();
  const imageUploadsEnabled = await isImageUploadsEnabled(db);

  const formData = await request.formData();
  const type = normalizeType(formData.get('type'));
  const title = String(formData.get('title') || '').trim();
  const body = String(formData.get('body') || '').trim();
  const isPrivate = String(formData.get('is_private') || '').trim() === '1' ? 1 : 0;
  const requestedNomadVisibility = String(formData.get('visibility_scope_nomads') || '').trim() === '1';
  const requestedSectionScope = String(formData.get('section_scope') || '').trim().toLowerCase();
  const forceNomadVisibility = String(formData.get('force_nomad_visibility') || '').trim() === '1';
  const userCanUseNomadScope = isDripNomadUser(user);
  if ((requestedNomadVisibility || forceNomadVisibility) && !userCanUseNomadScope) {
    redirectUrl.searchParams.set('error', 'unauthorized');
    return NextResponse.redirect(redirectUrl, 303);
  }
  const sectionScope = (requestedSectionScope === 'nomads' || type === 'nomads' || requestedNomadVisibility || forceNomadVisibility)
    ? 'nomads'
    : 'default';
  if (sectionScope === 'nomads' && !userCanUseNomadScope) {
    redirectUrl.searchParams.set('error', 'unauthorized');
    return NextResponse.redirect(redirectUrl, 303);
  }
  const visibilityScope = normalizeVisibilityScope(sectionScope === 'nomads' ? 'nomads' : 'members', {
    allowNomads: userCanUseNomadScope,
  });
  if (type === 'nomads' && !userCanUseNomadScope) {
    redirectUrl.searchParams.set('error', 'unauthorized');
    return NextResponse.redirect(redirectUrl, 303);
  }

  if (!isValidPostType(type)) {
    redirectUrl.searchParams.set('error', 'invalid_type');
    redirectUrl.pathname = '/';
    return NextResponse.redirect(redirectUrl, 303);
  }

  redirectUrl.pathname = sectionScope === 'nomads' ? '/nomads' : postTypeCollectionPath(type);

  // Lore/Memories can have empty title; others default.
  const finalTitle = title || (type === 'bugs' ? 'Bug report' : type === 'art' ? 'Untitled' : 'Untitled');
  if (!body && type !== 'art') {
    redirectUrl.searchParams.set('error', 'missing');
    return NextResponse.redirect(redirectUrl, 303);
  }

  const formImage = formData.get('image');
  const imageFile = formImage && typeof formImage === 'object' && 'arrayBuffer' in formImage ? formImage : null;
  if (imageFile && imageFile.size > 0 && !imageUploadsEnabled) {
    redirectUrl.searchParams.set('error', 'image_uploads_disabled');
    return NextResponse.redirect(redirectUrl, 303);
  }
  const validation = imageFile ? isAllowedImage(imageFile) : { ok: true };
  if (!validation.ok) {
    redirectUrl.searchParams.set('error', validation.reason);
    return NextResponse.redirect(redirectUrl, 303);
  }

  // Art requires an image.
  if (type === 'art' && (!imageFile || imageFile.size <= 0)) {
    redirectUrl.searchParams.set('error', 'missing_image');
    return NextResponse.redirect(redirectUrl, 303);
  }

  let imageKey = null;
  if (imageFile && imageFile.size > 0) {
    const { env } = await getCloudflareContext({ async: true });
    if (!canUploadImages(user, env)) {
      redirectUrl.searchParams.set('error', 'upload');
      return NextResponse.redirect(redirectUrl, 303);
    }
    const bucket = await getUploadsBucket();
    imageKey = buildImageKey(`posts-${type}`, imageFile.name || 'image');
    await bucket.put(imageKey, await imageFile.arrayBuffer(), {
      httpMetadata: { contentType: imageFile.type }
    });
  }

  const postId = crypto.randomUUID();
  const now = Date.now();
  try {
    await db
      .prepare(
        `INSERT INTO posts (id, author_user_id, type, title, body, image_key, is_private, visibility_scope, section_scope, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        postId,
        user.id,
        type,
        finalTitle,
        body || null,
        imageKey,
        isPrivate,
        visibilityScope,
        sectionScope,
        now
      )
      .run();

    // Create mention notifications
    await createMentionNotifications({
      text: body,
      actorId: user.id,
      targetType: type === 'about' ? 'about' : type,
      targetId: postId,
      requestUrl: request.url
    });

    await notifyAdminsOfNewPost({
      db,
      actorUser: user,
      targetType: 'post',
      targetId: postId,
      createdAt: now
    });

    await notifyUsersOfNewContent({
      db,
      actorUser: user,
      targetType: 'post',
      targetId: postId,
      sectionKey: sectionScope === 'nomads' ? 'nomads' : type,
      title: finalTitle,
      requestUrl: request.url,
      createdAt: now
    });

    try {
      await logUserActivity({
        userId: user.id,
        username: user.username || null,
        actionType: 'post_created',
        targetType: 'post',
        targetId: postId,
        targetTitle: finalTitle,
        sectionKey: type,
        source: 'posts',
      });
    } catch (logErr) {
      // Do not fail the request if activity log fails
    }

  } catch (e) {
    redirectUrl.searchParams.set('error', 'notready');
    return NextResponse.redirect(redirectUrl, 303);
  }

  return NextResponse.redirect(redirectUrl, 303);
}
