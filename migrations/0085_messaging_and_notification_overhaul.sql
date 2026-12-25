-- 0085_messaging_and_notification_overhaul.sql
-- Add DM read tracking, DM message edit timestamp, event invite pref, and normalize notification defaults.

ALTER TABLE dm_participants ADD COLUMN last_read_at INTEGER;
ALTER TABLE dm_messages ADD COLUMN edited_at INTEGER;
ALTER TABLE users ADD COLUMN notify_event_invite_enabled INTEGER NOT NULL DEFAULT 1;

-- Normalize existing users to the updated default profile:
-- Important ON: DMs, Replies, Comments, Mentions, Event invites
-- Noisy OFF: Likes, RSVPs, Project updates, Conversation left/deleted
-- Preserve existing email/SMS, section subscriptions, and admin preferences.
UPDATE users
SET notify_private_message_enabled = 1,
    notify_like_enabled = 0,
    notify_rsvp_enabled = 0,
    notify_update_enabled = 0,
    notify_conversation_updates_enabled = 0;

CREATE INDEX IF NOT EXISTS idx_dm_participants_user_read
  ON dm_participants(user_id, left_at, last_read_at);

CREATE INDEX IF NOT EXISTS idx_notifications_user_unread_type
  ON notifications(user_id, read_at, type);
