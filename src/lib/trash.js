export const TRASH_RETENTION_DAYS = 30;
export const TRASH_RETENTION_MS = TRASH_RETENTION_DAYS * 24 * 60 * 60 * 1000;

export const POST_TRASH_TABLES = {
  forum_thread: { table: 'forum_threads', childComments: 'forum_replies', childFk: 'thread_id', likeType: 'forum_thread' },
  timeline_update: { table: 'timeline_updates', childComments: 'timeline_comments', childFk: 'update_id', likeType: 'timeline_update' },
  post: { table: 'posts', childComments: 'post_comments', childFk: 'post_id', likeType: 'post' },
  event: { table: 'events', childComments: 'event_comments', childFk: 'event_id', likeType: 'event' },
  music_post: { table: 'music_posts', childComments: 'music_comments', childFk: 'post_id', likeType: 'music_post' },
  project: { table: 'projects', childComments: 'project_replies', childFk: 'project_id', likeType: 'project' },
  dev_log: { table: 'dev_logs', childComments: 'dev_log_comments', childFk: 'log_id', likeType: 'dev_log' },
};

export const COMMENT_TRASH_TABLES = {
  forum_reply: {
    table: 'forum_replies',
    sectionLabel: 'General',
    parentTable: 'forum_threads',
    parentFk: 'thread_id',
    parentHrefPrefix: '/lobby/',
  },
  post_comment: {
    table: 'post_comments',
    sectionLabel: 'Posts',
    parentTable: 'posts',
    parentFk: 'post_id',
    parentHrefPrefix: null,
  },
  dev_log_comment: {
    table: 'dev_log_comments',
    sectionLabel: 'Development',
    parentTable: 'dev_logs',
    parentFk: 'log_id',
    parentHrefPrefix: '/devlog/',
  },
  event_comment: {
    table: 'event_comments',
    sectionLabel: 'Events',
    parentTable: 'events',
    parentFk: 'event_id',
    parentHrefPrefix: '/events/',
  },
  music_comment: {
    table: 'music_comments',
    sectionLabel: 'Music',
    parentTable: 'music_posts',
    parentFk: 'post_id',
    parentHrefPrefix: '/music/',
  },
  project_reply: {
    table: 'project_replies',
    sectionLabel: 'Projects',
    parentTable: 'projects',
    parentFk: 'project_id',
    parentHrefPrefix: '/projects/',
  },
  timeline_comment: {
    table: 'timeline_comments',
    sectionLabel: 'Announcements',
    parentTable: 'timeline_updates',
    parentFk: 'update_id',
    parentHrefPrefix: '/announcements/',
  },
};

export function computeDaysRemaining(deletedAt, nowMs = Date.now(), retentionMs = TRASH_RETENTION_MS) {
  const ts = Number(deletedAt) || 0;
  if (!ts) return TRASH_RETENTION_DAYS;
  const remainingMs = ts + retentionMs - nowMs;
  return Math.max(0, Math.ceil(remainingMs / (24 * 60 * 60 * 1000)));
}

