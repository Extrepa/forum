-- Cloud-synced Errl Designer creations per user
CREATE TABLE IF NOT EXISTS user_errl_designs (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  name TEXT NOT NULL,
  svg_key TEXT NOT NULL,
  state_json TEXT,
  piece_count INTEGER NOT NULL DEFAULT 5,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE INDEX IF NOT EXISTS idx_user_errl_designs_user_updated
  ON user_errl_designs(user_id, updated_at DESC);
