import * as React from 'react';
import Link from 'next/link';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireStaff } from '@/middleware/rbac';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Megaphone, Plus, Trash2, Power, ShieldCheck, Radio, ExternalLink, MousePointerClick, Eye, CheckCircle2 } from 'lucide-react';
import { format } from 'date-fns';
import { revalidatePath } from 'next/cache';
import { AdminPageHeader, AdminKpiGrid } from '@/components/admin/ui';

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

  const { data: rawAds } = await supabase
    .from('advertisements')
    .select('*')
    .is('deleted_at', null)
    .order('created_at', { ascending: false });

  const serializedAds = ((rawAds || []) as AdRow[]).map((ad) => ({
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

  const adsterraEnabled = process.env.NEXT_PUBLIC_DISABLE_ADSTERRA !== 'true';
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
  const totalImpressions = serializedAds.reduce((sum, a) => sum + a.impressions, 0);
  const totalClicks = serializedAds.reduce((sum, a) => sum + a.clicks, 0);

  return (
    <div className="space-y-6 pb-8">
      <AdminPageHeader
        kicker="Monetization Desk"
        title="Advertisements & Monetization"
        description="लाइव विज्ञापन नेटवर्क स्थिति (AdSense + Adsterra) और डायरेक्ट स्पॉन्सर्ड कैंपेन प्रबंधन।"
        badge={`${serializedAds.length} Campaigns`}
        actions={
          <>
            <Link
              href="/admin/advertisers"
              className="inline-flex items-center gap-1.5 rounded-xl bg-white hover:border-[#D71920] hover:text-[#D71920] border border-slate-200 text-[#171A21] shadow-sm text-xs font-bold px-3.5 py-2.5 transition-colors"
            >
              Advertisers
            </Link>
            <Link
              href="/admin/advertisements/new"
              className="inline-flex items-center gap-2 rounded-xl bg-[#D71920] hover:bg-[#AE1218] text-white text-xs font-extrabold px-4 py-2.5 shadow-md transition-colors"
            >
              <Plus className="h-4 w-4" />
              New Campaign
            </Link>
          </>
        }
      />

      <AdminKpiGrid
        items={[
          { label: 'Active Campaigns', value: activeCampaigns, tone: 'emerald', icon: CheckCircle2 },
          { label: 'AdSense Slots', value: `${configuredSlots}/4`, tone: 'gold', icon: ShieldCheck },
          { label: 'DB Impressions', value: totalImpressions, tone: 'navy', icon: Eye, hint: 'Direct campaigns only' },
          { label: 'DB Clicks', value: totalClicks, tone: 'red', icon: MousePointerClick, hint: 'Direct campaigns only' },
        ]}
      />

      {/* Live Network Status (real env status — zero simulated revenue) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card className="border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950">
          <CardContent className="p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-[#101A2C] dark:text-[#C8A45D]" />
                <h2 className="text-sm font-black text-zinc-900 dark:text-zinc-50">
                  Google AdSense
                </h2>
              </div>
              <Badge className="bg-blue-500/10 text-blue-700 dark:text-blue-400 border-none text-[10px] font-bold">
                {configuredSlots > 0 ? `${configuredSlots}/4 Slots Active` : 'Auto / Ready'}
              </Badge>
            </div>
            <p className="text-xs text-zinc-600 dark:text-zinc-400">
              Publisher ID:{' '}
              <span className="font-mono font-semibold text-zinc-900 dark:text-zinc-200">
                {adsenseClient}
              </span>
            </p>
            <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold">
              <Link
                href="/ads.txt"
                target="_blank"
                className="inline-flex items-center gap-1 text-[#D71920] hover:underline"
              >
                /ads.txt देखें <ExternalLink className="w-3 h-3" />
              </Link>
              <span className="text-zinc-400">•</span>
              <span className="text-zinc-500">
                रिवेन्यू रिपोर्ट: Google AdSense Dashboard
              </span>
            </div>
          </CardContent>
        </Card>

        <Card className="border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950">
          <CardContent className="p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Radio className="w-5 h-5 text-[#D71920]" />
                <h2 className="text-sm font-black text-zinc-900 dark:text-zinc-50">
                  Adsterra Fallback Units
                </h2>
              </div>
              <Badge
                className={`border-none text-[10px] font-bold ${
                  adsterraEnabled
                    ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                    : 'bg-zinc-200 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400'
                }`}
              >
                {adsterraEnabled ? 'ON (Active)' : 'OFF (Disabled)'}
              </Badge>
            </div>
            <p className="text-xs text-zinc-600 dark:text-zinc-400">
              Units: <span className="font-mono">320×50</span>,{' '}
              <span className="font-mono">300×250</span>,{' '}
              <span className="font-mono">728×90</span>, Native{' '}
              <span className="font-mono">4:1</span>
            </p>
            <p className="text-[11px] text-zinc-500">
              बंद करने के लिए Vercel env में{' '}
              <code className="font-mono text-[10px]">NEXT_PUBLIC_DISABLE_ADSTERRA=true</code>{' '}
              सेट करें।
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="rounded-xl border border-amber-200 dark:border-amber-900/40 bg-amber-50/70 dark:bg-amber-950/20 px-4 py-3 text-xs text-amber-900 dark:text-amber-200">
        थर्ड-पार्टी विज्ञापनों के वास्तविक impressions और कमाई Google AdSense / Adsterra डैशबोर्ड से आते हैं। यहाँ नीचे केवल डायरेक्ट डेटाबेस कैंपेन के असली impressions व clicks दिखते हैं — कोई नकली या अनुमानित संख्या नहीं।
      </div>

      {/* Grid of direct campaigns */}
      {serializedAds.length === 0 ? (
        <div className="text-center py-14 border border-dashed rounded-2xl bg-zinc-50/50 dark:bg-zinc-900/10 dark:border-zinc-800">
          <Megaphone className="h-11 w-11 text-zinc-300 dark:text-zinc-700 mx-auto" />
          <h3 className="text-base font-bold mt-4 text-zinc-900 dark:text-zinc-50">
            अभी कोई डायरेक्ट कैंपेन नहीं है
          </h3>
          <p className="text-xs text-zinc-500 mt-1">
            स्पॉन्सर्ड बैनर या लोकल विज्ञापनदाता जोड़ने के लिए &ldquo;New Campaign&rdquo; चुनें।
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {serializedAds.map((ad) => {
            const ctr =
              ad.impressions > 0
                ? ((Number(ad.clicks) / Number(ad.impressions)) * 100).toFixed(2)
                : '0.00';
            return (
              <Card
                key={ad.id}
                className="border border-zinc-200 dark:border-zinc-800 relative bg-white dark:bg-zinc-950 flex flex-col justify-between"
              >
                <CardContent className="p-6 space-y-4">
                  <div className="flex justify-between items-start gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-50 leading-snug">
                        {ad.title}
                      </h3>
                      <p className="text-xs text-zinc-400 mt-0.5">
                        Slot: <span className="font-bold">{ad.position}</span> · Sponsored
                      </p>
                    </div>
                    <Badge
                      className={`border-none font-bold uppercase text-[9px] shrink-0 ${
                        ad.isActive
                          ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                          : 'bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400'
                      }`}
                    >
                      {ad.isActive ? 'Active' : 'Paused'}
                    </Badge>
                  </div>

                  {ad.imageUrl && (
                    <div className="aspect-[4/1] rounded-lg overflow-hidden bg-zinc-100 dark:bg-zinc-900 border">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={ad.imageUrl}
                        alt={ad.title}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}

                  <div className="grid grid-cols-3 gap-2 py-2 border-y border-zinc-100 dark:border-zinc-800 text-center">
                    <div>
                      <span className="text-[10px] text-zinc-400 font-bold block uppercase">
                        Views
                      </span>
                      <span className="text-xs font-black text-zinc-800 dark:text-zinc-200 tabular-nums">
                        {Number(ad.impressions).toLocaleString('en-IN')}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] text-zinc-400 font-bold block uppercase">
                        Clicks
                      </span>
                      <span className="text-xs font-black text-zinc-800 dark:text-zinc-200 tabular-nums">
                        {Number(ad.clicks).toLocaleString('en-IN')}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] text-zinc-400 font-bold block uppercase">
                        CTR
                      </span>
                      <span className="text-xs font-black text-emerald-600 dark:text-emerald-400 tabular-nums">
                        {ctr}%
                      </span>
                    </div>
                  </div>

                  <div className="flex justify-between items-center pt-2">
                    <span className="text-[10px] text-zinc-400">
                      {ad.startDate ? format(new Date(ad.startDate), 'dd/MM/yy') : ''} -{' '}
                      {ad.endDate ? format(new Date(ad.endDate), 'dd/MM/yy') : 'Ongoing'}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <form action={handleToggle.bind(null, ad.id, ad.isActive)}>
                        <Button
                          variant="outline"
                          size="sm"
                          type="submit"
                          className="font-semibold text-xs h-8 gap-1.5"
                        >
                          <Power className="h-3.5 w-3.5" />
                          {ad.isActive ? 'Pause' : 'Resume'}
                        </Button>
                      </form>
                      <form action={handleDelete.bind(null, ad.id)}>
                        <Button
                          variant="ghost"
                          size="sm"
                          type="submit"
                          className="h-8 text-red-500 hover:text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </form>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
