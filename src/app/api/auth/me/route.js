import { NextResponse } from 'next/server';
import { getSessionUser } from '../../../../lib/auth';
import { getDb } from '../../../../lib/db';
import { getEdgeContext } from '../../../../lib/edgeContext';
import { parseNewContentSectionsJson } from '../../../../lib/notificationSections';
import { parseAdminEventsJson } from '../../../../lib/adminNotificationEvents';
import { getAvatarUrl } from '../../../../lib/media';
import { getStableUsernameColorIndex } from '../../../../lib/usernameColor';
import { corsPreflight, getCorsHeaders } from '../../../../lib/cors';

export const dynamic = 'force-dynamic';

const CORS_OPTS = {
  methods: 'GET, OPTIONS',
  credentials: true,
  extraHeaders: { 'Cache-Control': 'no-store' },
};

export async function OPTIONS(request) {
  return corsPreflight(request, CORS_OPTS);
}

export async function GET(request) {
  const headers = getCorsHeaders(request, CORS_OPTS);
  const url = new URL(request.url);
  const debug = url.searchParams.get('debug') === '1';
  const { requestId } = await getEdgeContext();
  if (requestId) {
    console.info('edge-request', { route: '/api/auth/me', requestId });
  }

  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json(
      {
        user: null,
        ...(debug ? { requestId } : {}),
      },
      { headers }
    );
  }

  let unreadNotifications = 0;
  let unreadMessages = 0;
  try {
    const db = await getDb();
    const row = await db
      .prepare('SELECT COUNT(*) AS count FROM notifications WHERE user_id = ? AND read_at IS NULL')
      .bind(user.id)
      .first();
    unreadNotifications = Number(row?.count || 0);
    try {
      const dmRow = await db
        .prepare(
          `SELECT COUNT(*) AS count
           FROM dm_messages m
           JOIN dm_participants p ON p.conversation_id = m.conversation_id
           JOIN dm_conversations c ON c.id = m.conversation_id
           WHERE p.user_id = ? AND p.left_at IS NULL
             AND (c.is_deleted = 0 OR c.is_deleted IS NULL)
             AND m.is_deleted = 0
             AND m.author_user_id != ?
             AND (p.last_read_at IS NULL OR m.created_at > p.last_read_at)`
        )
        .bind(user.id, user.id)
        .first();
      unreadMessages = Number(dmRow?.count || 0);
    } catch {
      const dmFallback = await db
        .prepare("SELECT COUNT(*) AS count FROM notifications WHERE user_id = ? AND read_at IS NULL AND type = 'private_message'")
        .bind(user.id)
        .first()
        .catch(() => null);
      unreadMessages = Number(dmFallback?.count || 0);
    }
  } catch {
    unreadNotifications = 0;
    unreadMessages = 0;
  }

  const preferredIdx =
    typeof user.preferred_username_color_index === 'number'
      ? user.preferred_username_color_index
      : null;

  let parsedAvatarState = null;
  if (typeof user.avatar_state === 'string' && user.avatar_state.trim()) {
    try {
      parsedAvatarState = JSON.parse(user.avatar_state);
    } catch {
      parsedAvatarState = null;
    }
  }

  return NextResponse.json(
    {
      user: {
        id: user.id,
        username: user.username,
        role: user.role,
        avatarUrl: getAvatarUrl(user.avatar_key ?? null),
        avatarState: parsedAvatarState,
        email: user.email ?? null,
        phone: user.phone ?? null,
        hasPassword: Boolean(user.password_hash && user.password_hash !== 'oauth_google_only'),
        hasGoogleLinked: !!user.google_sub,
        notifyEmailEnabled: Boolean(user.notify_email_enabled),
        notifySmsEnabled: Boolean(user.notify_sms_enabled),
        // ON by default (v2)
        notifyPrivateMessageEnabled: (user.notify_private_message_enabled ?? 1) !== 0,
        notifyReplyEnabled: (user.notify_reply_enabled ?? 1) !== 0,
        notifyCommentEnabled: (user.notify_comment_enabled ?? 1) !== 0,
        notifyMentionEnabled: (user.notify_mention_enabled ?? 1) !== 0,
        notifyEventInviteEnabled: (user.notify_event_invite_enabled ?? 1) !== 0,
        // OFF by default (v2)
        notifyLikeEnabled: Boolean(user.notify_like_enabled),
        notifyRsvpEnabled: Boolean(user.notify_rsvp_enabled),
        notifyUpdateEnabled: Boolean(user.notify_update_enabled),
        notifyConversationUpdatesEnabled: Boolean(user.notify_conversation_updates_enabled),
        notifyNewForumThreadsEnabled: Boolean(user.notify_new_forum_threads_enabled),
        notifyNomadActivityEnabled: Boolean(user.notify_nomad_activity_enabled),
        notifyNewContentSections: parseNewContentSectionsJson(user.notify_new_content_sections),
        notifyAdminNewUserEnabled: Boolean(user.notify_admin_new_user_enabled),
        notifyAdminNewPostEnabled: Boolean(user.notify_admin_new_post_enabled),
        notifyAdminNewReplyEnabled: Boolean(user.notify_admin_new_reply_enabled),
        notifyAdminEvents: parseAdminEventsJson(user.notify_admin_events),
        uiLoreEnabled: !!user.ui_lore_enabled,
        uiColorMode: user.ui_color_mode ?? 0,
        uiBorderColor: user.ui_border_color ?? null,
        uiInvertColors: !!user.ui_invert_colors,
        defaultLandingPage: user.default_landing_page ?? 'home',
        preferredUsernameColorIndex: preferredIdx,
        usernameColorIndex: getStableUsernameColorIndex(user.username, preferredIdx),
        profileMoodText: user.profile_mood_text ?? '',
        profileMoodEmoji: user.profile_mood_emoji ?? '',
        profileHeadline: user.profile_headline ?? '',
        unreadNotifications,
        unreadMessages,
      },
      ...(debug ? { requestId } : {}),
    },
    { headers }
  );
}
