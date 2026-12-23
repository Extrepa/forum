import { NextResponse } from 'next/server';
import { getCloudflareContext } from '@opennextjs/cloudflare';
import { getDb } from '../../../../lib/db';
import { getSessionUser } from '../../../../lib/auth';
import { isAdminUser } from '../../../../lib/admin';
import { buildImageKey, canUploadImages, getUploadsBucket, isAllowedImage } from '../../../../lib/uploads';
import { parseLocalDateTimeToUTC } from '../../../../lib/dates';
import { isImageUploadsEnabled } from '../../../../lib/settings';
import { logAdminAction } from '../../../../lib/audit';
import { normalizeVisibilityScope } from '../../../../lib/visibility';
import { isDripNomadUser } from '../../../../lib/roles';

export async function POST(request, { params }) {
  const user = await getSessionUser();
  const redirectUrl = new URL(`/events/${params.id}`, request.url);

  if (!user || !user.password_hash) {
    redirectUrl.searchParams.set('error', 'claim');
    return NextResponse.redirect(redirectUrl, 303);
  }

  const db = await getDb();
  const existing = await db
    .prepare("SELECT author_user_id, COALESCE(visibility_scope, 'members') AS visibility_scope FROM events WHERE id = ?")
    .bind(params.id)
    .first();

  if (!existing) {
    redirectUrl.searchParams.set('error', 'notfound');
    return NextResponse.redirect(redirectUrl, 303);
  }

  if (existing.author_user_id !== user.id && !isAdminUser(user)) {
    redirectUrl.searchParams.set('error', 'unauthorized');
    return NextResponse.redirect(redirectUrl, 303);
  }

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
  const visibilityScope = normalizeVisibilityScope(requestedNomadVisibility ? 'nomads' : existing.visibility_scope, {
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

  const now = Date.now();
  try {
    if (imageKey) {
      await db
        .prepare(
          'UPDATE events SET title = ?, details = ?, starts_at = ?, ends_at = ?, image_key = ?, visibility_scope = ?, section_scope = ?, edited_at = ?, updated_by_user_id = ? WHERE id = ?'
        )
        .bind(
          title,
          body || null,
          startsAt,
          endsAt,
          imageKey,
          visibilityScope,
          visibilityScope === 'nomads' ? 'nomads' : 'default',
          now,
          user.id,
          params.id
        )
        .run();
    } else {
      await db
        .prepare(
          'UPDATE events SET title = ?, details = ?, starts_at = ?, ends_at = ?, visibility_scope = ?, section_scope = ?, edited_at = ?, updated_by_user_id = ? WHERE id = ?'
        )
        .bind(
          title,
          body || null,
          startsAt,
          endsAt,
          visibilityScope,
          visibilityScope === 'nomads' ? 'nomads' : 'default',
          now,
          user.id,
          params.id
        )
        .run();
    }
  } catch (e) {
    if (imageKey) {
      await db
        .prepare(
          'UPDATE events SET title = ?, details = ?, starts_at = ?, image_key = ?, visibility_scope = ?, section_scope = ? WHERE id = ?'
        )
        .bind(
          title,
          body || null,
          startsAt,
          imageKey,
          visibilityScope,
          visibilityScope === 'nomads' ? 'nomads' : 'default',
          params.id
        )
        .run();
    } else {
      await db
        .prepare(
          'UPDATE events SET title = ?, details = ?, starts_at = ?, visibility_scope = ?, section_scope = ? WHERE id = ?'
        )
        .bind(
          title,
          body || null,
          startsAt,
          visibilityScope,
          visibilityScope === 'nomads' ? 'nomads' : 'default',
          params.id
        )
        .run();
    }
  }

  if (isAdminUser(user)) {
    await logAdminAction({
      adminUserId: user.id,
      actionType: 'edit_post',
      targetType: 'event',
      targetId: params.id
    });
  }

  return NextResponse.redirect(redirectUrl, 303);
}
