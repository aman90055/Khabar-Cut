import { NextRequest, NextResponse } from 'next/server';
import { sendNotification, setVapidDetails } from 'web-push';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireStaff, handleApiAuthError } from '@/middleware/rbac';

export const dynamic = 'force-dynamic';

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireStaff();
    const { id } = await params;

    const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim();
    const privateKey = process.env.VAPID_PRIVATE_KEY?.trim();
    const subject = process.env.VAPID_SUBJECT?.trim() || 'mailto:khabarcutnews@gmail.com';

    if (!publicKey || !privateKey) {
      return NextResponse.json(
        {
          success: false,
          error: 'Web Push VAPID keys कॉन्फ़िगर नहीं हैं (NEXT_PUBLIC_VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY)।',
        },
        { status: 503 }
      );
    }

    const supabase = createAdminClient();
    const { data: campaign, error: fetchErr } = await supabase
      .from('push_campaigns')
      .select('*')
      .eq('id', id)
      .is('deleted_at', null)
      .maybeSingle();

    if (fetchErr || !campaign) {
      return NextResponse.json({ success: false, error: 'Campaign not found' }, { status: 404 });
    }

    let subQuery = supabase
      .from('push_subscriptions')
      .select('id, endpoint, p256dh, auth, user_id, state')
      .eq('is_active', true)
      .is('deleted_at', null);

    if (campaign.target_audience === 'subscribers') {
      subQuery = subQuery.not('user_id', 'is', null);
    }

    const { data: subs, error: subErr } = await subQuery.limit(5000);
    if (subErr) {
      return NextResponse.json({ success: false, error: subErr.message }, { status: 500 });
    }

    const targets = subs || [];
    if (targets.length === 0) {
      return NextResponse.json(
        {
          success: false,
          error:
            'अभी 0 सक्रिय Push Subscribers हैं। पहले वेबसाइट के हेडर में 🔔 Bell आइकन दबाकर Notifications चालू करें।',
        },
        { status: 400 }
      );
    }

    setVapidDetails(subject, publicKey, privateKey);

    const payload = JSON.stringify({
      title: campaign.title,
      body: campaign.body,
      url: campaign.click_url || 'https://khabarcut.in/',
      icon: campaign.icon_url || '/icons/icon-192.png',
      image: campaign.image_url || undefined,
      tag: `kc-campaign-${campaign.id}`,
    });

    let delivered = 0;
    let failed = 0;
    const staleIds: string[] = [];

    const results = await Promise.allSettled(
      targets.map(async (sub) => {
        try {
          await sendNotification(
            {
              endpoint: sub.endpoint,
              keys: {
                p256dh: sub.p256dh,
                auth: sub.auth,
              },
            },
            payload,
            { TTL: 86400 }
          );
          return 'ok';
        } catch (err: unknown) {
          const statusCode =
            typeof err === 'object' && err !== null && 'statusCode' in err
              ? Number((err as { statusCode?: number }).statusCode)
              : 0;
          if (statusCode === 404 || statusCode === 410) {
            staleIds.push(sub.id);
          }
          throw err;
        }
      })
    );

    for (const r of results) {
      if (r.status === 'fulfilled') delivered++;
      else failed++;
    }

    const now = new Date().toISOString();
    if (staleIds.length > 0) {
      await supabase
        .from('push_subscriptions')
        .update({ is_active: false, updated_at: now })
        .in('id', staleIds);
    }

    const finalStatus = delivered > 0 ? 'SENT' : 'FAILED';
    await supabase
      .from('push_campaigns')
      .update({
        status: finalStatus,
        sent_at: now,
        total_sent: targets.length,
        total_delivered: delivered,
        updated_at: now,
      })
      .eq('id', id);

    return NextResponse.json({
      success: delivered > 0,
      status: finalStatus,
      totalSent: targets.length,
      totalDelivered: delivered,
      failed,
      removedExpired: staleIds.length,
      message:
        delivered > 0
          ? `${delivered}/${targets.length} डिवाइस पर Push Notification सफलतापूर्वक भेजा गया!`
          : 'किसी भी डिवाइस पर नोटिफिकेशन डिलीवर नहीं हो सका।',
    });
  } catch (err) {
    return handleApiAuthError(err, 'Failed to send push campaign');
  }
}
