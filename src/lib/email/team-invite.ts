import { createClient } from '@supabase/supabase-js';
import type { SupabaseClient } from '@supabase/supabase-js';
import { getConfiguredEmailProvider, sendEmail } from '@/lib/email/resend';
import { buildTeamWelcomeEmail } from '@/lib/email/templates';

export interface WelcomeEmailStatus {
  sent: boolean;
  provider: 'resend' | 'smtp' | 'supabase-invite' | 'supabase-recovery' | 'none';
  message: string;
  error?: string;
  needsConfig?: boolean;
}

export function getPublicSiteOrigin(): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/+$/, '');
  if (
    configured &&
    /^https:\/\//i.test(configured) &&
    !/vercel\.app$/i.test(configured) &&
    !/localhost/i.test(configured)
  ) {
    return configured;
  }
  return 'https://khabarcut.in';
}

export async function dispatchTeamWelcomeEmail(opts: {
  supabaseAdmin: SupabaseClient;
  fullName: string;
  email: string;
  roleName: string;
  tempPassword?: string | null;
  isResend?: boolean;
  alreadyInvitedViaSupabase?: boolean;
}): Promise<WelcomeEmailStatus> {
  const baseUrl = getPublicSiteOrigin();
  const loginUrl = `${baseUrl}/login`;
  const adminUrl = `${baseUrl}/admin`;
  const setPasswordRedirect = `${baseUrl}/set-password`;

  if (opts.alreadyInvitedViaSupabase) {
    return {
      sent: true,
      provider: 'supabase-invite',
      message: `${opts.email} पर Supabase Auth इनवाइट ईमेल भेज दिया गया है।`,
    };
  }

  const configuredProvider = getConfiguredEmailProvider();

  // Path 1: Branded HTML welcome email via Resend or SMTP
  if (configuredProvider !== 'none') {
    let setPasswordUrl: string | null = null;

    if (!opts.tempPassword) {
      const { data: linkData } = await opts.supabaseAdmin.auth.admin.generateLink({
        type: 'recovery',
        email: opts.email,
        options: { redirectTo: setPasswordRedirect },
      });
      setPasswordUrl = linkData?.properties?.action_link || null;
    }

    const emailContent = buildTeamWelcomeEmail({
      fullName: opts.fullName,
      email: opts.email,
      roleName: opts.roleName,
      loginUrl,
      adminUrl,
      tempPassword: opts.tempPassword || null,
      setPasswordUrl,
      isResend: opts.isResend,
    });

    const result = await sendEmail({
      to: opts.email,
      subject: emailContent.subject,
      html: emailContent.html,
      text: emailContent.text,
    });

    if (result.success) {
      return {
        sent: true,
        provider: configuredProvider,
        message: `${opts.email} पर वेलकम और लॉगिन ईमेल सफलतापूर्वक भेजा गया (${configuredProvider === 'resend' ? 'Resend' : 'SMTP'})।`,
      };
    }

    return {
      sent: false,
      provider: configuredProvider,
      error: result.error || 'Email delivery failed',
      message: `सदस्य सेव हो गया, लेकिन ईमेल नहीं भेजा जा सका: ${result.error || 'Unknown error'}`,
    };
  }

  // Path 2: Automatic fallback via Supabase Auth built-in recovery/setup email
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

  if (!supabaseUrl || !anonKey) {
    return {
      sent: false,
      provider: 'none',
      needsConfig: true,
      error: 'No email provider configured',
      message:
        'सदस्य सेव हो गया, लेकिन ईमेल भेजने के लिए Netlify में RESEND_API_KEY या SMTP_HOST/SMTP_USER/SMTP_PASS जोड़ें।',
    };
  }

  try {
    const publicClient = createClient(supabaseUrl, anonKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const { error } = await publicClient.auth.resetPasswordForEmail(opts.email, {
      redirectTo: setPasswordRedirect,
    });

    if (error) {
      return {
        sent: false,
        provider: 'supabase-recovery',
        needsConfig: true,
        error: error.message,
        message: `सदस्य सेव हो गया, पर Supabase डिफ़ॉल्ट ईमेल नहीं जा सका (${error.message})। विश्वसनीय ईमेल के लिए Netlify में RESEND_API_KEY या Gmail SMTP जोड़ें।`,
      };
    }

    return {
      sent: true,
      provider: 'supabase-recovery',
      message: `${opts.email} पर पासवर्ड सेट/लॉगिन ईमेल भेज दिया गया है (Supabase Auth)।`,
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Supabase mailer error';
    return {
      sent: false,
      provider: 'supabase-recovery',
      needsConfig: true,
      error: msg,
      message: `सदस्य सेव हो गया, पर ईमेल भेजते समय त्रुटि आई: ${msg}`,
    };
  }
}
