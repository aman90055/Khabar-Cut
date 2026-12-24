import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { createAdminClient } from '@/lib/supabase/admin';
import { getPublicClient, createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

const VALID_REACTIONS = new Set(['love', 'happy', 'sad', 'wow']);

async function getEngageSnapshot(articleId: string, sessionId?: string | null) {
  const admin = createAdminClient();

  const [articleRes, reactionsRes, commentsRes, bookmarksRes] = await Promise.all([
    admin
      .from('articles')
      .select('view_count, share_count')
      .eq('id', articleId)
      .is('deleted_at', null)
      .maybeSingle(),
    admin
      .from('article_reactions')
      .select('reaction_type, session_id')
      .eq('article_id', articleId),
    admin
      .from('comments')
      .select('id', { count: 'exact', head: true })
      .eq('article_id', articleId)
      .is('deleted_at', null),
    admin
      .from('bookmarks')
      .select('id', { count: 'exact', head: true })
      .eq('article_id', articleId),
  ]);

  const counts = { love: 0, happy: 0, sad: 0, wow: 0 };
  const userReactions: string[] = [];

  for (const row of (reactionsRes.data || []) as Array<{
    reaction_type: string;
    session_id: string;
  }>) {
    if (row.reaction_type in counts) {
      counts[row.reaction_type as keyof typeof counts] += 1;
    }
    if (sessionId && row.session_id === sessionId && !userReactions.includes(row.reaction_type)) {
      userReactions.push(row.reaction_type);
    }
  }

  return {
    views: Number(articleRes.data?.view_count ?? 0),
    shares: Number(articleRes.data?.share_count ?? 0),
    commentsCount: Number(commentsRes.count ?? 0),
    bookmarksCount: Number(bookmarksRes.count ?? 0),
    reactions: counts,
    userReactions,
  };
}

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: articleId } = await context.params;
    if (!articleId) {
      return NextResponse.json({ error: 'Article ID required' }, { status: 400 });
    }
    const { searchParams } = new URL(request.url);
    const sessionId = searchParams.get('sessionId');
    const snapshot = await getEngageSnapshot(articleId, sessionId);

    return NextResponse.json(snapshot, {
      headers: { 'Cache-Control': 'no-store, max-age=0' },
    });
  } catch (err) {
    console.error('[Engage GET] Error:', err);
    return NextResponse.json(
      {
        views: 0,
        shares: 0,
        commentsCount: 0,
        bookmarksCount: 0,
        reactions: { love: 0, happy: 0, sad: 0, wow: 0 },
        userReactions: [],
      },
      { status: 200 }
    );
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: articleId } = await context.params;
    const body = (await request.json().catch(() => ({}))) as {
      action?: 'react' | 'share';
      type?: string;
      sessionId?: string;
    };

    if (!articleId) {
      return NextResponse.json({ error: 'Article ID required' }, { status: 400 });
    }

    const admin = createAdminClient();
    const pub = getPublicClient();

    // Verify target article exists and is published
    const { data: art } = await pub
      .from('articles')
      .select('id, share_count')
      .eq('id', articleId)
      .is('deleted_at', null)
      .maybeSingle();

    if (!art) {
      return NextResponse.json({ error: 'Article not found' }, { status: 404 });
    }

    const sessionId = (body.sessionId || '').trim().slice(0, 120);

    if (body.action === 'share') {
      const nextShares = Number((art as { share_count?: number }).share_count ?? 0) + 1;
      await admin
        .from('articles')
        .update({ share_count: nextShares })
        .eq('id', articleId);
      const snapshot = await getEngageSnapshot(articleId, sessionId || null);
      return NextResponse.json({ success: true, ...snapshot });
    }

    if (body.action === 'react') {
      const reactionType = (body.type || '').toLowerCase();
      if (!VALID_REACTIONS.has(reactionType)) {
        return NextResponse.json({ error: 'Invalid reaction type' }, { status: 400 });
      }
      const effectiveSession = sessionId || `anon_${crypto.randomUUID()}`;

      let userId: string | null = null;
      try {
        const sb = await createClient();
        const { data: authData } = await sb.auth.getUser();
        if (authData.user?.id) {
          // Map auth.users.id -> public.users.id so foreign key inserts never fail silently
          const { data: publicUser } = await admin
            .from('users')
            .select('id')
            .eq('auth_id', authData.user.id)
            .maybeSingle();
          userId = publicUser?.id ?? null;
        }
      } catch {}

      const { data: existing } = await admin
        .from('article_reactions')
        .select('id')
        .eq('article_id', articleId)
        .eq('session_id', effectiveSession)
        .eq('reaction_type', reactionType)
        .maybeSingle();

      if (existing?.id) {
        const { error: delErr } = await admin.from('article_reactions').delete().eq('id', existing.id);
        if (delErr) {
          console.error('[Engage POST] Reaction delete error:', delErr.message);
          return NextResponse.json({ error: delErr.message }, { status: 500 });
        }
      } else {
        const { error: insErr } = await admin.from('article_reactions').insert({
          id: crypto.randomUUID(),
          article_id: articleId,
          reaction_type: reactionType,
          session_id: effectiveSession,
          user_id: userId,
        });
        if (insErr) {
          console.error('[Engage POST] Reaction insert error:', insErr.message);
          return NextResponse.json({ error: insErr.message }, { status: 500 });
        }
      }

      const snapshot = await getEngageSnapshot(articleId, effectiveSession);
      return NextResponse.json({ success: true, ...snapshot });
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  } catch (err) {
    console.error('[Engage POST] Error:', err);
    return NextResponse.json({ error: 'Failed to record engagement' }, { status: 500 });
  }
}
