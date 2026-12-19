import { NextResponse } from 'next/server';
import { updateLiveBlog } from '@/features/live-blogs/actions';
import { requireStaff, handleApiAuthError } from '@/middleware/rbac';

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireStaff();
    const { id } = await params;
    const { status } = await request.json();

    const blog = await updateLiveBlog(id, { id, status });
    return NextResponse.json(blog);
  } catch (err: unknown) {
    return handleApiAuthError(err, 'Failed to update live blog status');
  }
}
