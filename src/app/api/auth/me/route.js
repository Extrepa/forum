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
  try {
    const db = await getDb();
    const row = await db
      .prepare('SELECT COUNT(*) AS count FROM notifications WHERE user_id = ? AND read_at IS NULL')
      .bind(user.id)
      .first();
    unreadNotifications = Number(row?.count || 0);
  } catch {
    unreadNotifications = 0;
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
        notifyEmailEnabled: !!user.notify_email_enabled,
        notifySmsEnabled: !!user.notify_sms_enabled,
        notifyRsvpEnabled: user.notify_rsvp_enabled !== 0,
        notifyLikeEnabled: user.notify_like_enabled !== 0,
        notifyUpdateEnabled: user.notify_update_enabled !== 0,
        notifyMentionEnabled: user.notify_mention_enabled !== 0,
        notifyReplyEnabled: user.notify_reply_enabled !== 0,
        notifyCommentEnabled: user.notify_comment_enabled !== 0,
        notifyPrivateMessageEnabled: user.notify_private_message_enabled !== 0,
        notifyConversationUpdatesEnabled: (user.notify_conversation_updates_enabled ?? 1) !== 0,
        notifyNewForumThreadsEnabled: user.notify_new_forum_threads_enabled !== 0,
        notifyNomadActivityEnabled: user.notify_nomad_activity_enabled !== 0,
        notifyNewContentSections: parseNewContentSectionsJson(user.notify_new_content_sections),
        notifyAdminNewUserEnabled: user.notify_admin_new_user_enabled !== 0,
        notifyAdminNewPostEnabled: user.notify_admin_new_post_enabled !== 0,
        notifyAdminNewReplyEnabled: user.notify_admin_new_reply_enabled !== 0,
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
      },
      ...(debug ? { requestId } : {}),
    },
    { headers }
  );
}
