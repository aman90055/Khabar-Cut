import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireStaff, handleApiAuthError } from '@/middleware/rbac';

export const dynamic = 'force-dynamic';

function isVapidConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim() &&
      process.env.VAPID_PRIVATE_KEY?.trim()
  );
}

function parseScheduledAt(raw?: string | null): Date | null {
  if (!raw || !raw.trim()) return null;
  const trimmed = raw.trim();
  // <input type="datetime-local"> emits "YYYY-MM-DDTHH:mm" without timezone — interpret as IST (+05:30)
  const normalized =
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(trimmed)
      ? `${trimmed.length === 16 ? `${trimmed}:00` : trimmed}+05:30`
      : trimmed;
  const d = new Date(normalized);
  if (Number.isNaN(d.getTime())) return null;
  return d;
}

const optionalUrl = z
  .string()
  .trim()
  .optional()
  .nullable()
  .transform((v) => (v && v.length > 0 ? v : undefined))
  .refine((v) => !v || /^https?:\/\//i.test(v), 'Click URL must start with https:// or http://');

const campaignSchema = z.object({
  title: z.string().trim().min(1, 'शीर्षक (Title) आवश्यक है').max(100),
  body: z.string().trim().min(1, 'संदेश (Body) आवश्यक है').max(500),
  iconUrl: optionalUrl,
  imageUrl: optionalUrl,
  clickUrl: optionalUrl,
  targetAudience: z.enum(['all', 'subscribers', 'states']).default('all'),
  targetStates: z.array(z.string()).optional(),
  targetDevices: z.array(z.string()).optional(),
  scheduledAt: z
    .string()
    .trim()
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : undefined)),
});

function formatCampaign(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    title: String(row.title || ''),
    body: String(row.body || ''),
    iconUrl: (row.icon_url as string | null) || undefined,
    imageUrl: (row.image_url as string | null) || undefined,
    clickUrl: (row.click_url as string | null) || undefined,
    targetAudience: String(row.target_audience || 'all'),
    status: String(row.status || 'DRAFT'),
    scheduledAt: (row.scheduled_at as string | null) || undefined,
    sentAt: (row.sent_at as string | null) || undefined,
    totalSent: Number(row.total_sent ?? 0),
    totalDelivered: Number(row.total_delivered ?? 0),
    totalClicked: Number(row.total_clicked ?? 0),
    createdAt: String(row.created_at || new Date().toISOString()),
  };
}

export async function GET(request: NextRequest) {
  try {
    await requireStaff();
    const { searchParams } = new URL(request.url);
    const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || '20', 10) || 20));
    const status = searchParams.get('status');
    const skip = (page - 1) * limit;

    const supabase = createAdminClient();

    let query = supabase
      .from('push_campaigns')
      .select('*', { count: 'exact' })
      .is('deleted_at', null)
      .order('created_at', { ascending: false })
      .range(skip, skip + limit - 1);

    if (status) {
      query = query.eq('status', status.toUpperCase());
    }

    const [campaignRes, subRes, emailSubRes] = await Promise.all([
      query,
      supabase
        .from('push_subscriptions')
        .select('id', { count: 'exact', head: true })
        .eq('is_active', true)
        .is('deleted_at', null),
      supabase
        .from('subscribers')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'active')
        .is('deleted_at', null),
    ]);

    if (campaignRes.error) {
      return NextResponse.json({ success: false, error: campaignRes.error.message }, { status: 500 });
    }

    const campaigns = (campaignRes.data || []).map((row) =>
      formatCampaign(row as Record<string, unknown>)
    );
    const total = campaignRes.count || 0;

    return NextResponse.json({
      success: true,
      data: campaigns,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      totalSubscribers: subRes.count || 0,
      emailSubscribers: emailSubRes.count || 0,
      webPushConfigured: isVapidConfigured(),
    });
  } catch (error) {
    return handleApiAuthError(error, 'Failed to fetch push campaigns');
  }
}

export async function POST(request: NextRequest) {
  try {
    await requireStaff();
    const rawBody = await request.json().catch(() => null);
    const parsed = campaignSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.issues[0]?.message || 'कृपया सभी आवश्यक फ़ील्ड सही भरें',
        },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const scheduledDate = parseScheduledAt(data.scheduledAt);
    if (data.scheduledAt && !scheduledDate) {
      return NextResponse.json(
        { success: false, error: 'अमान्य शेड्यूल तारीख/समय (Invalid Schedule date/time)' },
        { status: 400 }
      );
    }

    const supabase = createAdminClient();
    const now = new Date().toISOString();

    const { data: campaign, error } = await supabase
      .from('push_campaigns')
      .insert({
        id: crypto.randomUUID(),
        title: data.title,
        body: data.body,
        icon_url: data.iconUrl || null,
        image_url: data.imageUrl || null,
        click_url: data.clickUrl || null,
        target_audience: data.targetAudience,
        target_states: data.targetStates || [],
        target_devices: data.targetDevices || [],
        scheduled_at: scheduledDate ? scheduledDate.toISOString() : null,
        status: scheduledDate ? 'SCHEDULED' : 'DRAFT',
        total_sent: 0,
        total_delivered: 0,
        total_clicked: 0,
        created_at: now,
        updated_at: now,
      })
      .select('*')
      .single();

    if (error || !campaign) {
      return NextResponse.json(
        { success: false, error: error?.message || 'Campaign save failed' },
        { status: 500 }
      );
    }

    return NextResponse.json(
      { success: true, data: formatCampaign(campaign as Record<string, unknown>) },
      { status: 201 }
    );
  } catch (error) {
    return handleApiAuthError(error, 'Internal Server Error');
  }
}
