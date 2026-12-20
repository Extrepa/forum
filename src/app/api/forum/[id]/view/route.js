import { NextResponse } from 'next/server';
import { getDb } from '../../../../../lib/db';
import { getSessionUser } from '../../../../../lib/auth';

export async function POST(request, { params }) {
  const db = await getDb();
  const { id } = await params; // Next.js 15: params is a Promise
  const user = await getSessionUser();
  
  // Check if user is the author - don't count author's own views
  if (user) {
    try {
      const post = await db
        .prepare('SELECT author_user_id FROM forum_threads WHERE id = ?')
        .bind(id)
        .first();
      
      if (post && String(post.author_user_id) === String(user.id)) {
        // Author viewing their own post - don't increment view count
        return NextResponse.json({ ok: true, skipped: true });
      }
    } catch (e) {
      // Fail closed for signed-in users so a DB hiccup never counts a self-view
      return NextResponse.json({ ok: true, skipped: true });
    }
  }
  
  try {
    // Increment view count atomically for this specific post
    await db
      .prepare('UPDATE forum_threads SET views = COALESCE(views, 0) + 1 WHERE id = ?')
      .bind(id)
      .run();
  } catch (e) {
    // views column might not exist yet - that's okay, just return success
    // The page will still load, just without view tracking
  }

  return NextResponse.json({ ok: true });
}
