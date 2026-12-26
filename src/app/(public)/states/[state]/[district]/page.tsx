import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ChevronRight, MapPin, Newspaper, Send } from 'lucide-react';
import { getPublicClient } from '@/lib/supabase/server';
import { formatIstDate } from '@/lib/date';
import { siteConfig } from '@/config/site';
import { safeJsonLd } from '@/utils/sanitize';
import { getCategoryLabel } from '@/lib/category-labels';
import { BookmarkButton, QuickShareButton } from '@/components/public/article-actions-mini';
import { EmptyStatePanel } from '@/components/public/empty-state-panel';

export const revalidate = 60;

interface Props {
  params: Promise<{ state: string; district: string }>;
}

interface DistrictRow {
  id: string;
  name: string;
  slug: string;
  state: { id: string; name: string; slug: string } | Array<{ id: string; name: string; slug: string }> | null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { state: rawState, district: rawDistrict } = await params;
  let state = rawState;
  let district = rawDistrict;
  try {
    state = decodeURIComponent(rawState);
    district = decodeURIComponent(rawDistrict);
  } catch {}
  const supabase = getPublicClient();
  const { data: dist } = await supabase
    .from('districts')
    .select('id, name, slug, states!state_id(name, slug)')
    .eq('slug', district)
    .maybeSingle();

  if (!dist) {
    return { title: 'जिला नहीं मिला', robots: { index: false, follow: false } };
  }

  const { count } = await supabase
    .from('articles')
    .select('id', { count: 'exact', head: true })
    .eq('status', 'PUBLISHED')
    .eq('visibility', 'PUBLIC')
    .eq('district_id', dist.id)
    .is('deleted_at', null);

  const stObj = Array.isArray(dist.states) ? dist.states[0] : dist.states;
  const stateSlug = stObj?.slug || state;
  const stateName = stObj?.name || state;
  const canonical = `${siteConfig.url}/states/${encodeURIComponent(stateSlug)}/${encodeURIComponent(dist.slug)}`;

  return {
    title: `${dist.name} समाचार | ${stateName}`,
    description: `${dist.name}, ${stateName} की ताज़ा खबरें और स्थानीय रिपोर्ट — Khabar Cut।`,
    alternates: { canonical },
    ...((count ?? 0) === 0 ? { robots: { index: false, follow: true } } : {}),
    openGraph: {
      title: `${dist.name} समाचार — ${stateName}`,
      description: `${dist.name}, ${stateName} की स्थानीय खबरें।`,
      url: canonical,
      type: 'website',
    },
  };
}

