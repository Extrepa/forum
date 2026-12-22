import { NextResponse } from 'next/server';
import { getCloudflareContext } from '@opennextjs/cloudflare';
import { getSessionUser } from '../../../../lib/auth';
import { getDb } from '../../../../lib/db';
import { isImageUploadsEnabled } from '../../../../lib/settings';
import { buildImageKey, canUploadImages, getUploadsBucket, isAllowedImage } from '../../../../lib/uploads';
import { rejectDisallowedOrigin } from '../../../../lib/cors';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  const rejected = rejectDisallowedOrigin(request);
  if (rejected) return rejected;

  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'Please sign in to upload images.' }, { status: 401 });
    }

    const db = await getDb();
    const imageUploadsEnabled = await isImageUploadsEnabled(db);
    if (!imageUploadsEnabled) {
      return NextResponse.json(
        { error: 'Image uploads are currently disabled by the admin.' },
        { status: 403 }
      );
    }

    const { env } = await getCloudflareContext({ async: true });
    if (!canUploadImages(user, env)) {
      return NextResponse.json(
        { error: 'Image uploads are not enabled for your account.' },
        { status: 403 }
      );
    }

    const formData = await request.formData();
    const rawFile = formData.get('image') || formData.get('file');
    const file = rawFile && typeof rawFile === 'object' && 'arrayBuffer' in rawFile ? rawFile : null;

    if (!file || !file.size) {
      return NextResponse.json({ error: 'No image file provided.' }, { status: 400 });
    }

    const validation = isAllowedImage(file);
    if (!validation.ok) {
      if (validation.reason === 'too_large') {
        return NextResponse.json({ error: 'Image is too large (max 5 MB).' }, { status: 413 });
      }
      return NextResponse.json({ error: 'Only image files can be uploaded.' }, { status: 400 });
    }

    const bucket = await getUploadsBucket();
    const fileName = file.name || `pasted-image.${(file.type.split('/')[1] || 'png').replace(/[^a-z0-9]/gi, '')}`;
    const key = buildImageKey('inline', fileName);

    await bucket.put(key, await file.arrayBuffer(), {
      httpMetadata: { contentType: file.type }
    });

    return NextResponse.json({
      ok: true,
      key,
      url: `/api/media/${key}`
    });
  } catch (error) {
    console.error('[api/media/upload] Failed to upload inline image:', error?.message || error);
    return NextResponse.json(
      { error: 'Failed to upload image. Please try again.' },
      { status: 500 }
    );
  }
}
