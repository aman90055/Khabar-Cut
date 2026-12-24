import * as React from 'react';
import Link from 'next/link';
import { Tv, Radio, Film, ExternalLink, Info } from 'lucide-react';
import { requireSuperAdmin } from '@/middleware/rbac';
import { createAdminClient } from '@/lib/supabase/admin';
import { AdminPageHeader, AdminKpiGrid, AdminEmptyState } from '@/components/admin/ui';

export const dynamic = 'force-dynamic';

export default async function TvStreamsAdminPage() {
  await requireSuperAdmin();
  const supabase = createAdminClient();

  const [reelsCountRes, liveBlogsCountRes, activeBlogsRes] = await Promise.all([
    supabase.from('videos').select('id', { count: 'exact', head: true }).is('deleted_at', null),
    supabase.from('live_blogs').select('id', { count: 'exact', head: true }).is('deleted_at', null),
    supabase
      .from('live_blogs')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'ACTIVE')
      .is('deleted_at', null),
  ]);

  return (
    <div className="space-y-6 pb-10">
      <AdminPageHeader
        kicker="Broadcast Desk"
        title="Live TV & EPG"
        description="लाइव ब्रॉडकास्ट और वीडियो फ़ीड स्थिति — कोई भी simulated viewer count या dummy channel नहीं दिखाया जाता।"
        badge="Standby"
        actions={
          <Link
            href="/live"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white text-xs font-bold px-3.5 py-2.5"
          >
            <ExternalLink className="w-3.5 h-3.5 text-[#DEC285]" /> Open /live
          </Link>
        }
      />

      <AdminKpiGrid
        columns={3}
        items={[
          { label: 'Active Live Streams', value: 0, tone: 'slate', icon: Tv, hint: 'No HLS feed connected' },
          { label: 'Active Live Blogs', value: activeBlogsRes.count ?? 0, tone: 'red', icon: Radio, href: '/admin/live-blogs' },
          { label: 'Published Reels', value: reelsCountRes.count ?? 0, tone: 'gold', icon: Film, href: '/admin/reels' },
        ]}
      />

      <div className="rounded-2xl border border-amber-200 dark:border-amber-500/30 bg-amber-50/70 dark:bg-amber-950/20 px-5 py-4 flex items-start gap-3 text-xs text-amber-900 dark:text-amber-200">
        <Info className="w-4 h-4 shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          पहले इस पेज पर fake channels और dummy viewers (`14,200`, `8,900`) दिख रहे थे, जिन्हें अब साफ़ कर दिया गया है। जब आपका असली YouTube Live या HLS (`.m3u8`) स्ट्रीम तैयार हो, तो उसे लाइव ब्रॉडकास्ट के लिए जोड़ा जा सकता है।
        </p>
      </div>

      <AdminEmptyState
        icon={Tv}
        title="अभी कोई लाइव टीवी चैनल कनेक्ट नहीं है"
        description={`फ़िलहाल ${liveBlogsCountRes.count ?? 0} Live Blog और ${reelsCountRes.count ?? 0} Video Reels असली डेटाबेस में प्रबंधित हैं।`}
        action={
          <div className="flex flex-wrap items-center justify-center gap-2">
            <Link
              href="/admin/live-blogs"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#D71920] text-white text-xs font-extrabold"
            >
              <Radio className="w-4 h-4" /> Manage Live Blogs
            </Link>
            <Link
              href="/admin/reels"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#D71920] text-white text-xs font-extrabold"
            >
              <Film className="w-4 h-4 text-[#DEC285]" /> Reels Studio
            </Link>
          </div>
        }
      />
    </div>
  );
}
