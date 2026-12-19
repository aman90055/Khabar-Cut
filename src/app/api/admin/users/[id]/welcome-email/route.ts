import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireSuperAdmin, handleApiAuthError } from '@/middleware/rbac';
import { createAuditLog } from '@/middleware/audit';
import { dispatchTeamWelcomeEmail } from '@/lib/email/team-invite';

export const dynamic = 'force-dynamic';

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireSuperAdmin();
    const { id } = await params;
    const supabase = createAdminClient();

    const { data: targetUser, error: fetchErr } = await supabase
      .from('users')
      .select('id, email, full_name, is_active, deleted_at, role:role_id(name, slug)')
      .eq('id', id)
      .maybeSingle();

    if (fetchErr || !targetUser) {
      return NextResponse.json({ error: 'सदस्य नहीं मिला।' }, { status: 404 });
    }

    if (targetUser.deleted_at || !targetUser.is_active) {
      return NextResponse.json(
        { error: 'केवल सक्रिय (Active) सदस्यों को लॉगिन ईमेल भेजा जा सकता है।' },
        { status: 400 }
      );
    }

    const roleObj = (Array.isArray(targetUser.role) ? targetUser.role[0] : targetUser.role) as {
      name?: string;
      slug?: string;
    } | null;

    const emailStatus = await dispatchTeamWelcomeEmail({
      supabaseAdmin: supabase,
      fullName: targetUser.full_name || targetUser.email,
      email: targetUser.email,
      roleName: roleObj?.name || roleObj?.slug || 'Team Member',
      isResend: true,
    });

    await createAuditLog({
      userId: admin.id,
      action: 'SEND_WELCOME_EMAIL',
      entityType: 'user',
      entityId: targetUser.id,
      newValues: {
        email: targetUser.email,
        sent: emailStatus.sent,
        provider: emailStatus.provider,
        error: emailStatus.error || null,
      },
    });

    return NextResponse.json({
      success: emailStatus.sent,
      emailStatus,
    });
  } catch (err) {
    return handleApiAuthError(err, 'Failed to send welcome email');
  }
}