export async function loadDeletedComments(db, limit = 100) {
  const queries = [
    {
      commentType: 'forum_reply',
      sectionLabel: 'General',
      sql: `SELECT c.id, c.body, c.created_at, COALESCE(c.updated_at, c.created_at) AS deleted_at,
                   p.id AS parent_id, p.title AS parent_title, u.username AS author_name
            FROM forum_replies c
            LEFT JOIN forum_threads p ON p.id = c.thread_id
            LEFT JOIN users u ON u.id = c.author_user_id
            WHERE c.is_deleted = 1
            ORDER BY deleted_at DESC LIMIT ?`,
      fallbackSql: `SELECT c.id, c.body, c.created_at, c.created_at AS deleted_at,
                           p.id AS parent_id, p.title AS parent_title, u.username AS author_name
                    FROM forum_replies c
                    LEFT JOIN forum_threads p ON p.id = c.thread_id
                    LEFT JOIN users u ON u.id = c.author_user_id
                    WHERE c.is_deleted = 1
                    ORDER BY c.created_at DESC LIMIT ?`,
    },
    {
      commentType: 'post_comment',
      sectionLabel: 'Community Posts',
      sql: `SELECT c.id, c.body, c.created_at, COALESCE(c.updated_at, c.created_at) AS deleted_at,
                   p.id AS parent_id, p.title AS parent_title, p.type AS parent_type, u.username AS author_name
            FROM post_comments c
            LEFT JOIN posts p ON p.id = c.post_id
            LEFT JOIN users u ON u.id = c.author_user_id
            WHERE c.is_deleted = 1
            ORDER BY deleted_at DESC LIMIT ?`,
      fallbackSql: `SELECT c.id, c.body, c.created_at, c.created_at AS deleted_at,
                           p.id AS parent_id, p.title AS parent_title, p.type AS parent_type, u.username AS author_name
                    FROM post_comments c
                    LEFT JOIN posts p ON p.id = c.post_id
                    LEFT JOIN users u ON u.id = c.author_user_id
                    WHERE c.is_deleted = 1
                    ORDER BY c.created_at DESC LIMIT ?`,
    },
    {
      commentType: 'dev_log_comment',
      sectionLabel: 'Development',
      sql: `SELECT c.id, c.body, c.created_at, COALESCE(c.updated_at, c.created_at) AS deleted_at,
                   p.id AS parent_id, p.title AS parent_title, u.username AS author_name
            FROM dev_log_comments c
            LEFT JOIN dev_logs p ON p.id = c.log_id
            LEFT JOIN users u ON u.id = c.author_user_id
            WHERE c.is_deleted = 1
            ORDER BY deleted_at DESC LIMIT ?`,
      fallbackSql: `SELECT c.id, c.body, c.created_at, c.created_at AS deleted_at,
                           p.id AS parent_id, p.title AS parent_title, u.username AS author_name
                    FROM dev_log_comments c
                    LEFT JOIN dev_logs p ON p.id = c.log_id
                    LEFT JOIN users u ON u.id = c.author_user_id
                    WHERE c.is_deleted = 1
                    ORDER BY c.created_at DESC LIMIT ?`,
    },
    {
      commentType: 'event_comment',
      sectionLabel: 'Events',
      sql: `SELECT c.id, c.body, c.created_at, COALESCE(c.updated_at, c.created_at) AS deleted_at,
                   p.id AS parent_id, p.title AS parent_title, u.username AS author_name
            FROM event_comments c
            LEFT JOIN events p ON p.id = c.event_id
            LEFT JOIN users u ON u.id = c.author_user_id
            WHERE c.is_deleted = 1
            ORDER BY deleted_at DESC LIMIT ?`,
      fallbackSql: `SELECT c.id, c.body, c.created_at, c.created_at AS deleted_at,
                           p.id AS parent_id, p.title AS parent_title, u.username AS author_name
                    FROM event_comments c
                    LEFT JOIN events p ON p.id = c.event_id
                    LEFT JOIN users u ON u.id = c.author_user_id
                    WHERE c.is_deleted = 1
                    ORDER BY c.created_at DESC LIMIT ?`,
    },
    {
      commentType: 'music_comment',
      sectionLabel: 'Music',
      sql: `SELECT c.id, c.body, c.created_at, COALESCE(c.updated_at, c.created_at) AS deleted_at,
                   p.id AS parent_id, p.title AS parent_title, u.username AS author_name
            FROM music_comments c
            LEFT JOIN music_posts p ON p.id = c.post_id
            LEFT JOIN users u ON u.id = c.author_user_id
            WHERE c.is_deleted = 1
            ORDER BY deleted_at DESC LIMIT ?`,
      fallbackSql: `SELECT c.id, c.body, c.created_at, c.created_at AS deleted_at,
                           p.id AS parent_id, p.title AS parent_title, u.username AS author_name
                    FROM music_comments c
                    LEFT JOIN music_posts p ON p.id = c.post_id
                    LEFT JOIN users u ON u.id = c.author_user_id
                    WHERE c.is_deleted = 1
                    ORDER BY c.created_at DESC LIMIT ?`,
    },
    {
      commentType: 'project_reply',
      sectionLabel: 'Projects',
      sql: `SELECT c.id, c.body, c.created_at, COALESCE(c.updated_at, c.created_at) AS deleted_at,
                   p.id AS parent_id, p.title AS parent_title, u.username AS author_name
            FROM project_replies c
            LEFT JOIN projects p ON p.id = c.project_id
            LEFT JOIN users u ON u.id = c.author_user_id
            WHERE c.is_deleted = 1
            ORDER BY deleted_at DESC LIMIT ?`,
      fallbackSql: `SELECT c.id, c.body, c.created_at, c.created_at AS deleted_at,
                           p.id AS parent_id, p.title AS parent_title, u.username AS author_name
                    FROM project_replies c
                    LEFT JOIN projects p ON p.id = c.project_id
                    LEFT JOIN users u ON u.id = c.author_user_id
                    WHERE c.is_deleted = 1
                    ORDER BY c.created_at DESC LIMIT ?`,
    },
    {
      commentType: 'timeline_comment',
      sectionLabel: 'Announcements',
      sql: `SELECT c.id, c.body, c.created_at, COALESCE(c.updated_at, c.created_at) AS deleted_at,
                   p.id AS parent_id, p.title AS parent_title, u.username AS author_name
            FROM timeline_comments c
            LEFT JOIN timeline_updates p ON p.id = c.update_id
            LEFT JOIN users u ON u.id = c.author_user_id
            WHERE c.is_deleted = 1
            ORDER BY deleted_at DESC LIMIT ?`,
      fallbackSql: `SELECT c.id, c.body, c.created_at, c.created_at AS deleted_at,
                           p.id AS parent_id, p.title AS parent_title, u.username AS author_name
                    FROM timeline_comments c
                    LEFT JOIN timeline_updates p ON p.id = c.update_id
                    LEFT JOIN users u ON u.id = c.author_user_id
                    WHERE c.is_deleted = 1
                    ORDER BY c.created_at DESC LIMIT ?`,
    },
  ];

  const rows = [];
  await Promise.all(
    queries.map(async (q) => {
      try {
        let out;
        try {
          out = await db.prepare(q.sql).bind(limit).all();
        } catch {
          out = await db.prepare(q.fallbackSql).bind(limit).all();
        }
        for (const row of out?.results || []) {
          const deletedAt = Number(row.deleted_at || row.created_at) || 0;
          rows.push({
            id: row.id,
            commentType: q.commentType,
            sectionLabel: q.sectionLabel,
            parentId: row.parent_id || null,
            parentTitle: row.parent_title || 'Untitled post',
            body: String(row.body || '').trim(),
            authorName: row.author_name || 'Unknown',
            createdAt: Number(row.created_at) || 0,
            deletedAt,
            daysRemaining: computeDaysRemaining(deletedAt),
          });
        }
      } catch {
        // Table may not exist in older deployments
      }
    })
  );

  rows.sort((a, b) => (b.deletedAt || 0) - (a.deletedAt || 0));
  return rows.slice(0, limit);
}

