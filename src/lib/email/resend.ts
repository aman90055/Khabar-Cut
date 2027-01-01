export interface SendEmailOptions {
  to?: string;
  subject: string;
  html: string;
  text?: string;
  from?: string;
  replyTo?: string;
}

export interface SendEmailResult {
  success: boolean;
  provider: 'resend' | 'smtp' | 'none';
  skipped?: boolean;
  data?: unknown;
  error?: string;
}

export function escapeHtml(value: string): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function getConfiguredEmailProvider(): 'resend' | 'smtp' | 'none' {
  if (process.env.RESEND_API_KEY?.trim()) return 'resend';
  if (
    process.env.SMTP_HOST?.trim() &&
    process.env.SMTP_USER?.trim() &&
    process.env.SMTP_PASS?.trim()
  ) {
    return 'smtp';
  }
  return 'none';
}

export function isEmailProviderConfigured(): boolean {
  return getConfiguredEmailProvider() !== 'none';
}

function getDefaultFromAddress(provider: 'resend' | 'smtp'): string {
  if (provider === 'resend') {
    return (
      process.env.RESEND_FROM_EMAIL?.trim() ||
      process.env.SMTP_FROM?.trim() ||
      'Khabar Cut Newsroom <newsroom@khabarcut.in>'
    );
  }
  return (
    process.env.SMTP_FROM?.trim() ||
    `Khabar Cut Newsroom <${process.env.SMTP_USER?.trim() || 'khabarcutnews@gmail.com'}>`
  );
}

async function sendViaResend({
  to,
  subject,
  html,
  text,
  from,
  replyTo,
}: Required<Pick<SendEmailOptions, 'to' | 'subject' | 'html'>> & SendEmailOptions): Promise<SendEmailResult> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) {
    return {
      success: false,
      provider: 'none',
      skipped: true,
      error: 'RESEND_API_KEY is not configured',
    };
  }

  const fromAddress = from || getDefaultFromAddress('resend');
  const buildPayload = (sender: string) => ({
    from: sender,
    to: [to],
    subject,
    html,
    ...(text ? { text } : {}),
    ...(replyTo ? { reply_to: replyTo } : {}),
  });

  let res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(buildPayload(fromAddress)),
  });

  let data = (await res.json().catch(() => ({}))) as { message?: string; name?: string; id?: string };

  // Fallback to onboarding@resend.dev if custom domain is not yet verified in Resend
  if (!res.ok && typeof data?.message === 'string' && /domain|verify|verified/i.test(data.message)) {
    res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(buildPayload('Khabar Cut <onboarding@resend.dev>')),
    });
    data = (await res.json().catch(() => ({}))) as { message?: string; name?: string; id?: string };
  }

  if (!res.ok) {
    return {
      success: false,
      provider: 'resend',
      data,
      error: data?.message || `Resend returned HTTP ${res.status}`,
    };
  }

  return { success: true, provider: 'resend', data };
}

async function sendViaSmtp({
  to,
  subject,
  html,
  text,
  from,
  replyTo,
}: Required<Pick<SendEmailOptions, 'to' | 'subject' | 'html'>> & SendEmailOptions): Promise<SendEmailResult> {
  const host = process.env.SMTP_HOST?.trim();
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.trim();
  const port = Number(process.env.SMTP_PORT || '587');

  if (!host || !user || !pass) {
    return {
      success: false,
      provider: 'none',
      skipped: true,
      error: 'SMTP_HOST / SMTP_USER / SMTP_PASS are not configured',
    };
  }

  // Cloudflare Workers cannot open raw SMTP TCP sockets via nodemailer;
  // prefer RESEND_API_KEY (pure HTTP fetch) when deployed on Workers.
  const isWorkersRuntime =
    typeof navigator !== 'undefined' && navigator.userAgent === 'Cloudflare-Workers';
  if (isWorkersRuntime) {
    return {
      success: false,
      provider: 'smtp',
      skipped: true,
      error: 'SMTP TCP sockets are not supported on Cloudflare Workers; set RESEND_API_KEY instead.',
    };
  }

  const nodemailer = (await import('nodemailer')).default;
  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  });

  const info = await transporter.sendMail({
    from: from || getDefaultFromAddress('smtp'),
    to,
    subject,
    html,
    ...(text ? { text } : {}),
    ...(replyTo ? { replyTo } : {}),
  });

  return {
    success: true,
    provider: 'smtp',
    data: { messageId: info.messageId, accepted: info.accepted },
  };
}

export async function sendEmail({
  to = 'khabarcutnews@gmail.com',
  subject,
  html,
  text,
  from,
  replyTo,
}: SendEmailOptions): Promise<SendEmailResult> {
  const provider = getConfiguredEmailProvider();

  if (provider === 'none') {
    return {
      success: false,
      provider: 'none',
      skipped: true,
      error: 'Email provider not configured (add RESEND_API_KEY or SMTP_HOST/SMTP_USER/SMTP_PASS)',
    };
  }

  try {
    if (provider === 'resend') {
      const result = await sendViaResend({ to, subject, html, text, from, replyTo });
      if (!result.success) {
        console.error('[Email][Resend] Failed:', result.error);
      }
      return result;
    }

    const result = await sendViaSmtp({ to, subject, html, text, from, replyTo });
    return result;
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Email dispatch failed';
    console.error(`[Email][${provider}] Error:`, message);
    return { success: false, provider, error: message };
  }
}
