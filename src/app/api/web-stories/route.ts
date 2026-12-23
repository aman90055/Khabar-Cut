import { getPublicClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireStaff, handleApiAuthError } from '@/middleware/rbac';
import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';

export async function GET(req: NextRequest) {
  let isStaff = false;
  try {
    await requireStaff();
    isStaff = true;
  } catch {
    isStaff = false;
  }

  const supabase = isStaff ? createAdminClient() : getPublicClient();
  const { searchParams } = new URL(req.url);
  const slug = searchParams.get('slug');

  if (slug) {
    let storyQuery = supabase
      .from('web_stories')
      .select('*')
      .eq('slug', slug)
      .is('deleted_at', null);

    if (!isStaff) {
      storyQuery = storyQuery.eq('status', 'PUBLISHED');
    }

    const { data: story, error: storyError } = await storyQuery.maybeSingle();

    if (storyError) {
      return NextResponse.json({ error: storyError.message }, { status: 500 });
    }

    if (!story) {
      return NextResponse.json({ error: 'Story not found' }, { status: 404 });
    }

    let slidesArray = [];
    try {
      slidesArray = typeof story.slides === 'string' ? JSON.parse(story.slides) : (story.slides || []);
    } catch {
      slidesArray = [];
    }

    interface RawSlide {
      id?: string;
      image_url?: string;
      imageUrl?: string;
      text_content?: string;
      textContent?: string;
      caption?: string;
      position?: number;
    }

    const formattedStory = {
      ...story,
      cover_image_url: story.cover_image,
      web_story_slides: (slidesArray as RawSlide[]).map((s, idx) => ({
        id: s.id || `${story.id}-slide-${idx}`,
        image_url: s.image_url || s.imageUrl || '',
        text_content: s.text_content || s.textContent || s.caption || '',
        position: s.position ?? idx,
      })),
    };

    return NextResponse.json(formattedStory);
  }

  let storiesQuery = supabase
    .from('web_stories')
    .select('*')
    .is('deleted_at', null);

  if (!isStaff) {
    storiesQuery = storiesQuery.eq('status', 'PUBLISHED');
  }

  const { data: stories, error } = await storiesQuery
    .order('created_at', { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const formattedList = (stories || []).map((s: Record<string, unknown>) => ({
    ...s,
    cover_image_url: s.cover_image,
  }));

  return NextResponse.json(formattedList);
}

export async function POST(req: NextRequest) {
  let staffUser;
  try {
    staffUser = await requireStaff();
  } catch (authError) {
    return handleApiAuthError(authError);
  }

  const supabase = createAdminClient();
  
  try {
    const body = await req.json();
    const { title, slug, cover_image_url, cover_image, status, slides } = body;

    const storyStatus = (status || 'PUBLISHED').toUpperCase() === 'DRAFT' ? 'DRAFT' : 'PUBLISHED';
    const now = new Date().toISOString();

    interface IncomingSlide {
      image_url?: string;
      imageUrl?: string;
      text_content?: string;
      textContent?: string;
    }
    const formattedSlides = ((slides || []) as IncomingSlide[]).map((s, index) => ({
      id: crypto.randomUUID(),
      image_url: s.image_url || s.imageUrl || '',
      text_content: s.text_content || s.textContent || '',
      position: index,
    }));

    let resolvedAuthorId: string | undefined;
    const { data: staffAuthor } = await supabase
      .from('authors')
      .select('id')
      .eq('user_id', staffUser.id)
      .is('deleted_at', null)
      .maybeSingle();

    resolvedAuthorId = staffAuthor?.id;
    if (!resolvedAuthorId) {
      const { data: fallbackAuthor } = await supabase
        .from('authors')
        .select('id')
        .is('deleted_at', null)
        .limit(1)
        .maybeSingle();
      resolvedAuthorId = fallbackAuthor?.id;
    }

    if (!resolvedAuthorId) {
      const generatedAuthorId = crypto.randomUUID();
      const { data: createdAuthor, error: authorCreateError } = await supabase
        .from('authors')
        .insert({
          id: generatedAuthorId,
          user_id: staffUser.id,
          display_name: staffUser.fullName || 'Khabar Cut Desk',
          slug: `staff-${staffUser.id.slice(0, 8)}`,
          updated_at: now,
        })
        .select('id')
        .single();
      if (authorCreateError || !createdAuthor) {
        return NextResponse.json({ error: 'Failed to resolve author profile' }, { status: 500 });
      }
      resolvedAuthorId = createdAuthor.id;
    }

    const newStory = {
      id: crypto.randomUUID(),
      title,
      slug,
      cover_image: cover_image_url || cover_image || '',
      slides: formattedSlides,
      author_id: resolvedAuthorId,
      status: storyStatus,
      published_at: now,
      updated_at: now,
    };

    const { data: story, error: storyError } = await supabase
      .from('web_stories')
      .insert([newStory])
      .select()
      .single();

    if (storyError) {
      console.error('[WebStories API] Insert error:', storyError);
      return NextResponse.json({ error: storyError.message }, { status: 500 });
    }

    return NextResponse.json({
      ...story,
      cover_image_url: story.cover_image,
      web_story_slides: formattedSlides,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to create web story';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    await requireStaff();
    const supabase = createAdminClient();
    const body = (await req.json()) as {
      id?: string;
      status?: string;
      title?: string;
    };
    if (!body.id || typeof body.id !== 'string') {
      return NextResponse.json({ error: 'Story ID is required' }, { status: 400 });
    }
    const updatePayload: Record<string, string> = {
      updated_at: new Date().toISOString(),
    };
    if (body.status) {
      updatePayload.status = body.status.toUpperCase() === 'DRAFT' ? 'DRAFT' : 'PUBLISHED';
    }
    if (typeof body.title === 'string' && body.title.trim()) {
      updatePayload.title = body.title.trim().slice(0, 160);
    }
    const { data, error } = await supabase
      .from('web_stories')
      .update(updatePayload)
      .eq('id', body.id)
      .is('deleted_at', null)
      .select('id, status, title')
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json({ success: true, data });
  } catch (err: unknown) {
    return handleApiAuthError(err, 'Failed to update web story');
  }
}

export async function DELETE(req: NextRequest) {
  try {
    await requireStaff();
    const supabase = createAdminClient();
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');
    if (!id) {
      return NextResponse.json({ error: 'Story ID is required' }, { status: 400 });
    }
    const { error } = await supabase
      .from('web_stories')
      .update({ deleted_at: new Date().toISOString() })
      .eq('id', id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    return handleApiAuthError(err, 'Failed to delete web story');
  }
}
