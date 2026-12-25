/**
 * Site-level notification helpers: new posts, threads, announcements, events, music, projects, devlogs.
 * Recipients are determined by user prefs (notify_new_content_sections,
 * notify_new_forum_threads_enabled, notify_nomad_activity_enabled).
 */

import { parseNewContentSectionsJson, ALL_NEW_CONTENT_KEYS, SECTION_LABEL_BY_KEY } from './notificationSections';
import { sendOutboundNotification } from './outboundNotifications';

/**
 * Notify users who subscribed to new content for this section.
 * sectionKey: announcements, lobby_general, lobby_shitposts, events, music, projects, devlog,
 *             art, nostalgia, bugs, rant, lore, memories, about, nomads.
 * targetType: timeline_update, forum_thread, event, music_post, project, dev_log, post.
 */
export async function notifyUsersOfNewContent({
  db,
  actorUser,
  targetType,
  targetId,
  sectionKey,
  title = null,
  requestUrl = null,
  createdAt = Date.now()
}) {
  if (!db || !actorUser?.id || !targetType || !targetId || !sectionKey) return;

  try {
    let users = [];
    try {
      const res = await db
        .prepare(
          `SELECT id, role, email, phone,
                  notify_email_enabled, notify_sms_enabled,
                  notify_new_content_sections,
                  notify_new_forum_threads_enabled,
                  notify_nomad_activity_enabled
           FROM users
           WHERE id != ? AND (is_deleted = 0 OR is_deleted IS NULL)`
        )
        .bind(actorUser.id)
        .all();
      users = res?.results || [];
    } catch {
      const res = await db
        .prepare(
          `SELECT id, role, notify_new_content_sections, notify_nomad_activity_enabled
           FROM users
           WHERE id != ? AND (is_deleted = 0 OR is_deleted IS NULL)`
        )
        .bind(actorUser.id)
        .all();
      users = res?.results || [];
    }

    if (!users.length) return;

    const isLobbyKey = sectionKey === 'lobby_general' || sectionKey === 'lobby_shitposts';
    const isNomadsKey = sectionKey === 'nomads';
    const recipients = [];

    for (const u of users) {
      // Strictly gate Nomad section notifications to Drip Nomads and Admins.
      if (isNomadsKey && u.role !== 'drip_nomad' && u.role !== 'admin') {
        continue;
      }

      const sections = parseNewContentSectionsJson(u.notify_new_content_sections);
      const hasExplicitKey = Object.prototype.hasOwnProperty.call(sections, sectionKey);
      const wantThisSection = Boolean(sections[sectionKey]);

      let shouldNotify = wantThisSection;

      // Backwards compatibility for legacy nomad toggle
      if (!shouldNotify && isNomadsKey && !hasExplicitKey && (u.notify_nomad_activity_enabled === 1 || u.notify_nomad_activity_enabled === true)) {
        shouldNotify = true;
      }

      // Backwards compatibility for legacy "new forum threads" master toggle (only if no explicit false for this key)
      if (!shouldNotify && isLobbyKey && !hasExplicitKey && (u.notify_new_forum_threads_enabled === 1 || u.notify_new_forum_threads_enabled === true)) {
        const anySectionExplicitlyOn = ALL_NEW_CONTENT_KEYS.some((k) => Boolean(sections[k]));
        if (!anySectionExplicitlyOn) {
          shouldNotify = true;
        }
      }

      if (shouldNotify) {
        recipients.push(u);
      }
    }

    if (!recipients.length) return;

    const notifType = targetType === 'forum_thread' ? 'new_forum_thread' : 'new_content';
    const actorUsername = actorUser.username || 'Someone';
    const sectionLabel = SECTION_LABEL_BY_KEY[sectionKey] || sectionKey;

    await Promise.all(
      recipients.map(async (recipient) => {
        try {
          await db
            .prepare(
              `INSERT INTO notifications (id, user_id, actor_user_id, type, target_type, target_id, created_at)
               VALUES (?, ?, ?, ?, ?, ?, ?)`
            )
            .bind(
              crypto.randomUUID(),
              recipient.id,
              actorUser.id,
              notifType,
              targetType,
              targetId,
              createdAt
            )
            .run();
        } catch {
          // ignore per-recipient insert failure
        }

        if (requestUrl && (recipient.notify_email_enabled || recipient.notify_sms_enabled)) {
          try {
            await sendOutboundNotification({
              requestUrl,
              recipient,
              actorUsername,
              type: notifType,
              targetType,
              targetId,
              targetTitle: title || sectionLabel,
              bodySnippet: null,
              typeEnabled: true
            });
          } catch {
            // ignore outbound failure
          }
        }
      })
    );
  } catch (e) {
    // Ignore site notification failures
  }
}

/**
 * Wrapper for new forum threads (lobby_general | lobby_shitposts).
 */
export async function notifyUsersOfNewForumThread({
  db,
  actorUser,
  threadId,
  sectionKey,
  title = null,
  requestUrl = null,
  createdAt = Date.now()
}) {
  return notifyUsersOfNewContent({
    db,
    actorUser,
    targetType: 'forum_thread',
    targetId: threadId,
    sectionKey,
    title,
    requestUrl,
    createdAt
  });
}
