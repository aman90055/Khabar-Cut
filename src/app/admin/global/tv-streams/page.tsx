import * as React from 'react';
import Link from 'next/link';
import { Tv, Radio, Film, ExternalLink } from 'lucide-react';
import { requireSuperAdmin } from '@/middleware/rbac';
import { createAdminClient } from '@/lib/supabase/admin';
import { AdminPageHeader, AdminKpiGrid } from '@/components/admin/ui';
import { LiveStreamForm } from '@/components/admin/live-stream-form';
import { normalizeLiveStreamConfig } from '@/lib/live-stream';

export const dynamic = 'force-dynamic';

export default async function TvStreamsAdminPage() {
  await requireSuperAdmin();
  const supabase = createAdminClient();

  const [reelsCountRes, liveBlogsCountRes, activeBlogsRes, streamSettingRes] =
    await Promise.all([
      supabase.from('videos').select('id', { count: 'exact', head: true }).is('deleted_at', null),
      supabase.from('live_blogs').select('id', { count: 'exact', head: true }).is('deleted_at', null),
      supabase
        .from('live_blogs')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'ACTIVE')
        .is('deleted_at', null),
      supabase
        .from('settings')
        .select('value')
        .eq('group', 'live_stream')
        .eq('key', 'primary')
        .maybeSingle(),
    ]);

  const liveConfig = normalizeLiveStreamConfig(streamSettingRes.data?.value);

  return (
    <div className="space-y-6 pb-10">
      <AdminPageHeader
        kicker="Broadcast Desk"
        title="Live TV & Video News"
        description="YouTube Live या वीडियो न्यूज़ स्ट्रीम चालू/बंद करें — सीधे `/live` पेज पर प्रसारित होगा।"
        badge={liveConfig.enabled ? 'ON AIR' : 'Standby'}
        actions={
          <Link
            href="/live"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-full bg-white hover:border-[#D71920] hover:text-[#D71920] border border-slate-200 dark:bg-white/10 dark:border-white/15 dark:text-white text-[#171A21] text-xs font-bold px-4 py-2 shadow-sm transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5 text-[#D71920]" /> Open /live
          </Link>
        }
      />

      <AdminKpiGrid
        columns={3}
        items={[
          {
            label: 'Live Video Stream',
            value: liveConfig.enabled ? 1 : 0,
            tone: liveConfig.enabled ? 'red' : 'slate',
            icon: Tv,
            hint: liveConfig.enabled ? 'ON AIR on /live' : 'Standby mode',
          },
          {
            label: 'Active Live Blogs',
            value: activeBlogsRes.count ?? 0,
            tone: 'red',
            icon: Radio,
            href: '/admin/live-blogs',
            hint: `${liveBlogsCountRes.count ?? 0} total`,
          },
          {
            label: 'Published Reels',
            value: reelsCountRes.count ?? 0,
            tone: 'gold',
            icon: Film,
            href: '/admin/reels',
          },
        ]}
      />

      <LiveStreamForm initialConfig={liveConfig} />
    </div>
  );
}
