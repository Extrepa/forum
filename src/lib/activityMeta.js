/**
 * Adds "Edited" / "Edited by admin" activity context to list rows without touching the
 * main list queries. Runs one small, failure-safe lookup (returns rows unchanged if the
 * audit columns from migration 0052 are unavailable).
 *
 * Mutates and returns `rows`:
 *   last_activity_label, last_activity_by, last_activity_at (if the edit is newer)
 */
const ALLOWED_TABLES = new Set([
  'dev_logs',
  'posts',
  'projects',
  'events',
  'timeline_updates',
  'music_posts',
]);

export async function attachEditActivity(db, table, rows) {
  if (!Array.isArray(rows) || rows.length === 0) return rows;
  if (!ALLOWED_TABLES.has(table)) return rows;
  try {
    const ids = rows.map((r) => r.id).filter(Boolean);
    if (ids.length === 0) return rows;
    const placeholders = ids.map(() => '?').join(',');
    const out = await db
      .prepare(
        `SELECT t.id AS id, t.edited_at AS edited_at,
                editor.username AS editor_name, editor.role AS editor_role
         FROM ${table} t
         LEFT JOIN users editor ON editor.id = t.updated_by_user_id
         WHERE t.id IN (${placeholders}) AND t.edited_at IS NOT NULL`
      )
      .bind(...ids)
      .all();
    const byId = new Map((out?.results || []).map((r) => [r.id, r]));
    rows.forEach((row) => {
      const info = byId.get(row.id);
      if (!info) return;
      const editedAt = Number(info.edited_at || 0);
      const lastAt = Number(row.last_activity_at || row.created_at || 0);
      const createdAt = Number(row.created_at || 0);
      if (editedAt <= createdAt || editedAt < lastAt) return;
      const byAdmin =
        info.editor_role === 'admin' && info.editor_name && info.editor_name !== row.author_name;
      row.last_activity_at = editedAt;
      row.last_activity_label = byAdmin ? 'Edited by admin' : 'Edited';
      row.last_activity_by = info.editor_name || row.author_name || null;
    });
  } catch {
    // audit columns not available yet; leave rows untouched
  }
  return rows;
}
