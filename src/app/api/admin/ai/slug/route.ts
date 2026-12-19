import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireStaff, handleApiAuthError } from '@/middleware/rbac';
import { generateEnglishSeoSlug } from '@/lib/seo/ai-slug';

const slugRequestSchema = z.object({
  title: z.string().trim().min(3, 'Title is too short').max(240),
});

export async function POST(request: Request) {
  try {
    await requireStaff();

    const body = await request.json().catch(() => null);
    const parsed = slugRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Valid headline title is required' },
        { status: 400, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const result = await generateEnglishSeoSlug(parsed.data.title);
    return NextResponse.json(result, {
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch (err: unknown) {
    return handleApiAuthError(err, 'Failed to generate SEO slug');
  }
}
