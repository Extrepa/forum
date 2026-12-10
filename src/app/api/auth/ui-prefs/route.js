import { NextResponse } from 'next/server';
import { getDb } from '../../../../lib/db';
import { getSessionUser } from '../../../../lib/auth';
import { corsPreflight, getCorsHeaders, rejectDisallowedOrigin } from '../../../../lib/cors';

const CORS_OPTS = { methods: 'POST, OPTIONS', credentials: true };

export async function OPTIONS(request) {
  return corsPreflight(request, CORS_OPTS);
}

export async function POST(request) {
  const rejected = rejectDisallowedOrigin(request, CORS_OPTS);
  if (rejected) return rejected;
  const headers = getCorsHeaders(request, CORS_OPTS);

  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers });
  }

  let payload = {};
  try {
    payload = await request.json();
  } catch (error) {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400, headers });
  }

  const loreEnabled =
    payload.loreEnabled !== undefined
      ? (payload.loreEnabled ? 1 : 0)
      : (user.ui_lore_enabled ? 1 : 0);
  const colorMode =
    payload.colorMode !== undefined
      ? parseInt(payload.colorMode, 10)
      : (user.ui_color_mode ?? 0);
  const borderColor =
    payload.borderColor !== undefined
      ? (payload.borderColor || null)
      : (user.ui_border_color ?? null);
  const invertColors =
    payload.invertColors !== undefined
      ? (payload.invertColors ? 1 : 0)
      : (user.ui_invert_colors ? 1 : 0);

  const db = await getDb();
  try {
    await db
      .prepare(
        'UPDATE users SET ui_lore_enabled = ?, ui_color_mode = ?, ui_border_color = ?, ui_invert_colors = ? WHERE id = ?'
      )
      .bind(loreEnabled, colorMode, borderColor, invertColors, user.id)
      .run();
  } catch (error) {
    return NextResponse.json(
      { error: 'UI preferences are not available yet (missing migration).' },
      { status: 409, headers }
    );
  }

  return NextResponse.json(
    {
      ok: true,
      uiLoreEnabled: !!loreEnabled,
      uiColorMode: colorMode,
      uiBorderColor: borderColor,
      uiInvertColors: !!invertColors,
    },
    { headers }
  );
}
