'use server';

import { createClient } from '@/lib/supabase/server';
import { AuthService } from '@/server/services/auth-service';
import { createAuditLog } from '@/middleware/audit';
import { createClient as createAdminClient } from '@supabase/supabase-js';
import { 
  loginSchema, 
  registerSchema, 
  otpSchema, 
  forgotPasswordSchema, 
  resetPasswordSchema,
  changePasswordSchema 
} from './schemas';
import type { 
  LoginInput, 
  RegisterInput, 
  OtpInput, 
  ForgotPasswordInput, 
  ResetPasswordInput,
  ChangePasswordInput 
} from './types';
import { headers } from 'next/headers';
import crypto from 'crypto';

const adminSupabase = createAdminClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export async function signInWithEmail(input: LoginInput) {
  try {
    const validated = loginSchema.parse(input);
    const supabase = await createClient();

    const { data, error } = await supabase.auth.signInWithPassword({
      email: validated.email,
      password: validated.password,
    });

    if (error || !data.user || !data.session) {
      return { success: false, error: error?.message || 'Invalid email or password' };
    }

    const dbUser = await AuthService.handleAuthCallback(data.user);

    let userAgent = 'unknown';
    let ipAddress = '127.0.0.1';
    try {
      const headersList = await headers();
      userAgent = headersList.get('user-agent') || 'unknown';
      ipAddress = headersList.get('x-forwarded-for')?.split(',')[0] || '127.0.0.1';
    } catch (headerError) {
      console.warn('⚠️ Could not extract headers for user login:', headerError);
    }

    // Log session + audit asynchronously in parallel so login responds immediately
    const tokenHash = crypto
      .createHash('sha256')
      .update(data.session.access_token)
      .digest('hex');

    void Promise.allSettled([
      adminSupabase.from('sessions').insert({
        id: crypto.randomUUID(),
        user_id: dbUser.id,
        token_hash: tokenHash,
        expires_at: new Date((data.session.expires_at ?? 0) * 1000).toISOString(),
        ip_address: ipAddress,
        device_info: userAgent ? { userAgent } : {},
        updated_at: new Date().toISOString(),
      }),
      createAuditLog({
        userId: dbUser.id,
        action: 'USER_LOGIN',
        entityType: 'session',
        entityId: dbUser.id,
        newValues: { email: dbUser.email, ipAddress },
      }),
    ]);

    return { success: true, user: dbUser };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : 'An unexpected error occurred' };
  }
}

export async function signUp(input: RegisterInput) {
  try {
    const validated = registerSchema.parse(input);
    const supabase = await createClient();

    const { data, error } = await supabase.auth.signUp({
      email: validated.email,
      password: validated.password,
      options: {
        data: {
          full_name: validated.fullName,
        },
      },
    });

    if (error || !data.user) {
      return { success: false, error: error?.message || 'Registration failed' };
    }

    const dbUser = await AuthService.handleAuthCallback(data.user);

    try {
      await createAuditLog({
        userId: dbUser.id,
        action: 'USER_REGISTER',
        entityType: 'user',
        entityId: dbUser.id,
        newValues: { email: dbUser.email },
      });
    } catch (auditError) {
      console.warn('⚠️ Failed to create audit log for user registration:', auditError);
    }

    return { success: true, user: dbUser };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : 'An unexpected error occurred' };
  }
}

export async function signInWithOtp(input: ForgotPasswordInput) {
  try {
    const validated = forgotPasswordSchema.parse(input);
    const supabase = await createClient();

    const { error } = await supabase.auth.signInWithOtp({
      email: validated.email,
      options: {
        shouldCreateUser: true,
        emailRedirectTo: `${process.env.NEXT_PUBLIC_APP_URL || 'https://khabarcut.in'}/auth/callback`,
      },
    });

    if (error) {
      return { success: false, error: error.message };
    }

    return { success: true };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : 'An unexpected error occurred' };
  }
}

export async function verifyOtp(input: OtpInput) {
  const validated = otpSchema.parse(input);
  const supabase = await createClient();

  const { data, error } = await supabase.auth.verifyOtp({
    email: validated.email,
    token: validated.otp,
    type: 'email',
  });

  if (error || !data.user) {
    throw new Error(error?.message || 'OTP verification failed');
  }

  const dbUser = await AuthService.handleAuthCallback(data.user);

  return { success: true, user: dbUser };
}

export async function signOut() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (user) {
    const { data: dbUser } = await adminSupabase
      .from('users')
      .select('id')
      .eq('auth_id', user.id)
      .maybeSingle();

    if (dbUser) {
      await adminSupabase
        .from('sessions')
        .update({ deleted_at: new Date().toISOString() })
        .eq('user_id', dbUser.id)
        .is('deleted_at', null);

      await createAuditLog({
        userId: dbUser.id,
        action: 'USER_LOGOUT',
        entityType: 'user',
        entityId: dbUser.id,
      });
    }
  }

  await supabase.auth.signOut();
  return { success: true };
}

export async function forgotPassword(input: ForgotPasswordInput) {
  const validated = forgotPasswordSchema.parse(input);
  const supabase = await createClient();

  const appUrl = (process.env.NEXT_PUBLIC_APP_URL || 'https://khabarcut.in').replace(/\/+$/, '');
  const { error } = await supabase.auth.resetPasswordForEmail(validated.email, {
    redirectTo: `${appUrl}/auth/reset-password`,
  });

  if (error) {
    throw new Error(error.message);
  }

  return { success: true };
}

export async function resetPassword(input: ResetPasswordInput) {
  const validated = resetPasswordSchema.parse(input);
  const supabase = await createClient();

  const { error } = await supabase.auth.updateUser({
    password: validated.password,
  });

  if (error) {
    throw new Error(error.message);
  }

  return { success: true };
}

export async function changePassword(input: ChangePasswordInput) {
  const validated = changePasswordSchema.parse(input);
  const supabase = await createClient();

  const { error } = await supabase.auth.updateUser({
    password: validated.newPassword,
  });

  if (error) {
    throw new Error(error.message);
  }

  return { success: true };
}
