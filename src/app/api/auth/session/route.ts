import { NextResponse } from 'next/server';
import { createClient as createServerClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { AuthService } from '@/server/services/auth-service';

export async function GET(request: Request) {
  try {
    const cookieHeader = request.headers.get('cookie') || '';
    if (!cookieHeader.includes('sb-')) {
      return NextResponse.json({ data: null }, { status: 200 });
    }

    const supabase = await createServerClient();
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error || !user) {
      return NextResponse.json({ data: null }, { status: 200 });
    }

    const adminSupabase = createAdminClient();
    const { data: dbUser } = await adminSupabase
      .from('users')
      .select(`
        id, full_name, email, avatar_url, is_active,
        role:role_id ( id, name, slug )
      `)
      .eq('auth_id', user.id)
      .is('deleted_at', null)
      .maybeSingle();

    if (!dbUser) {
      const synced = await AuthService.handleAuthCallback(user);
      return NextResponse.json({
        data: {
          id: synced.id,
          fullName: synced.fullName,
          email: synced.email,
          avatarUrl: synced.avatarUrl,
          isActive: synced.isActive,
          role: synced.role,
        },
      });
    }

    if (dbUser.is_active === false) {
      return NextResponse.json({ data: null }, { status: 403 });
    }

    return NextResponse.json({
      data: {
        id: dbUser.id,
        fullName: dbUser.full_name,
        email: dbUser.email,
        avatarUrl: dbUser.avatar_url,
        isActive: dbUser.is_active,
        role: Array.isArray(dbUser.role) ? dbUser.role[0] : dbUser.role,
      },
    });
  } catch (err) {
    console.error('Session route error:', err);
    return NextResponse.json({ data: null }, { status: 500 });
  }
}