export async function loadDeletedConversations(db, limit = 50) {
  try {
    const out = await db
      .prepare(
        `SELECT c.id, c.type, c.subject, c.created_at, c.updated_at,
                COALESCE(c.deleted_at, c.updated_at, c.created_at) AS deleted_at,
                (SELECT COUNT(*) FROM dm_messages m WHERE m.conversation_id = c.id) AS message_count,
                (SELECT GROUP_CONCAT(u.username, ', ')
                 FROM dm_participants p
                 JOIN users u ON u.id = p.user_id
                 WHERE p.conversation_id = c.id) AS participant_names
         FROM dm_conversations c
         WHERE c.is_deleted = 1
         ORDER BY deleted_at DESC
         LIMIT ?`
      )
      .bind(limit)
      .all();

    return (out?.results || []).map((row) => {
      const deletedAt = Number(row.deleted_at) || 0;
      return {
        id: row.id,
        type: row.type || 'direct',
        subject: row.subject || null,
        participantNames: row.participant_names || 'Unknown participants',
        messageCount: Number(row.message_count || 0),
        createdAt: Number(row.created_at) || 0,
        deletedAt,
        daysRemaining: computeDaysRemaining(deletedAt),
      };
    });
  } catch {
    return [];
  }
}

export async function restoreTrashItem(db, kind, type, id) {
  const now = Date.now();
  if (kind === 'post') {
    const cfg = POST_TRASH_TABLES[type];
    if (!cfg) return { ok: false, error: 'Unknown post type' };
    try {
      await db.prepare(`UPDATE ${cfg.table} SET is_deleted = 0, updated_at = ? WHERE id = ?`).bind(now, id).run();
    } catch {
      await db.prepare(`UPDATE ${cfg.table} SET is_deleted = 0 WHERE id = ?`).bind(id).run();
    }
    return { ok: true };
  }

  if (kind === 'comment') {
    const cfg = COMMENT_TRASH_TABLES[type];
    if (!cfg) return { ok: false, error: 'Unknown comment type' };
    try {
      await db.prepare(`UPDATE ${cfg.table} SET is_deleted = 0, updated_at = ? WHERE id = ?`).bind(now, id).run();
    } catch {
      await db.prepare(`UPDATE ${cfg.table} SET is_deleted = 0 WHERE id = ?`).bind(id).run();
    }
    return { ok: true };
  }

  if (kind === 'dm_conversation') {
    await db
      .prepare('UPDATE dm_conversations SET is_deleted = 0, deleted_at = NULL, updated_at = ? WHERE id = ?')
      .bind(now, id)
      .run();
    return { ok: true };
  }

  return { ok: false, error: 'Invalid kind' };
}

