import { NextResponse } from 'next/server';
import { getDb } from '../../../../lib/db';
import { getSessionUser } from '../../../../lib/auth';
import { ALL_NEW_CONTENT_KEYS, parseNewContentSectionsJson } from '../../../../lib/notificationSections';
import { isDripNomadUser } from '../../../../lib/roles';

export const dynamic = 'force-dynamic';

/** GET /api/notifications/section-subscribe - Fetch current user's section alert subscriptions */
export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ signedIn: false, sections: {} });
  }

  const canUseNomads = isDripNomadUser(user);
  const parsed = parseNewContentSectionsJson(user.notify_new_content_sections);
  const sections = Object.fromEntries(
    ALL_NEW_CONTENT_KEYS.map((k) => {
      if (k === 'nomads' && !canUseNomads) return [k, false];
      const hasExplicit = Object.prototype.hasOwnProperty.call(parsed, k);
      if (hasExplicit) return [k, Boolean(parsed[k])];
      if (k === 'nomads' && canUseNomads && user.notify_nomad_activity_enabled) return [k, true];
      return [k, false];
    })
  );

  return NextResponse.json({ signedIn: true, canUseNomads, sections });
}

/** POST /api/notifications/section-subscribe - Toggle one or more section alert subscriptions */
export async function POST(request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await request.json().catch(() => ({}));
  const rawKeys = Array.isArray(body.sectionKeys)
    ? body.sectionKeys
    : body.sectionKey
      ? [body.sectionKey]
      : [];

  const keys = [...new Set(rawKeys.map((k) => String(k || '').trim()).filter(Boolean))];
  if (!keys.length) {
    return NextResponse.json({ error: 'Missing section key(s).' }, { status: 400 });
  }

  const validSet = new Set(ALL_NEW_CONTENT_KEYS);
  const canUseNomads = isDripNomadUser(user);
  for (const key of keys) {
    if (!validSet.has(key)) {
      return NextResponse.json({ error: `Invalid section key: ${key}` }, { status: 400 });
    }
    if (key === 'nomads' && !canUseNomads) {
      return NextResponse.json({ error: 'Nomads section notifications are restricted.' }, { status: 403 });
    }
  }

  const current = parseNewContentSectionsJson(user.notify_new_content_sections);
  const nextSections = { ...current };

  const shouldEnable = body.enabled !== undefined
    ? Boolean(body.enabled)
    : !keys.every((k) => Boolean(current[k]));

  for (const key of keys) {
    nextSections[key] = shouldEnable;
  }

  if (!canUseNomads) {
    nextSections.nomads = false;
  }

  const lobbyOn = Boolean(nextSections.lobby_general || nextSections.lobby_shitposts) ? 1 : 0;
  const nomadsOn = canUseNomads && Boolean(nextSections.nomads) ? 1 : 0;

  const db = await getDb();
  await db
    .prepare(
      `UPDATE users
       SET notify_new_content_sections = ?,
           notify_new_forum_threads_enabled = ?,
           notify_nomad_activity_enabled = ?
       WHERE id = ?`
    )
    .bind(JSON.stringify(nextSections), lobbyOn, nomadsOn, user.id)
    .run();

  return NextResponse.json({
    ok: true,
    enabled: shouldEnable,
    sections: nextSections
  });
}
