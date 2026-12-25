import { NextResponse } from 'next/server';
import { getCloudflareContext } from '@opennextjs/cloudflare';
import { getDb } from '../../../lib/db';
import { getSessionUser } from '../../../lib/auth';
import { buildImageKey, canUploadImages, getUploadsBucket, isAllowedImage } from '../../../lib/uploads';
import { parseLocalDateTimeToUTC } from '../../../lib/dates';
import { createMentionNotifications } from '../../../lib/mentions';
import { isImageUploadsEnabled } from '../../../lib/settings';
import { notifyAdminsOfNewPost } from '../../../lib/adminNotifications';
import { notifyUsersOfNewContent } from '../../../lib/siteNotifications';
import { normalizeVisibilityScope } from '../../../lib/visibility';
import { isDripNomadUser } from '../../../lib/roles';

export async function POST(request) {
  const user = await getSessionUser();
  const redirectUrl = new URL('/events', request.url);

  if (!user || !user.password_hash) {
    redirectUrl.searchParams.set('error', 'claim');
    return NextResponse.redirect(redirectUrl, 303);
  }

  const db = await getDb();
  const imageUploadsEnabled = await isImageUploadsEnabled(db);

  const formData = await request.formData();
  const title = String(formData.get('title') || '').trim();
  const body = String(formData.get('body') || '').trim();
  const startsAtRaw = String(formData.get('starts_at') || '').trim();
  const startsAt = parseLocalDateTimeToUTC(startsAtRaw);
  const endsAtRaw = String(formData.get('ends_at') || '').trim();
  const endsAt = endsAtRaw ? parseLocalDateTimeToUTC(endsAtRaw) : null;
  const requestedNomadVisibility = String(formData.get('visibility_scope_nomads') || '').trim() === '1';
  if (requestedNomadVisibility && !isDripNomadUser(user)) {
    redirectUrl.searchParams.set('error', 'unauthorized');
    return NextResponse.redirect(redirectUrl, 303);
  }
  const visibilityScope = normalizeVisibilityScope(requestedNomadVisibility ? 'nomads' : 'members', {
    allowNomads: isDripNomadUser(user),
  });

  if (!title || !startsAt) {
    redirectUrl.searchParams.set('error', 'missing');
    return NextResponse.redirect(redirectUrl, 303);
  }
  if (endsAtRaw && !endsAt) {
    redirectUrl.searchParams.set('error', 'invalid_end');
    return NextResponse.redirect(redirectUrl, 303);
  }
  if (endsAt && endsAt < startsAt) {
    redirectUrl.searchParams.set('error', 'invalid_end');
    return NextResponse.redirect(redirectUrl, 303);
  }

  // Handle image upload for events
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

  let imageKey = null;
  if (imageFile && imageFile.size > 0) {
    const { env } = await getCloudflareContext({ async: true });
    if (!canUploadImages(user, env)) {
      redirectUrl.searchParams.set('error', 'upload');
      return NextResponse.redirect(redirectUrl, 303);
    }
    const bucket = await getUploadsBucket();
    imageKey = buildImageKey('events', imageFile.name || 'image');
    await bucket.put(imageKey, await imageFile.arrayBuffer(), {
      httpMetadata: { contentType: imageFile.type }
    });
  }

  const eventId = crypto.randomUUID();
  const now = Date.now();
  try {
    await db
      .prepare(
        'INSERT INTO events (id, author_user_id, title, details, starts_at, ends_at, created_at, image_key, visibility_scope, section_scope) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
      )
      .bind(
        eventId,
        user.id,
        title,
        body || null,
        startsAt,
        endsAt,
        now,
        imageKey,
        visibilityScope,
        visibilityScope === 'nomads' ? 'nomads' : 'default'
      )
      .run();
  } catch (e) {
    await db
      .prepare(
        'INSERT INTO events (id, author_user_id, title, details, starts_at, created_at, image_key, visibility_scope, section_scope) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
      )
      .bind(
        eventId,
        user.id,
        title,
        body || null,
        startsAt,
        now,
        imageKey,
        visibilityScope,
        visibilityScope === 'nomads' ? 'nomads' : 'default'
      )
      .run();
  }

  // Create mention notifications
  await createMentionNotifications({
    text: body,
    actorId: user.id,
    targetType: 'event',
    targetId: eventId,
    requestUrl: request.url
  });

  await notifyAdminsOfNewPost({
    db,
    actorUser: user,
    targetType: 'event',
    targetId: eventId,
    createdAt: now
  });

  await notifyUsersOfNewContent({
    db,
    actorUser: user,
    targetType: 'event',
    targetId: eventId,
    sectionKey: visibilityScope === 'nomads' ? 'nomads' : 'events',
    title,
    requestUrl: request.url,
    createdAt: now
  });

  return NextResponse.redirect(redirectUrl, 303);
}