export async function permanentlyDeleteTrashItem(db, kind, type, id) {
  if (kind === 'post') {
    const cfg = POST_TRASH_TABLES[type];
    if (!cfg) return { ok: false, error: 'Unknown post type' };
    try {
      await db.prepare(`DELETE FROM ${cfg.childComments} WHERE ${cfg.childFk} = ?`).bind(id).run();
    } catch {
      // Ignore missing child table
    }
    try {
      await db.prepare('DELETE FROM post_likes WHERE post_type = ? AND post_id = ?').bind(cfg.likeType, id).run();
    } catch {
      // Ignore
    }
    await db.prepare(`DELETE FROM ${cfg.table} WHERE id = ? AND is_deleted = 1`).bind(id).run();
    return { ok: true };
  }

  if (kind === 'comment') {
    const cfg = COMMENT_TRASH_TABLES[type];
    if (!cfg) return { ok: false, error: 'Unknown comment type' };
    await db.prepare(`DELETE FROM ${cfg.table} WHERE id = ? AND is_deleted = 1`).bind(id).run();
    return { ok: true };
  }

  if (kind === 'dm_conversation') {
    const conv = await db
      .prepare('SELECT id FROM dm_conversations WHERE id = ? AND is_deleted = 1')
      .bind(id)
      .first();
    if (!conv) return { ok: false, error: 'Conversation not in trash' };
    await db.prepare('DELETE FROM dm_messages WHERE conversation_id = ?').bind(id).run();
    await db.prepare('DELETE FROM dm_participants WHERE conversation_id = ?').bind(id).run();
    await db.prepare('DELETE FROM dm_conversations WHERE id = ?').bind(id).run();
    return { ok: true };
  }

  return { ok: false, error: 'Invalid kind' };
}

/**
 * Permanently purges soft-deleted posts, comments/replies, and DM conversations
 * that have been in Trash longer than `retentionMs` (default 30 days).
 */
export async function purgeExpiredTrash(db, nowMs = Date.now(), { retentionMs = TRASH_RETENTION_MS } = {}) {
  const cutoff = nowMs - retentionMs;
  let purgedPosts = 0;
  let purgedComments = 0;
  let purgedConversations = 0;

  // 1. Expired comments/replies
  for (const cfg of Object.values(COMMENT_TRASH_TABLES)) {
    try {
      const res = await db
        .prepare(`DELETE FROM ${cfg.table} WHERE is_deleted = 1 AND COALESCE(updated_at, created_at) < ?`)
        .bind(cutoff)
        .run();
      purgedComments += Number(res?.meta?.changes || 0);
    } catch {
      try {
        const res = await db
          .prepare(`DELETE FROM ${cfg.table} WHERE is_deleted = 1 AND created_at < ?`)
          .bind(cutoff)
          .run();
        purgedComments += Number(res?.meta?.changes || 0);
      } catch {
        // Ignore missing table/column
      }
    }
  }

  // 2. Expired posts
  for (const cfg of Object.values(POST_TRASH_TABLES)) {
    try {
      const expired = await db
        .prepare(`SELECT id FROM ${cfg.table} WHERE is_deleted = 1 AND COALESCE(updated_at, created_at) < ? LIMIT 100`)
        .bind(cutoff)
        .all();
      for (const row of expired?.results || []) {
        await permanentlyDeleteTrashItem(db, 'post', Object.keys(POST_TRASH_TABLES).find((k) => POST_TRASH_TABLES[k] === cfg), row.id);
        purgedPosts += 1;
      }
    } catch {
      // Ignore missing table/column
    }
  }

  // 3. Expired DM conversations
  try {
    const expiredConvs = await db
      .prepare('SELECT id FROM dm_conversations WHERE is_deleted = 1 AND COALESCE(deleted_at, updated_at, created_at) < ? LIMIT 100')
      .bind(cutoff)
      .all();
    for (const row of expiredConvs?.results || []) {
      await permanentlyDeleteTrashItem(db, 'dm_conversation', 'dm_conversation', row.id);
      purgedConversations += 1;
    }
  } catch {
    // Column may not exist yet before migration 0083
  }

  return {
    purgedPosts,
    purgedComments,
    purgedConversations,
    totalPurged: purgedPosts + purgedComments + purgedConversations,
  };
}
