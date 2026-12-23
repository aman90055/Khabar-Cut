import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireStaff, handleApiAuthError } from '@/middleware/rbac';
import { escapeHtml, getConfiguredEmailProvider, sendEmail } from '@/lib/email/resend';

export const dynamic = 'force-dynamic';

const broadcastSchema = z.object({
  subject: z.string().trim().min(3, 'Subject कम से कम 3 अक्षरों का होना चाहिए').max(180),
  content: z.string().trim().min(10, 'Message कम से कम 10 अक्षरों का होना चाहिए').max(8000),
  mode: z.enum(['test', 'all']).default('test'),
});

function buildNewsletterHtml(subject: string, content: string): string {
  const safeSubject = escapeHtml(subject);
  const safeParagraphs = content
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map(
      (p) =>
        `<p style="margin:0 0 14px 0;font-size:15px;line-height:1.7;color:#171A21;">${escapeHtml(p).replace(/\n/g, '<br/>')}</p>`
    )
    .join('');

  return `<!DOCTYPE html>
<html lang="hi">
<body style="margin:0;padding:24px;background:#F7F8FA;font-family:Inter,Arial,sans-serif;">
  <div style="max-width:600px;margin:0 auto;background:#FFFFFF;border:1px solid #E2E6ED;border-radius:16px;overflow:hidden;">
    <div style="background:#101A2C;padding:20px 24px;border-bottom:4px solid #D71920;">
      <div style="font-size:20px;font-weight:900;color:#FFFFFF;letter-spacing:-0.02em;">KHABAR <span style="color:#D71920;">CUT</span></div>
      <div style="font-size:10px;font-weight:800;color:#DEC285;letter-spacing:0.2em;margin-top:4px;">FAST • FACTUAL • FEARLESS</div>
    </div>
    <div style="padding:28px 24px;">
      <h1 style="margin:0 0 16px 0;font-size:20px;font-weight:800;color:#101A2C;line-height:1.35;">${safeSubject}</h1>
      ${safeParagraphs}
      <div style="margin-top:24px;">
        <a href="https://khabarcut.in" style="display:inline-block;background:#D71920;color:#FFFFFF;text-decoration:none;font-size:13px;font-weight:800;padding:10px 20px;border-radius:10px;">Khabar Cut पर ताज़ा खबरें पढ़ें</a>
      </div>
    </div>
    <div style="background:#F7F8FA;padding:14px 24px;border-top:1px solid #E2E6ED;font-size:11px;color:#727B89;text-align:center;">
      यह ईमेल Khabar Cut Newsroom (<a href="https://khabarcut.in" style="color:#101A2C;">khabarcut.in</a>) के सब्सक्राइबर्स के लिए भेजा गया है।
    </div>
  </div>
</body>
</html>`;
}

export async function POST(request: NextRequest) {
  try {
    const staffUser = await requireStaff();
    const provider = getConfiguredEmailProvider();
    if (provider === 'none') {
      return NextResponse.json(
        {
          success: false,
          error: 'Email provider configure नहीं है (RESEND_API_KEY या SMTP_* जोड़ें)।',
        },
        { status: 503 }
      );
    }

    const body = await request.json();
    const parsed = broadcastSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0]?.message || 'Invalid broadcast payload' },
        { status: 400 }
      );
    }

    const { subject, content, mode } = parsed.data;
    const html = buildNewsletterHtml(subject, content);

    let recipients: string[] = [];
    if (mode === 'test') {
      if (!staffUser.email) {
        return NextResponse.json({ success: false, error: 'Admin email not found' }, { status: 400 });
      }
      recipients = [staffUser.email];
    } else {
      const supabase = createAdminClient();
      const { data: rows, error } = await supabase
        .from('subscribers')
        .select('email')
        .is('deleted_at', null)
        .eq('status', 'ACTIVE')
        .limit(50);

      if (error) {
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
      }
      recipients = Array.from(
        new Set(
          (rows || [])
            .map((r) => String(r.email || '').trim().toLowerCase())
            .filter((e) => e.includes('@'))
        )
      );
    }

    if (recipients.length === 0) {
      return NextResponse.json(
        { success: false, error: 'कोई सक्रिय सब्सक्राइबर नहीं मिला।' },
        { status: 400 }
      );
    }

    let sent = 0;
    let failed = 0;
    for (const to of recipients) {
      const result = await sendEmail({
        to,
        subject,
        html,
        text: `${subject}\n\n${content}\n\n— Khabar Cut (https://khabarcut.in)`,
      });
      if (result.success) sent += 1;
      else failed += 1;
    }

    return NextResponse.json({
      success: sent > 0,
      provider,
      mode,
      totalTargeted: recipients.length,
      sent,
      failed,
    });
  } catch (err) {
    return handleApiAuthError(err, 'Failed to send newsletter broadcast');
  }
}
