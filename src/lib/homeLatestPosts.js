export const HOME_LATEST_WINDOW_MS = 24 * 60 * 60 * 1000;
export const HOME_LATEST_MAX_ITEMS = 3;

/**
 * Selects up to `maxRecent` distinct posts for the homepage hero preview.
 * - Includes any post created or receiving new activity (reply/comment) within `windowMs` (default 24h),
 *   ordered by most recent activity first, up to `maxRecent` (default 3).
 * - Posts older than `windowMs` drop off automatically unless they have newer activity within the window.
 * - If no posts have activity within `windowMs`, falls back to the single most recent post/activity.
 */
export function selectHomeLatestPosts(
  activities,
  nowMs = Date.now(),
  { windowMs = HOME_LATEST_WINDOW_MS, maxRecent = HOME_LATEST_MAX_ITEMS } = {}
) {
  const valid = (Array.isArray(activities) ? activities : [])
    .filter((item) => item && item.href && Number(item.createdAt) > 0)
    .map((item) => ({
      ...item,
      createdAt: Number(item.createdAt),
    }))
    .sort((a, b) => b.createdAt - a.createdAt);

  // Deduplicate by post href, keeping the most recent activity per post
  const seenHrefs = new Set();
  const distinctPosts = [];
  for (const item of valid) {
    if (seenHrefs.has(item.href)) continue;
    seenHrefs.add(item.href);
    distinctPosts.push({
      section: item.section,
      title: item.postTitle || item.title || 'Untitled',
      author: item.postAuthor || item.author || 'Unknown',
      authorColorPreference: item.postAuthorColorPreference ?? item.authorColorPreference ?? null,
      activityType: item.activityType || item.type || 'post',
      activityAuthor: item.activityAuthor || item.postAuthor || item.author || 'Unknown',
      activityAuthorColorPreference:
        item.activityAuthorColorPreference ?? item.postAuthorColorPreference ?? item.authorColorPreference ?? null,
      createdAt: item.createdAt,
      href: item.href,
    });
  }

  if (distinctPosts.length === 0) {
    return [];
  }

  const cutoff = nowMs - windowMs;
  const activeWithinWindow = distinctPosts.filter((post) => post.createdAt >= cutoff);

  if (activeWithinWindow.length > 0) {
    return activeWithinWindow.slice(0, maxRecent);
  }

  return distinctPosts.slice(0, 1);
}
