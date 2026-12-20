import { NextResponse } from 'next/server';
import { getDb } from '../../../../lib/db';
import { getSessionUser } from '../../../../lib/auth';

export const dynamic = 'force-dynamic';

const MINUTE_MS = 60 * 1000;
// ActiveTimeTracker pings every 3 minutes while the tab is visible and active.
// Cap per-ping credit and reject stale gaps (offline/sleeping/backgrounded tabs)
// so returning after hours or days never inflates time_spent_minutes.
const MAX_MINUTES_PER_PING = 3;
const STALE_GAP_MS = 6 * MINUTE_MS;

export async function POST(request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }

  let isInitial = false;
  try {
    const contentType = request?.headers?.get('content-type') || '';
    if (contentType.includes('application/json')) {
      const body = await request.json();
      isInitial = Boolean(body?.initial);
    }
  } catch {
    isInitial = false;
  }

  try {
    const db = await getDb();
    const now = Date.now();

    try {
      const row = await db
        .prepare('SELECT time_tracking_last_seen FROM users WHERE id = ?')
        .bind(user.id)
        .first();

      const lastSeen = Number(row?.time_tracking_last_seen || 0);
      const elapsedMs = lastSeen > 0 ? Math.max(0, now - lastSeen) : 0;

      // Session start, tab wake-up, or stale gap (>6m): reset anchor without adding offline time
      if (isInitial || lastSeen <= 0 || elapsedMs > STALE_GAP_MS) {
        await db
          .prepare('UPDATE users SET time_tracking_last_seen = ? WHERE id = ?')
          .bind(now, user.id)
          .run();
        return NextResponse.json({ ok: true, minutesAdded: 0 });
      }

      const rawMinutes = Math.floor(elapsedMs / MINUTE_MS);
      const minutesToAdd = Math.min(MAX_MINUTES_PER_PING, rawMinutes);

      if (minutesToAdd > 0) {
        const threshold = now - MINUTE_MS;
        await db
          .prepare(
            'UPDATE users SET time_spent_minutes = COALESCE(time_spent_minutes, 0) + ?, time_tracking_last_seen = ? WHERE id = ? AND (time_tracking_last_seen IS NULL OR time_tracking_last_seen <= ?)'
          )
          .bind(minutesToAdd, now, user.id, threshold)
          .run();
      } else {
        await db
          .prepare('UPDATE users SET time_tracking_last_seen = ? WHERE id = ?')
          .bind(now, user.id)
          .run();
      }

      return NextResponse.json({ ok: true, minutesAdded: minutesToAdd });
    } catch (e) {
      // Columns might not exist yet if migration hasn't run.
      return NextResponse.json({ ok: true });
    }
  } catch (e) {
    return NextResponse.json({ ok: true });
  }
}
