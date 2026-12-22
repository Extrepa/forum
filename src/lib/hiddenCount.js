const SECTION_HIDDEN_QUERIES = {
  announcements: [
    'SELECT COUNT(*) AS count FROM timeline_updates WHERE moved_to_id IS NULL AND is_hidden = 1 AND (is_deleted = 0 OR is_deleted IS NULL)',
    'SELECT COUNT(*) AS count FROM timeline_updates WHERE is_hidden = 1 AND (is_deleted = 0 OR is_deleted IS NULL)',
  ],
  'art-nostalgia': [
    "SELECT COUNT(*) AS count FROM posts WHERE type IN ('art', 'nostalgia') AND is_hidden = 1 AND (is_deleted = 0 OR is_deleted IS NULL)",
  ],
  'bugs-rant': [
    "SELECT COUNT(*) AS count FROM posts WHERE type IN ('bugs', 'rant') AND is_hidden = 1 AND (is_deleted = 0 OR is_deleted IS NULL)",
  ],
  devlog: [
    'SELECT COUNT(*) AS count FROM dev_logs WHERE is_hidden = 1 AND (is_deleted = 0 OR is_deleted IS NULL)',
  ],
  events: [
    'SELECT COUNT(*) AS count FROM events WHERE moved_to_id IS NULL AND is_hidden = 1 AND (is_deleted = 0 OR is_deleted IS NULL)',
    'SELECT COUNT(*) AS count FROM events WHERE is_hidden = 1 AND (is_deleted = 0 OR is_deleted IS NULL)',
  ],
  lobby: [
    "SELECT COUNT(*) AS count FROM forum_threads WHERE (moved_to_id IS NULL OR moved_to_id = '') AND is_hidden = 1 AND (is_deleted = 0 OR is_deleted IS NULL)",
    'SELECT COUNT(*) AS count FROM forum_threads WHERE is_hidden = 1 AND (is_deleted = 0 OR is_deleted IS NULL)',
  ],
  'lore-memories': [
    "SELECT COUNT(*) AS count FROM posts WHERE type IN ('lore', 'memories') AND is_hidden = 1 AND (is_deleted = 0 OR is_deleted IS NULL)",
  ],
  music: [
    'SELECT COUNT(*) AS count FROM music_posts WHERE moved_to_id IS NULL AND is_hidden = 1 AND (is_deleted = 0 OR is_deleted IS NULL)',
    'SELECT COUNT(*) AS count FROM music_posts WHERE is_hidden = 1 AND (is_deleted = 0 OR is_deleted IS NULL)',
  ],
  nomads: [
    "SELECT COUNT(*) AS count FROM posts WHERE (section_scope = 'nomads' OR (type = 'nomads' AND (section_scope = 'default' OR section_scope IS NULL))) AND (visibility_scope = 'nomads' OR visibility_scope IS NULL) AND is_hidden = 1 AND (is_deleted = 0 OR is_deleted IS NULL)",
    "SELECT COUNT(*) AS count FROM posts WHERE type = 'nomads' AND is_hidden = 1 AND (is_deleted = 0 OR is_deleted IS NULL)",
  ],
  projects: [
    'SELECT COUNT(*) AS count FROM projects WHERE moved_to_id IS NULL AND is_hidden = 1 AND (is_deleted = 0 OR is_deleted IS NULL)',
    'SELECT COUNT(*) AS count FROM projects WHERE is_hidden = 1 AND (is_deleted = 0 OR is_deleted IS NULL)',
  ],
  shitposts: [
    'SELECT COUNT(*) AS count FROM forum_threads WHERE is_shitpost = 1 AND is_hidden = 1 AND (is_deleted = 0 OR is_deleted IS NULL)',
    'SELECT COUNT(*) AS count FROM forum_threads WHERE image_key IS NOT NULL AND is_hidden = 1 AND (is_deleted = 0 OR is_deleted IS NULL)',
  ],
};

/**
 * Returns the number of hidden (non-deleted) posts in a given forum section.
 * Intended to be called only when `isAdmin` is true.
 */
export async function getSectionHiddenCount(db, sectionKey) {
  const queries = SECTION_HIDDEN_QUERIES[sectionKey];
  if (!db || !queries) return 0;

  for (const sql of queries) {
    try {
      const row = await db.prepare(sql).first();
      return Number(row?.count || 0);
    } catch {
      // Fall back to older schema query if a column doesn't exist
    }
  }
  return 0;
}
