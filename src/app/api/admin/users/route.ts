import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireSuperAdmin, handleApiAuthError } from '@/middleware/rbac';
import { createAuditLog } from '@/middleware/audit';
import { generateSlug } from '@/lib/utils';
import { isEmailProviderConfigured } from '@/lib/email/resend';
import { dispatchTeamWelcomeEmail, getPublicSiteOrigin, type WelcomeEmailStatus } from '@/lib/email/team-invite';

export const dynamic = 'force-dynamic';

const createMemberSchema = z.object({
  fullName: z.string().trim().min(2, 'पूरा नाम कम से कम 2 अक्षरों का होना चाहिए').max(100),
  email: z.string().trim().toLowerCase().email('मान्य ईमेल पता दर्ज करें'),
  password: z.string().min(8, 'पासवर्ड कम से कम 8 अक्षरों का होना चाहिए').optional().or(z.literal('')),
  phone: z.string().trim().max(25).optional().nullable(),
  bio: z.string().trim().max(500).optional().nullable(),
  avatarUrl: z
    .string()
    .trim()
    .optional()
    .nullable()
    .refine((v) => !v || v === '' || /^https?:\/\//i.test(v), 'Valid image URL required'),
  roleId: z.string().uuid('मान्य पद (Role) चुनें'),
  isActive: z.boolean().default(true),
  isVerified: z.boolean().default(false),
  createAuthorProfile: z.boolean().default(true),
  authorDisplayName: z.string().trim().max(100).optional().nullable(),
  sendWelcomeEmail: z.boolean().default(true),
});

export async function GET(request: NextRequest) {
  try {
    await requireSuperAdmin();
    const supabase = createAdminClient();
    const { searchParams } = new URL(request.url);
    const includeDeleted = searchParams.get('includeDeleted') === 'true';

    let usersQuery = supabase
      .from('users')
      .select(`
        id, auth_id, email, full_name, avatar_url, phone, bio, auth_provider,
        is_active, is_verified, last_login_at, created_at, updated_at, deleted_at,
        role:role_id ( id, name, slug, level )
      `)
      .order('created_at', { ascending: false });

    if (!includeDeleted) {
      usersQuery = usersQuery.is('deleted_at', null);
    }

    const [usersRes, rolesRes, authorsRes, subscribersRes] = await Promise.all([
      usersQuery,
      supabase
        .from('roles')
        .select('id, name, slug, description, level, is_system')
        .is('deleted_at', null)
        .order('level', { ascending: true }),
      supabase
        .from('authors')
        .select(`
          id, user_id, display_name, slug, bio, avatar_url, social_links,
          is_verified, created_at, deleted_at,
          user:user_id ( id, full_name, email, avatar_url, role:role_id(id, name, slug, level) ),
          articles:articles(count)
        `)
        .is('deleted_at', null)
        .order('created_at', { ascending: false }),
      supabase
        .from('subscribers')
        .select('id, email, name, status, source, created_at')
        .is('deleted_at', null)
        .order('created_at', { ascending: false })
        .limit(250),
    ]);

    if (usersRes.error) {
      return NextResponse.json({ error: usersRes.error.message }, { status: 500 });
    }

    const authorsByUserId = new Map<string, Record<string, unknown>>();
    for (const a of (authorsRes.data || []) as Array<Record<string, unknown>>) {
      if (a.user_id) {
        authorsByUserId.set(String(a.user_id), a);
      }
    }

    interface RawUserRow {
      id: string;
      email: string;
      full_name: string;
      deleted_at?: string | null;
      is_active?: boolean;
      role?: { level?: number } | Array<{ level?: number }> | null;
      [key: string]: unknown;
    }

    const rawUsers = ((usersRes.data || []) as RawUserRow[]).map((u) => {
      const roleObj = (Array.isArray(u.role) ? u.role[0] || null : u.role || null) as {
        level?: number;
      } | null;
      return {
        ...u,
        role: roleObj,
        authorProfile: authorsByUserId.get(String(u.id)) || null,
      };
    });

    const activeUsers = rawUsers.filter((u) => !u.deleted_at);
    const staffCount = activeUsers.filter((u) => (u.role?.level ?? 100) <= 49).length;
    const readerCount = activeUsers.filter((u) => (u.role?.level ?? 100) > 49).length;
    const suspendedCount = activeUsers.filter((u) => !u.is_active).length;

    const formattedAuthors = ((authorsRes.data || []) as Array<Record<string, unknown>>).map((a) => {
      const articleArr = a.articles as Array<{ count?: number }> | undefined;
      return {
        ...a,
        articleCount: articleArr?.[0]?.count ?? 0,
      };
    });

    return NextResponse.json({
      data: rawUsers,
      roles: rolesRes.data || [],
      authors: formattedAuthors,
      subscribers: subscribersRes.data || [],
      meta: {
        total: activeUsers.length,
        staffCount,
        readerCount,
        suspendedCount,
        authorsCount: formattedAuthors.length,
        subscriberCount: (subscribersRes.data || []).length,
      },
    });
  } catch (err) {
    return handleApiAuthError(err, 'Failed to load SuperAdmin users');
  }
}

export async function POST(request: NextRequest) {
  try {
    const admin = await requireSuperAdmin();
    const body = await request.json();
    const parsed = createMemberSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid member details' },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const supabase = createAdminClient();
    const now = new Date().toISOString();

    const { data: roleRow } = await supabase
      .from('roles')
      .select('id, name, slug, level')
      .eq('id', input.roleId)
      .is('deleted_at', null)
      .maybeSingle();

    if (!roleRow) {
      return NextResponse.json({ error: 'Selected position/role not found' }, { status: 404 });
    }

    const { data: existingDbUser } = await supabase
      .from('users')
      .select('id, auth_id, deleted_at')
      .eq('email', input.email)
      .maybeSingle();

    if (existingDbUser && !existingDbUser.deleted_at) {
      return NextResponse.json(
        { error: 'यह ईमेल पहले से सिस्टम में पंजीकृत है — आप इसे सूची में से एडिट कर सकते हैं।' },
        { status: 409 }
      );
    }

    // Resolve or create Supabase Auth user
    let authUserId: string | null = existingDbUser?.auth_id || null;
    const hasCustomPassword = Boolean(input.password && input.password.trim().length >= 8);
    const passwordToSet = hasCustomPassword
      ? input.password!.trim()
      : `${crypto.randomBytes(12).toString('base64url')}Aa1!`;
    let didSetPassword = false;
    let invitedViaSupabase = false;
    let inviteAttemptError: string | null = null;

    if (authUserId && !authUserId.startsWith('manual_') && !authUserId.startsWith('guest_')) {
      const { error: updateAuthErr } = await supabase.auth.admin.updateUserById(authUserId, {
        email: input.email,
        password: hasCustomPassword ? passwordToSet : undefined,
        email_confirm: true,
        ban_duration: input.isActive ? 'none' : '876000h',
        user_metadata: { full_name: input.fullName },
      });
      if (updateAuthErr) {
        authUserId = null;
      } else if (hasCustomPassword) {
        didSetPassword = true;
      }
    } else {
      authUserId = null;
    }

    if (!authUserId) {
      const shouldUseSupabaseInvite =
        input.sendWelcomeEmail &&
        !hasCustomPassword &&
        !isEmailProviderConfigured() &&
        input.isActive;

      if (shouldUseSupabaseInvite) {
        const redirectTo = `${getPublicSiteOrigin()}/set-password`;
        const { data: invitedAuth, error: inviteErr } =
          await supabase.auth.admin.inviteUserByEmail(input.email, {
            data: { full_name: input.fullName },
            redirectTo,
          });
        if (!inviteErr && invitedAuth?.user) {
          authUserId = invitedAuth.user.id;
          invitedViaSupabase = true;
        } else if (inviteErr) {
          inviteAttemptError = inviteErr.message;
        }
      }
    }

    if (!authUserId) {
      const { data: createdAuth, error: createAuthErr } = await supabase.auth.admin.createUser({
        email: input.email,
        password: passwordToSet,
        email_confirm: true,
        user_metadata: { full_name: input.fullName },
      });

      if (createAuthErr) {
        // Fallback: lookup existing Auth user if email already exists in auth.users
        const { data: listData } = await supabase.auth.admin.listUsers({ page: 1, perPage: 1000 });
        const matched = listData?.users?.find(
          (u) => u.email?.toLowerCase() === input.email.toLowerCase()
        );
        if (!matched) {
          return NextResponse.json(
            { error: `Auth creation failed: ${createAuthErr.message}` },
            { status: 500 }
          );
        }
        authUserId = matched.id;
        await supabase.auth.admin.updateUserById(authUserId, {
          email_confirm: true,
          password: hasCustomPassword ? passwordToSet : undefined,
          ban_duration: input.isActive ? 'none' : '876000h',
          user_metadata: { full_name: input.fullName },
        });
        if (hasCustomPassword) didSetPassword = true;
      } else {
        authUserId = createdAuth.user.id;
        didSetPassword = true;
      }
    }

    let savedUser: { id: string; email: string; full_name: string } | null = null;
    if (existingDbUser) {
      const { data: restored, error: restoreErr } = await supabase
        .from('users')
        .update({
          auth_id: authUserId,
          full_name: input.fullName,
          phone: input.phone || null,
          bio: input.bio || null,
          avatar_url: input.avatarUrl || null,
          role_id: roleRow.id,
          is_active: input.isActive,
          is_verified: input.isVerified,
          deleted_at: null,
          updated_at: now,
        })
        .eq('id', existingDbUser.id)
        .select('*, role:role_id(id, name, slug, level)')
        .single();

      if (restoreErr || !restored) {
        return NextResponse.json(
          { error: restoreErr?.message || 'Failed to restore member record' },
          { status: 500 }
        );
      }
      savedUser = restored;
    } else {
      const newUserId = crypto.randomUUID();
      const { data: inserted, error: insertErr } = await supabase
        .from('users')
        .insert({
          id: newUserId,
          auth_id: authUserId,
          email: input.email,
          full_name: input.fullName,
          phone: input.phone || null,
          bio: input.bio || null,
          avatar_url: input.avatarUrl || null,
          auth_provider: 'email',
          role_id: roleRow.id,
          is_active: input.isActive,
          is_verified: input.isVerified,
          updated_at: now,
        })
        .select('*, role:role_id(id, name, slug, level)')
        .single();

      if (insertErr || !inserted) {
        return NextResponse.json(
          { error: insertErr?.message || 'Failed to create member record' },
          { status: 500 }
        );
      }
      savedUser = inserted as { id: string; email: string; full_name: string };
    }

    if (!savedUser) {
      return NextResponse.json({ error: 'User creation failed' }, { status: 500 });
    }

    // Create/restore Press Author profile if requested and staff role
    if (input.createAuthorProfile) {
      const displayName = (input.authorDisplayName || input.fullName).trim();
      const { data: existingAuthor } = await supabase
        .from('authors')
        .select('id')
        .eq('user_id', savedUser.id)
        .maybeSingle();

      if (existingAuthor) {
        await supabase
          .from('authors')
          .update({
            display_name: displayName,
            bio: input.bio || null,
            avatar_url: input.avatarUrl || null,
            is_verified: input.isVerified,
            deleted_at: null,
            updated_at: now,
          })
          .eq('id', existingAuthor.id);
      } else {
        const authorId = crypto.randomUUID();
        const baseSlug = generateSlug(displayName) || 'author';
        await supabase.from('authors').insert({
          id: authorId,
          user_id: savedUser.id,
          display_name: displayName,
          slug: `${baseSlug}-${authorId.slice(0, 6)}`,
          bio: input.bio || null,
          avatar_url: input.avatarUrl || null,
          is_verified: input.isVerified,
          updated_at: now,
        });
      }
    }

    let emailStatus: WelcomeEmailStatus = {
      sent: false,
      provider: 'none',
      message: 'वेलकम ईमेल विकल्प बंद रखा गया था।',
    };

    if (input.sendWelcomeEmail && input.isActive) {
      if (invitedViaSupabase) {
        emailStatus = await dispatchTeamWelcomeEmail({
          supabaseAdmin: supabase,
          fullName: savedUser.full_name,
          email: savedUser.email,
          roleName: roleRow.name || roleRow.slug,
          alreadyInvitedViaSupabase: true,
        });
      } else if (inviteAttemptError && !isEmailProviderConfigured()) {
        emailStatus = {
          sent: false,
          provider: 'supabase-invite',
          needsConfig: true,
          error: inviteAttemptError,
          message: `सदस्य सेव हो गया, लेकिन इनवाइट ईमेल नहीं जा सका (${inviteAttemptError})। तुरंत ईमेल डिलीवरी के लिए Netlify में RESEND_API_KEY या Gmail SMTP जोड़ें।`,
        };
      } else {
        emailStatus = await dispatchTeamWelcomeEmail({
          supabaseAdmin: supabase,
          fullName: savedUser.full_name,
          email: savedUser.email,
          roleName: roleRow.name || roleRow.slug,
          tempPassword: didSetPassword ? passwordToSet : null,
          isResend: Boolean(existingDbUser),
        });
      }
    }

    await createAuditLog({
      userId: admin.id,
      action: 'CREATE_TEAM_MEMBER',
      entityType: 'user',
      entityId: savedUser.id,
      newValues: {
        email: savedUser.email,
        fullName: savedUser.full_name,
        role: roleRow.slug,
        welcomeEmailSent: emailStatus.sent,
        welcomeEmailProvider: emailStatus.provider,
      },
    });

    return NextResponse.json({
      success: true,
      user: savedUser,
      generatedTempPassword: hasCustomPassword || invitedViaSupabase || !didSetPassword ? null : passwordToSet,
      emailStatus,
    });
  } catch (err) {
    return handleApiAuthError(err, 'Failed to add member');
  }
}
