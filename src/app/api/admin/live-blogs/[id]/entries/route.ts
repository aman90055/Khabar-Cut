import { NextResponse } from 'next/server';
import { addEntry } from '@/features/live-blogs/actions';
import { requireStaff, handleApiAuthError } from '@/middleware/rbac';

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireStaff();
    const { id } = await params;
    const body = await request.json();

    const result = await addEntry({
      liveBlogId: id,
      content: body.content,
      entryType: body.entryType || 'update',
      isPinned: body.isPinned || false,
    });

    if (!result.success) {
      return NextResponse.json({ error: result.error || 'Failed to add entry' }, { status: 400 });
    }

    return NextResponse.json(result);
  } catch (err: unknown) {
    return handleApiAuthError(err, 'Failed to add live blog entry');
  }
}
