import { NextRequest, NextResponse } from 'next/server';
import { PRIMARY_STREAM_KEY } from '@/lib/live-stream';
import { getLiveHubState, hashLiveVisitor } from '@/lib/db/live-hub';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const rawVisitorId = request.nextUrl.searchParams.get('visitorId')?.trim() || '';
    const voterHash = rawVisitorId ? hashLiveVisitor(rawVisitorId) : null;
    const state = await getLiveHubState(PRIMARY_STREAM_KEY, voterHash);
    return NextResponse.json({ data: state });
  } catch (err) {
    console.error('live state error:', err);
    return NextResponse.json(
      { error: 'Failed to load live stream state' },
      { status: 500 }
    );
  }
}
