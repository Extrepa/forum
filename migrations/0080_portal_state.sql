-- 0080_portal_state.sql
-- Synced Errl Portal state per user (Errl Phone presets/settings, Rising Bubbles scores, active SVG source).

CREATE TABLE IF NOT EXISTS user_portal_state (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  settings_json TEXT,
  rb_scores_json TEXT,
  active_svg_source TEXT,
  updated_at INTEGER NOT NULL
);
