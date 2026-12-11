import { NextResponse } from 'next/server';
import { getDb } from '../../../../lib/db';
import { getSessionUser } from '../../../../lib/auth';
import { corsPreflight, getCorsHeaders, rejectDisallowedOrigin } from '../../../../lib/cors';

export const dynamic = 'force-dynamic';

const CORS_OPTS = { methods: 'POST, OPTIONS', credentials: true };
const MAX_EVENTS_PER_BATCH = 50;
const NEW_VISITOR_NOTIFY_THRESHOLD = 2;

function cleanText(value, max = 240) {
  const v = String(value || '').replace(/\s+/g, ' ').trim();
  return v ? v.slice(0, max) : null;
}

function cleanSource(value, request) {
  const raw = String(value || '').trim().toLowerCase();
  if (raw === 'portal' || raw === 'forum') return raw;
  const origin = String(request?.headers?.get?.('origin') || '').toLowerCase();
  if (origin.includes('errl.wtf') && !origin.includes('forum.errl.wtf')) {
    return 'portal';
  }
  return 'forum';
}

function cleanEventType(value) {
  const raw = String(value || '').trim().toLowerCase();
  if (raw === 'pageview' || raw === 'click' || raw === 'interaction') return raw;
  return 'click';
}

export async function OPTIONS(request) {
  return corsPreflight(request, CORS_OPTS);
}

export async function POST(request) {
  const blocked = rejectDisallowedOrigin(request, CORS_OPTS);
  if (blocked) return blocked;

  const headers = getCorsHeaders(request, CORS_OPTS);

  let payload = null;
  try {
    payload = await request.json();
  } catch (e) {
    return NextResponse.json({ ok: true }, { headers });
  }

  const rawEvents = Array.isArray(payload?.events)
    ? payload.events.slice(0, MAX_EVENTS_PER_BATCH)
    : payload?.path
      ? [payload]
      : [];

  const events = rawEvents
    .map((item) => ({
      path: cleanText(item?.path, 300),
      href: cleanText(item?.href, 500),
      tagName: cleanText(item?.tagName, 40),
      label: cleanText(item?.label, 240),
      eventType: cleanEventType(item?.eventType),
      source: cleanSource(item?.source || payload?.source, request),
      createdAt: Number(item?.createdAt) || Date.now()
    }))
    .filter((item) => Boolean(item.path));

  if (!events.length) {
    return NextResponse.json({ ok: true }, { headers });
  }

  const user = await getSessionUser();
  const db = await getDb();
  const userAgent = cleanText(request.headers.get('user-agent'), 500);
  const visitorId = cleanText(payload?.visitorId || payload?.visitor_id, 120)
    || (user?.id ? `user:${user.id}` : null);
  const now = Date.now();
  const firstEvent = events[0];
  const lastEvent = events[events.length - 1];

  try {
    const statements = events.map((ev) =>
      db
        .prepare(
          `INSERT INTO click_events
           (id, user_id, username, visitor_id, source, event_type, path, href, tag_name, target_label, user_agent, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .bind(
          globalThis.crypto.randomUUID(),
          user?.id ?? null,
          user?.username ?? null,
          visitorId,
          ev.source,
          ev.eventType,
          ev.path,
          ev.href,
          ev.tagName,
          ev.label,
          userAgent,
          ev.createdAt
        )
    );

    if (visitorId) {
      statements.push(
        db
          .prepare(
            `INSERT INTO visitor_sessions
             (visitor_id, first_seen_at, last_seen_at, first_source, last_source, first_path, last_path, event_count, user_id, username, user_agent)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
             ON CONFLICT(visitor_id) DO UPDATE SET
               last_seen_at = MAX(visitor_sessions.last_seen_at, excluded.last_seen_at),
               last_source = excluded.last_source,
               last_path = excluded.last_path,
               event_count = visitor_sessions.event_count + excluded.event_count,
               user_id = COALESCE(excluded.user_id, visitor_sessions.user_id),
               username = COALESCE(excluded.username, visitor_sessions.username),
               user_agent = COALESCE(excluded.user_agent, visitor_sessions.user_agent)`
          )
          .bind(
            visitorId,
            firstEvent.createdAt,
            lastEvent.createdAt,
            firstEvent.source,
            lastEvent.source,
            firstEvent.path,
            lastEvent.path,
            events.length,
            user?.id ?? null,
            user?.username ?? null,
            userAgent
          )
      );
    }

    await db.batch(statements);

    // Notify admins once per new non-admin visitor once they've interacted >= 2 times
    if (visitorId && user?.role !== 'admin') {
      try {
        const sessionRow = await db
          .prepare('SELECT event_count, notified_at, first_source, first_path FROM visitor_sessions WHERE visitor_id = ?')
          .bind(visitorId)
          .first();

        if (
          sessionRow &&
          !sessionRow.notified_at &&
          Number(sessionRow.event_count || 0) >= NEW_VISITOR_NOTIFY_THRESHOLD
        ) {
          const claim = await db
            .prepare('UPDATE visitor_sessions SET notified_at = ? WHERE visitor_id = ? AND notified_at IS NULL')
            .bind(now, visitorId)
            .run();

          if (claim?.meta?.changes > 0) {
            const { results: admins } = await db
              .prepare("SELECT id FROM users WHERE role = 'admin' AND (is_deleted = 0 OR is_deleted IS NULL)")
              .all();

            if (admins?.length) {
              const targetSummary = `${sessionRow.first_source || lastEvent.source}:${sessionRow.first_path || lastEvent.path}`.slice(0, 180);
              await db.batch(
                admins.map((admin) =>
                  db
                    .prepare(
                      `INSERT INTO notifications (id, user_id, actor_user_id, type, target_type, target_id, created_at)
                       VALUES (?, ?, ?, ?, ?, ?, ?)`
                    )
                    .bind(
                      globalThis.crypto.randomUUID(),
                      admin.id,
                      user?.id ?? null,
                      'new_visitor',
                      'visitor',
                      targetSummary,
                      now
                    )
                )
              );
            }
          }
        }
      } catch {
        // Never block telemetry on notification failures
      }
    }
  } catch (e) {
    // Fallback for databases before migration 0081 (without visitor_id/source/event_type columns)
    try {
      await db.batch(
        events.map((ev) =>
          db
            .prepare(
              `INSERT INTO click_events
               (id, user_id, username, path, href, tag_name, target_label, user_agent, created_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
            )
            .bind(
              globalThis.crypto.randomUUID(),
              user?.id ?? null,
              user?.username ?? null,
              ev.path,
              ev.href,
              ev.tagName,
              ev.label,
              userAgent,
              ev.createdAt
            )
        )
      );
    } catch {
      // Never block user flow due to telemetry failures.
    }
  }

  return NextResponse.json({ ok: true, count: events.length }, { headers });
}
