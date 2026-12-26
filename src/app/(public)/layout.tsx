import * as React from 'react';
import { Header, type BreakingHeadline } from '@/components/layout/header';
import { Footer } from '@/components/layout/footer';
import { MobileBottomNav } from '@/components/layout/mobile-bottom-nav';
import { PageTranslator } from '@/components/providers/page-translator';
import { WhatsappChannelBanner } from '@/components/public/whatsapp-channel-banner';
import { PushOptInPrompt } from '@/components/notifications/push-optin-prompt';
import { ContentGuard } from '@/components/security/content-guard';
import { PullToRefresh } from '@/components/gestures/pull-to-refresh';
import { RouteSwipeNavigator } from '@/components/gestures/route-swipe-navigator';
import { GoogleSwgScript } from '@/components/analytics/google-swg-script';
import { getPublicClient } from '@/lib/supabase/server';

async function getInitialBreaking(): Promise<BreakingHeadline[]> {
  try {
    const supabase = getPublicClient();
    const { data, error } = await supabase
      .from('breaking_news')
      .select('id, title, article:articles!article_id(slug, category:categories!category_id(slug))')
      .eq('is_active', true)
      .order('priority', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(12);

    if (error || !Array.isArray(data)) return [];
    return data
      .map((row: {
        id: string;
        title?: string | null;
        article?: { slug?: string | null; category?: { slug?: string | null } | Array<{ slug?: string | null }> | null } | Array<{ slug?: string | null; category?: { slug?: string | null } | Array<{ slug?: string | null }> | null }> | null;
      }) => {
        const title = (row.title || '').trim();
        if (!title) return null;
        const art = Array.isArray(row.article) ? row.article[0] : row.article;
        const cat = art ? (Array.isArray(art.category) ? art.category[0] : art.category) : null;
        const href = art?.slug && !art.slug.includes(' ')
          ? `/${cat?.slug || 'national'}/${art.slug}`
          : `/search?q=${encodeURIComponent(title.slice(0, 48))}`;
        return { id: row.id, title, href };
      })
      .filter((x): x is BreakingHeadline => x !== null);
  } catch {
    return [];
  }
}

export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  const initialBreaking = await getInitialBreaking();

  return (
    <div className="flex flex-col min-h-screen bg-white select-none">
      <PullToRefresh />
      <RouteSwipeNavigator />
      <Header initialBreaking={initialBreaking} />
      <main id="kc-page-stage" className="flex-1 bg-white pb-20 lg:pb-0 will-change-transform">
        {children}
      </main>
      <Footer />
      <MobileBottomNav />
      <WhatsappChannelBanner variant="floating" />
      <PushOptInPrompt />
      <ContentGuard />
      <PageTranslator />
      <GoogleSwgScript />
    </div>
  );
}

