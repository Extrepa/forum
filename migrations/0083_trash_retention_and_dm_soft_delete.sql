-- 0083_trash_retention_and_dm_soft_delete.sql
-- Soft-delete support and 30-day trash retention metadata for DM conversations and messages.

ALTER TABLE dm_conversations ADD COLUMN is_deleted INTEGER NOT NULL DEFAULT 0;
ALTER TABLE dm_conversations ADD COLUMN deleted_at INTEGER;
ALTER TABLE dm_messages ADD COLUMN deleted_at INTEGER;

CREATE INDEX IF NOT EXISTS idx_dm_conversations_deleted
  ON dm_conversations(is_deleted, deleted_at);
