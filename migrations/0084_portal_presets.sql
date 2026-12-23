-- Global (admin) and user-scoped Portal scene presets synced with Errl Phone & HUD.
CREATE TABLE IF NOT EXISTS portal_presets (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL,
  name TEXT NOT NULL,
  blurb TEXT DEFAULT '',
  scope TEXT NOT NULL CHECK (scope IN ('global', 'user')),
  owner_user_id TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_portal_presets_scope ON portal_presets (scope, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_portal_presets_owner ON portal_presets (owner_user_id, updated_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS idx_portal_presets_owner_slug ON portal_presets (scope, owner_user_id, slug);
