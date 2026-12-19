import { NextResponse } from 'next/server';
import { pinEntry, deleteEntry } from '@/features/live-blogs/actions';
import { requireStaff, handleApiAuthError } from '@/middleware/rbac';

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ entryId: string }> }
) {
  try {
    await requireStaff();
    const { entryId } = await params;
    const { isPinned } = await request.json();

    const entry = await pinEntry(entryId, isPinned);
    return NextResponse.json(entry);
  } catch (err: unknown) {
    return handleApiAuthError(err, 'Failed to update live blog entry');
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ entryId: string }> }
) {
  try {
    await requireStaff();
    const { entryId } = await params;

    await deleteEntry(entryId);
    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    return handleApiAuthError(err, 'Failed to delete live blog entry');
  }
}
