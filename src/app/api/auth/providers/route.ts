import { NextResponse } from 'next/server';

const SUPABASE_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://wpqpcdqgovgflrpusgkx.supabase.co';
const SUPABASE_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  'sb_publishable_yBvNKWw7Tcaewpn8qUJlAQ_qCIcU86c';

export const revalidate = 300;

export async function GET() {
  try {
    const res = await fetch(`${SUPABASE_URL}/auth/v1/settings`, {
      headers: { apikey: SUPABASE_KEY },
      next: { revalidate: 300 },
    });

    if (!res.ok) {
      return NextResponse.json({
        google: false,
        email: true,
        callbackUrl: `${SUPABASE_URL}/auth/v1/callback`,
      });
    }

    const settings = await res.json();
    return NextResponse.json(
      {
        google: Boolean(settings?.external?.google),
        email: Boolean(settings?.external?.email ?? true),
        callbackUrl: `${SUPABASE_URL}/auth/v1/callback`,
      },
      {
        headers: {
          'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600',
        },
      }
    );
  } catch {
    return NextResponse.json({
      google: false,
      email: true,
      callbackUrl: `${SUPABASE_URL}/auth/v1/callback`,
    });
  }
}
