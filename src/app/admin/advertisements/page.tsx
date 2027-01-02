import * as React from 'react';
import Link from 'next/link';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireStaff } from '@/middleware/rbac';
import { getReelAdsConfig } from '@/lib/db/reel-ads';
import {
  Plus,
  MousePointerClick,
  Eye,
  CheckCircle2,
  Film,
} from 'lucide-react';
import { revalidatePath } from 'next/cache';
import { AdminPageHeader, AdminKpiGrid } from '@/components/admin/ui';
import {
  AdvertisementsManager,
  type SerializedWebsiteAd,
} from '@/components/admin/advertisements-manager';

export const dynamic = 'force-dynamic';

interface AdRow {
  id: string;
  title: string;
  type: string;
  position: string;
  image_url: string | null;
  target_url: string | null;
  is_active: boolean;
  start_date: string | null;
  end_date: string | null;
  impressions: number | null;
  clicks: number | null;
}

export default async function AdvertisementsAdminPage() {
  await requireStaff();
  const supabase = createAdminClient();

  const [{ data: rawAds }, reelAdsConfig] = await Promise.all([
    supabase
      .from('advertisements')
      .select('*')
      .is('deleted_at', null)
      .order('created_at', { ascending: false }),
    getReelAdsConfig(),
  ]);

  const serializedAds: SerializedWebsiteAd[] = ((rawAds || []) as AdRow[]).map((ad) => ({
    id: ad.id,
    title: ad.title,
    type: ad.type,
    position: ad.position,
    imageUrl: ad.image_url,
    targetUrl: ad.target_url,
    isActive: ad.is_active,
    startDate: ad.start_date,
    endDate: ad.end_date,
    impressions: ad.impressions || 0,
    clicks: ad.clicks || 0,
  }));

  const adsterraEnabled =
    process.env.NEXT_PUBLIC_ENABLE_ADSTERRA === 'true' &&
    process.env.NEXT_PUBLIC_DISABLE_ADSTERRA !== 'true';
  const adsenseClient =
    process.env.NEXT_PUBLIC_ADSENSE_CLIENT_ID?.trim() || 'ca-pub-4830449684268109';
  const configuredSlots = [
    { label: 'Header', val: process.env.NEXT_PUBLIC_ADSENSE_SLOT_HEADER },
    { label: 'Sidebar', val: process.env.NEXT_PUBLIC_ADSENSE_SLOT_SIDEBAR },
    { label: 'In-Article', val: process.env.NEXT_PUBLIC_ADSENSE_SLOT_IN_ARTICLE },
    { label: 'Multiplex', val: process.env.NEXT_PUBLIC_ADSENSE_SLOT_MULTIPLEX },
  ].filter((s) => Boolean(s.val && s.val.trim().length > 0)).length;

  async function handleToggle(id: string, currentStatus: boolean) {
    'use server';
    await requireStaff();
    const adminClient = createAdminClient();
    await adminClient
      .from('advertisements')
      .update({ is_active: !currentStatus, updated_at: new Date().toISOString() })
      .eq('id', id);
    revalidatePath('/admin/advertisements');
  }

  async function handleDelete(id: string) {
    'use server';
    await requireStaff();
    const adminClient = createAdminClient();
    await adminClient
      .from('advertisements')
      .update({ deleted_at: new Date().toISOString() })
      .eq('id', id);
    revalidatePath('/admin/advertisements');
  }

  const activeCampaigns = serializedAds.filter((a) => a.isActive).length;
  const activeReelAds = reelAdsConfig.ads.filter((a) => a.isActive).length;
  const totalImpressions =
    serializedAds.reduce((sum, a) => sum + a.impressions, 0) +
    reelAdsConfig.ads.reduce((sum, a) => sum + a.impressions, 0);
  const totalClicks =
    serializedAds.reduce((sum, a) => sum + a.clicks, 0) +
    reelAdsConfig.ads.reduce((sum, a) => sum + a.clicks, 0);

  return (
    <div className="space-y-6 pb-8">
      <AdminPageHeader
        kicker="Monetization Desk"
        title="Advertisements & Reel Ads"
        description="रील्स पर विज्ञापन ON/OFF करें, डायरेक्ट 9:16 स्पॉन्सर्ड कैंपेन जोड़ें, और AdSense + Adsterra स्थिति एक जगह प्रबंधित करें।"
        badge={reelAdsConfig.enabled ? 'Reel Ads LIVE' : 'Reel Ads OFF'}
        actions={
          <>
            <Link
              href="/admin/advertisers"
              className="inline-flex items-center gap-1.5 rounded-xl bg-white hover:border-[#D71920] hover:text-[#D71920] border border-slate-200 text-[#171A21] shadow-xs text-xs font-bold px-3.5 py-2.5 transition-colors"
            >
              Advertisers
            </Link>
            <Link
              href="/admin/advertisements/new"
              className="inline-flex items-center gap-2 rounded-xl bg-[#D71920] hover:bg-[#AE1218] text-white text-xs font-extrabold px-4 py-2.5 shadow-sm transition-colors"
            >
              <Plus className="h-4 w-4" />
              New Campaign
            </Link>
          </>
        }
      />

      <AdminKpiGrid
        items={[
          {
            label: 'Reel Ads Status',
            value: reelAdsConfig.enabled ? `ON (${activeReelAds})` : 'OFF',
            tone: reelAdsConfig.enabled ? 'emerald' : 'red',
            icon: Film,
            hint: `हर ${reelAdsConfig.frequency} रील बाद`,
          },
          {
            label: 'Website Campaigns',
            value: activeCampaigns,
            tone: 'navy',
            icon: CheckCircle2,
          },
          {
            label: 'Real Impressions',
            value: totalImpressions,
            tone: 'gold',
            icon: Eye,
            hint: 'Direct + Reel Ads',
          },
          {
            label: 'Real Clicks',
            value: totalClicks,
            tone: 'red',
            icon: MousePointerClick,
            hint: `${configuredSlots}/4 AdSense slots`,
          },
        ]}
      />

      <AdvertisementsManager
        initialReelAds={reelAdsConfig}
        websiteAds={serializedAds}
        adsenseClient={adsenseClient}
        configuredSlots={configuredSlots}
        adsterraEnabled={adsterraEnabled}
        onToggleWebsiteAd={handleToggle}
        onDeleteWebsiteAd={handleDelete}
      />

    </div>
  );
}
