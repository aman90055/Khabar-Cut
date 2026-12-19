import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createAdminClient } from '@/lib/supabase/admin';
import { escapeHtml, sendEmail } from '@/lib/email/resend';
import { RateLimiter } from '@/lib/rate-limiter';

const contactSchema = z.object({
  name: z.string().trim().min(2, 'Valid name required').max(120),
  email: z.string().trim().toLowerCase().email('Valid email required').max(160),
  subject: z.string().trim().max(180).optional(),
  message: z.string().trim().min(5, 'Message is too short').max(5000),
});

const contactLimiter = new RateLimiter({
  maxTokens: 5,
  refillRate: 1,
  refillIntervalMs: 60000,
});

export async function POST(request: NextRequest) {
  try {
    const ip =
      request.headers.get('cf-connecting-ip') ||
      request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
      request.headers.get('x-real-ip') ||
      '127.0.0.1';

    const rate = contactLimiter.consume(`contact:${ip}`);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: 'कृपया थोड़ी देर बाद दोबारा प्रयास करें।' },
        { status: 429, headers: { 'Retry-After': String(rate.retryAfter || 60) } }
      );
    }

    const rawBody = await request.json().catch(() => null);
    const parsed = contactSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Name, email and message are required' },
        { status: 400 }
      );
    }

    const { name, email, subject, message } = parsed.data;
    const supabase = createAdminClient();
    const now = new Date().toISOString();

    await supabase.from('leads').insert({
      id: crypto.randomUUID(),
      name,
      email,
      notes: `Subject: ${subject || 'General Inquiry'}\n\n${message}`,
      source: 'WEBSITE',
      status: 'NEW',
      updated_at: now,
    });

    const safeName = escapeHtml(name);
    const safeEmail = escapeHtml(email);
    const safeSubject = escapeHtml(subject || 'General Inquiry');
    const safeMessage = escapeHtml(message);

    // Send HTML-escaped email notification to newsroom
    await sendEmail({
      to: 'khabarcutnews@gmail.com',
      replyTo: email,
      subject: `[Khabar Cut Inquiry] ${subject || 'New Contact Form Message'} from ${name}`,
      html: `
        <div style="font-family: Arial, sans-serif; padding: 24px; background-color: #f9fafb; color: #111827;">
          <div style="max-width: 600px; margin: 0 auto; background: white; border-radius: 16px; padding: 32px; border: 1px solid #e5e7eb;">
            <div style="border-bottom: 3px solid #D71920; padding-bottom: 16px; margin-bottom: 24px;">
              <h2 style="color: #D71920; margin: 0; font-size: 20px;">Khabar Cut — New Website Inquiry</h2>
            </div>
            <p style="font-size: 14px; line-height: 1.6; margin-bottom: 16px;">
              You have received a new inquiry directly from the <strong>Khabar Cut</strong> website contact form.
            </p>
            <table style="width: 100%; border-collapse: collapse; margin-bottom: 24px; font-size: 14px;">
              <tr>
                <td style="padding: 10px; border-bottom: 1px solid #f3f4f6; font-weight: bold; width: 120px;">Sender Name:</td>
                <td style="padding: 10px; border-bottom: 1px solid #f3f4f6;">${safeName}</td>
              </tr>
              <tr>
                <td style="padding: 10px; border-bottom: 1px solid #f3f4f6; font-weight: bold;">Sender Email:</td>
                <td style="padding: 10px; border-bottom: 1px solid #f3f4f6;"><a href="mailto:${safeEmail}" style="color: #101A2C;">${safeEmail}</a></td>
              </tr>
              <tr>
                <td style="padding: 10px; border-bottom: 1px solid #f3f4f6; font-weight: bold;">Subject:</td>
                <td style="padding: 10px; border-bottom: 1px solid #f3f4f6;">${safeSubject}</td>
              </tr>
            </table>
            <div style="background-color: #f3f4f6; border-left: 4px solid #101A2C; padding: 16px; border-radius: 8px; font-size: 14px; line-height: 1.6; white-space: pre-wrap;">
              <strong>Message Body:</strong><br><br>${safeMessage}
            </div>
            <div style="margin-top: 32px; padding-top: 16px; border-top: 1px solid #e5e7eb; font-size: 12px; color: #6b7280; text-align: center;">
              Khabar Cut Digital Media &bull; khabarcut.in
            </div>
          </div>
        </div>
      `,
    }).catch(() => {});

    return NextResponse.json({ success: true, message: 'Message sent successfully!' });
  } catch (err: unknown) {
    console.error('Contact form route error:', err instanceof Error ? err.message : 'Unknown error');
    return NextResponse.json({ error: 'Failed to send message' }, { status: 500 });
  }
}
