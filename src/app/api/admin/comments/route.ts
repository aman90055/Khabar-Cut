import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireStaff, handleApiAuthError } from '@/middleware/rbac';

const ALLOWED_STATUSES = new Set(['PENDING', 'APPROVED', 'REJECTED', 'SPAM']);

export async function GET(request: NextRequest) {
  try {
    await requireStaff();
    const supabase = createAdminClient();
    const { searchParams } = new URL(request.url);
    const rawStatus = (searchParams.get('status') || 'PENDING').toUpperCase();
    const statusParam = ALLOWED_STATUSES.has(rawStatus) ? rawStatus : 'PENDING';
    const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10));
    const limit = 25;

    const [listRes, pendingCnt, approvedCnt, rejectedCnt, spamCnt] = await Promise.all([
      supabase
        .from('comments')
        .select(
          `
          id,
          content,
          status,
          created_at,
          user:users!user_id(full_name, email),
          article:articles!article_id(title, slug)
        `,
          { count: 'exact' }
        )
        .eq('status', statusParam)
        .order('created_at', { ascending: false })
        .range((page - 1) * limit, page * limit - 1),
      supabase.from('comments').select('id', { count: 'exact', head: true }).eq('status', 'PENDING'),
      supabase.from('comments').select('id', { count: 'exact', head: true }).eq('status', 'APPROVED'),
      supabase.from('comments').select('id', { count: 'exact', head: true }).eq('status', 'REJECTED'),
      supabase.from('comments').select('id', { count: 'exact', head: true }).eq('status', 'SPAM'),
    ]);

    if (listRes.error) {
      console.error('[Admin Comments API] Error:', listRes.error);
      return NextResponse.json({
        data: [],
        count: 0,
        counts: { pending: 0, approved: 0, rejected: 0, spam: 0 },
      });
    }

    const formatted = (listRes.data ?? []).map((c) => {
      const userRel = Array.isArray(c.user) ? c.user[0] : c.user;
      const artRel = Array.isArray(c.article) ? c.article[0] : c.article;
      return {
        id: String(c.id),
        body: String(c.content || ''),
        status: String(c.status || 'PENDING').toLowerCase(),
        created_at: String(c.created_at),
        author_name: (userRel as { full_name?: string } | null)?.full_name || 'पाठक (Guest)',
        author_email: (userRel as { email?: string } | null)?.email || '',
        article: artRel
          ? {
              title: String((artRel as { title?: string }).title || ''),
              slug: String((artRel as { slug?: string }).slug || ''),
            }
          : null,
      };
    });

    return NextResponse.json({
      data: formatted,
      count: listRes.count ?? 0,
      counts: {
        pending: pendingCnt.count ?? 0,
        approved: approvedCnt.count ?? 0,
        rejected: rejectedCnt.count ?? 0,
        spam: spamCnt.count ?? 0,
      },
    });
  } catch (err) {
    return handleApiAuthError(err, 'Failed to fetch comments');
  }
}

export async function PATCH(request: NextRequest) {
  try {
    await requireStaff();
    const supabase = createAdminClient();
    const body = (await request.json()) as {
      id?: string;
      ids?: unknown;
      status?: string;
    };
    const ids: string[] = Array.isArray(body.ids)
      ? body.ids.filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
      : body.id && typeof body.id === 'string'
        ? [body.id]
        : [];

    if (ids.length === 0) {
      return NextResponse.json({ error: 'Comment ID(s) required' }, { status: 400 });
    }
    const upperStatus = String(body.status || 'APPROVED').toUpperCase();
    if (!ALLOWED_STATUSES.has(upperStatus)) {
      return NextResponse.json({ error: 'Invalid status' }, { status: 400 });
    }

    const { error } = await supabase
      .from('comments')
      .update({ status: upperStatus, updated_at: new Date().toISOString() })
      .in('id', ids.slice(0, 50));

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ success: true, updated: ids.slice(0, 50).length });
  } catch (err) {
    return handleApiAuthError(err, 'Failed to update comment');
  }
}

export async function DELETE(request: NextRequest) {
  try {
    await requireStaff();
    const supabase = createAdminClient();
    const body = (await request.json().catch(() => ({}))) as {
      id?: string;
      ids?: unknown;
    };
    const ids: string[] = Array.isArray(body.ids)
      ? body.ids.filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
      : body.id && typeof body.id === 'string'
        ? [body.id]
        : [];

    if (ids.length === 0) {
      return NextResponse.json({ error: 'Comment ID(s) required' }, { status: 400 });
    }

    const { error } = await supabase
      .from('comments')
      .delete()
      .in('id', ids.slice(0, 50));

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ success: true, deleted: ids.slice(0, 50).length });
  } catch (err) {
    return handleApiAuthError(err, 'Failed to delete comment');
  }
}
