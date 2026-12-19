import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createAdminClient } from '@/lib/supabase/admin';
import { escapeHtml, sendEmail } from '@/lib/email/resend';
import { RateLimiter } from '@/lib/rate-limiter';

const newsletterSchema = z.object({
  email: z.string().trim().toLowerCase().email('Valid email required').max(160),
  name: z.string().trim().max(100).optional(),
});

const newsletterLimiter = new RateLimiter({
  maxTokens: 10,
  refillRate: 2,
  refillIntervalMs: 60000,
});

export async function POST(request: NextRequest) {
  try {
    const ip =
      request.headers.get('cf-connecting-ip') ||
      request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
      request.headers.get('x-real-ip') ||
      '127.0.0.1';

    const rate = newsletterLimiter.consume(`nl:${ip}`);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: 'कृपया थोड़ी देर बाद दोबारा प्रयास करें।' },
        { status: 429, headers: { 'Retry-After': String(rate.retryAfter || 60) } }
      );
    }

    const rawBody = await request.json().catch(() => null);
    const parsed = newsletterSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Valid email required' }, { status: 400 });
    }

    const cleanEmail = parsed.data.email;
    const cleanName = parsed.data.name || null;
    const supabase = createAdminClient();

    const { data: existing } = await supabase
      .from('subscribers')
      .select('id, status')
      .eq('email', cleanEmail)
      .maybeSingle();

    if (existing) {
      if (existing.status === 'active') {
        return NextResponse.json({ message: 'Already subscribed', already: true });
      }
      await supabase
        .from('subscribers')
        .update({
          status: 'active',
          name: cleanName,
          updated_at: new Date().toISOString(),
        })
        .eq('id', existing.id);
    } else {
      const { error } = await supabase.from('subscribers').insert({
        id: crypto.randomUUID(),
        email: cleanEmail,
        name: cleanName,
        status: 'active',
        source: 'website',
        updated_at: new Date().toISOString(),
      });

      if (error) {
        console.error('Subscriber insert error:', error);
        return NextResponse.json({ error: error.message }, { status: 500 });
      }
    }

    const safeEmail = escapeHtml(cleanEmail);
    const safeName = cleanName ? escapeHtml(cleanName) : '';

    await sendEmail({
      to: 'khabarcutnews@gmail.com',
      subject: `[New Subscriber Alert] ${cleanEmail} subscribed to Khabar Cut`,
      html: `
        <div style="font-family: Arial, sans-serif; padding: 20px; background-color: #f9fafb;">
          <div style="max-width: 500px; margin: 0 auto; background: white; border-radius: 12px; padding: 24px; border: 1px solid #e5e7eb;">
            <h3 style="color: #D71920; margin-top: 0;">New Newsletter Subscriber</h3>
            <p>A new user has subscribed to <strong>Khabar Cut Newsletters</strong>:</p>
            <p style="background: #f3f4f6; padding: 12px; border-radius: 8px; font-weight: bold; color: #111827;">
              ${safeEmail}${safeName ? ` (${safeName})` : ''}
            </p>
          </div>
        </div>
      `,
    }).catch(() => {});

    return NextResponse.json({ success: true, message: 'Subscribed successfully!' });
  } catch (err: unknown) {
    console.error('Newsletter error:', err instanceof Error ? err.message : 'Unknown error');
    return NextResponse.json({ error: 'Subscription failed' }, { status: 500 });
  }
}
