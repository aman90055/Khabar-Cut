import { NextResponse } from 'next/server';
import { getPublicClient } from '@/lib/supabase/server';

export async function GET(_request: Request) {
  const supabase = getPublicClient();
  const { error } = await supabase.from('articles').select('id', { head: true, count: 'exact' });
  const isDatabaseConnected = !error;

  return NextResponse.json({
    status: isDatabaseConnected ? 'ok' : 'degraded',
    timestamp: new Date().toISOString(),
    services: {
      supabase: isDatabaseConnected ? 'connected' : 'disconnected',
    },
  });
}