export default async function DistrictPage({ params }: Props) {
  const { district: rawDistrictSlug } = await params;
  let districtSlug = rawDistrictSlug;
  try {
    districtSlug = decodeURIComponent(rawDistrictSlug);
  } catch {}

  const supabase = getPublicClient();
  const { data: rawDistrict } = await supabase
    .from('districts')
    .select('id, name, slug, state:states!state_id(id, name, slug)')
    .eq('slug', districtSlug)
    .maybeSingle();

  if (!rawDistrict) notFound();

  const district = rawDistrict as DistrictRow;
  const stateData = Array.isArray(district.state) ? district.state[0] : district.state;

  const { data: rawArticles } = await supabase
    .from('articles')
    .select(
      'id, title, slug, excerpt, published_at, reading_time, category:categories!category_id(name, slug), author:users!author_id(full_name), featured_image:media!featured_image_id(url)'
    )
    .eq('status', 'PUBLISHED')
    .eq('visibility', 'PUBLIC')
    .eq('district_id', district.id)
    .is('deleted_at', null)
    .order('published_at', { ascending: false })
    .limit(18);

  const articles = rawArticles || [];
  const canonical = `${siteConfig.url}/states/${encodeURIComponent(stateData?.slug || 'india')}/${encodeURIComponent(district.slug)}`;

  const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'होम', item: siteConfig.url },
      { '@type': 'ListItem', position: 2, name: 'राज्य समाचार', item: `${siteConfig.url}/states` },
      ...(stateData
        ? [
            {
              '@type': 'ListItem',
              position: 3,
              name: stateData.name,
              item: `${siteConfig.url}/states/${encodeURIComponent(stateData.slug)}`,
            },
          ]
        : []),
      {
        '@type': 'ListItem',
        position: stateData ? 4 : 3,
        name: district.name,
        item: canonical,
      },
    ],
  };

  const collectionJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: `${district.name} समाचार`,
    url: canonical,
    inLanguage: 'hi-IN',
    description: `${district.name}, ${stateData?.name || 'भारत'} की स्थानीय खबरें और विशेष रिपोर्ट।`,
  };

  return (
    <main className="min-h-screen bg-[#F7F8FA] dark:bg-transparent">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(collectionJsonLd) }}
      />

      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 xl:px-10 py-8">
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs text-[#727B89] mb-5">
          <Link href="/" className="hover:text-[#D71920]">
            होम
          </Link>
          <ChevronRight className="w-3.5 h-3.5" />
          <Link href="/states" className="hover:text-[#D71920]">
            राज्य
          </Link>
          {stateData && (
            <>
              <ChevronRight className="w-3.5 h-3.5" />
              <Link
                href={`/states/${encodeURIComponent(stateData.slug)}`}
                className="hover:text-[#D71920]"
              >
                {stateData.name}
              </Link>
            </>
          )}
          <ChevronRight className="w-3.5 h-3.5" />
          <span className="text-[#101A2C] dark:text-white font-bold">{district.name}</span>
        </nav>

        <header className="flex flex-wrap items-center justify-between gap-4 mb-8 pb-5 border-b border-slate-200 dark:border-white/10">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-xl bg-[#D71920] flex items-center justify-center shadow-sm shrink-0">
              <MapPin className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-black text-[#101A2C] dark:text-white">
                {district.name} समाचार
              </h1>
              <p className="text-xs sm:text-sm text-[#727B89]">
                {stateData?.name || 'भारत'} • {articles.length} प्रकाशित खबरें
              </p>
            </div>
          </div>

          <Link
            href="/contact?type=tip"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#D71920] dark:bg-[#D71920] text-white text-xs font-bold hover:bg-[#D71920] dark:hover:bg-red-700 transition-colors"
          >
            <Send className="w-3.5 h-3.5 text-[#C8A45D] dark:text-white" />
            {district.name} की खबर भेजें
          </Link>
        </header>

        {articles.length === 0 ? (
          <EmptyStatePanel
            icon={Newspaper}
            title={`${district.name} की अलग से टैग की गई खबर अभी उपलब्ध नहीं है`}
            description="संवाददाता द्वारा इस जिले की खबरें टैग कर प्रकाशित करने पर वे यहाँ स्वतः दिखाई देंगी।"
            primaryAction={
              stateData
                ? { label: `${stateData.name} की खबरें देखें`, href: `/states/${encodeURIComponent(stateData.slug)}` }
                : { label: 'राज्य समाचार देखें', href: '/states' }
            }
            secondaryAction={{ label: 'स्थानीय खबर भेजें', href: '/contact?type=tip' }}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {articles.map((article) => {
              const cat = Array.isArray(article.category) ? article.category[0] : article.category;
              const author = Array.isArray(article.author) ? article.author[0] : article.author;
              const imgObj = Array.isArray(article.featured_image)
                ? article.featured_image[0]
                : article.featured_image;
              const imgUrl =
                imgObj?.url ||
                'https://images.unsplash.com/photo-1504711434969-e33886168f5c?w=600&q=80';
              const catSlug = cat?.slug || 'national';
              const catLabel = getCategoryLabel(catSlug, cat?.name || district.name);
              const href = `/${catSlug}/${article.slug}`;
              return (
                <article
                  key={article.id}
                  className="group rounded-xl overflow-hidden border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0D1526] hover:border-[#D71920] hover:shadow-md transition-all flex flex-col"
                >
                  <Link href={href} prefetch={false} className="block">
                    <div className="aspect-video overflow-hidden bg-slate-100 dark:bg-slate-900">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={imgUrl}
                        alt={article.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    </div>
                  </Link>
                  <div className="p-4 flex flex-col flex-1">
                    <p className="text-[11px] text-[#D71920] font-bold mb-1">
                      {catLabel}
                    </p>
                    <Link href={href} prefetch={false}>
                      <h2 className="text-sm font-bold text-[#171A21] dark:text-white line-clamp-2 group-hover:text-[#D71920] transition-colors">
                        {article.title}
                      </h2>
                    </Link>
                    <div className="mt-auto pt-3 border-t border-slate-100 dark:border-white/10 flex items-center justify-between gap-2 text-[11px] text-[#727B89]">
                      <span className="truncate">
                        {author?.full_name || 'Khabar Cut'} · {formatIstDate(article.published_at, true)}
                      </span>
                      <div className="flex items-center gap-1 shrink-0">
                        <BookmarkButton
                          article={{
                            id: article.id,
                            title: article.title,
                            slug: article.slug,
                            categorySlug: catSlug,
                            categoryName: catLabel,
                            imageUrl: imgUrl,
                            publishedAt: article.published_at ?? null,
                            readingTime: (article as { reading_time?: number | null }).reading_time ?? null,
                          }}
                        />
                        <QuickShareButton title={article.title} href={href} />
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}
