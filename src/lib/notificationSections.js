/**
 * Section/thread-type keys for "new content" notification preferences.
 * Used by SectionNotifyBell, Home cards, Account settings UI, and notification sending.
 * Keys match: lobby thread types (is_shitpost), core content sections, and post types (posts.type).
 */
export const NEW_CONTENT_SECTION_KEYS = {
  community: [
    { key: 'announcements', label: 'Announcements' },
    { key: 'lobby_general', label: 'General' },
    { key: 'events', label: 'Events' },
    { key: 'music', label: 'Music' },
    { key: 'projects', label: 'Projects' },
    { key: 'devlog', label: 'Development' },
    { key: 'lobby_shitposts', label: 'Shitposts' }
  ],
  sections: [
    { key: 'art', label: 'Art' },
    { key: 'nostalgia', label: 'Nostalgia' },
    { key: 'bugs', label: 'Bugs' },
    { key: 'rant', label: 'Rant' },
    { key: 'lore', label: 'Lore' },
    { key: 'memories', label: 'Memories' },
    { key: 'nomads', label: 'Nomads' }
  ]
};

export const ALL_NEW_CONTENT_KEYS = [
  ...NEW_CONTENT_SECTION_KEYS.community.map((o) => o.key),
  ...NEW_CONTENT_SECTION_KEYS.sections.map((o) => o.key),
  'about'
];

export const SECTION_LABEL_BY_KEY = Object.fromEntries([
  ...NEW_CONTENT_SECTION_KEYS.community.map((o) => [o.key, o.label]),
  ...NEW_CONTENT_SECTION_KEYS.sections.map((o) => [o.key, o.label]),
  ['about', 'About']
]);

const SECTION_KEYS_BY_HREF = {
  '/announcements': ['announcements'],
  '/lobby': ['lobby_general'],
  '/forum': ['lobby_general'],
  '/shitposts': ['lobby_shitposts'],
  '/events': ['events'],
  '/music': ['music'],
  '/projects': ['projects'],
  '/devlog': ['devlog'],
  '/art': ['art'],
  '/nostalgia': ['nostalgia'],
  '/art-nostalgia': ['art', 'nostalgia'],
  '/bugs': ['bugs'],
  '/rant': ['rant'],
  '/bugs-rant': ['bugs', 'rant'],
  '/lore': ['lore'],
  '/memories': ['memories'],
  '/lore-memories': ['lore', 'memories'],
  '/nomads': ['nomads']
};

export function getSectionKeysForHref(href) {
  if (!href) return [];
  const clean = String(href).split('?')[0].split('#')[0].replace(/\/+$/, '') || '/';
  return SECTION_KEYS_BY_HREF[clean] || [];
}

export function parseNewContentSectionsJson(value) {
  if (value == null || value === '') {
    return {};
  }
  if (typeof value === 'object' && !Array.isArray(value)) {
    return value;
  }
  try {
    const parsed = JSON.parse(value);
    return typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

export function defaultNewContentSections() {
  return Object.fromEntries(ALL_NEW_CONTENT_KEYS.map((k) => [k, false]));
}

/** All sections enabled helper. */
export function defaultNewContentSectionsAllTrue() {
  return Object.fromEntries(ALL_NEW_CONTENT_KEYS.map((k) => [k, true]));
}

/**
 * Default notification preference flags for new/normalized users (v2).
 * Important ON: DMs, replies, comments, mentions, event invites.
 * Noisy OFF: likes, RSVPs, project updates, conversation left/deleted, section alerts, email/SMS, admin alerts.
 */
export const DEFAULT_NOTIFICATION_PREFS = {
  notify_private_message_enabled: 1,
  notify_reply_enabled: 1,
  notify_comment_enabled: 1,
  notify_mention_enabled: 1,
  notify_event_invite_enabled: 1,
  notify_like_enabled: 0,
  notify_rsvp_enabled: 0,
  notify_update_enabled: 0,
  notify_conversation_updates_enabled: 0,
  notify_new_forum_threads_enabled: 0,
  notify_nomad_activity_enabled: 0,
  notify_email_enabled: 0,
  notify_sms_enabled: 0
};
