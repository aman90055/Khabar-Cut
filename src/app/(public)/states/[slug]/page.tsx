import type { Metadata } from 'next';
import Link from 'next/link';
import Image from 'next/image';
import { notFound } from 'next/navigation';
import { ChevronRight, Clock, MapPin, Newspaper, Send, User } from 'lucide-react';
import { getStateBySlug, getDistrictsByState } from '@/lib/db/states';
import { getArticlesByState, getPublishedArticles } from '@/lib/db/articles';
import { SidebarAd } from '@/components/ads/google-ad';
import { StateWeatherBadge } from '@/components/public/state-weather-badge';
import { BookmarkButton, QuickShareButton } from '@/components/public/article-actions-mini';
import { EmptyStatePanel } from '@/components/public/empty-state-panel';
import { siteConfig } from '@/config/site';
import { safeJsonLd } from '@/utils/sanitize';
import { formatIstDate } from '@/lib/date';
import { getCategoryLabel } from '@/lib/category-labels';
import type { ArticleListItem } from '@/types/supabase';

export const revalidate = 60;

interface Props {
  params: Promise<{ slug: string }>;
}

const getImgUrl = (article: ArticleListItem) =>
  article.featured_image?.public_url ||
  'https://images.unsplash.com/photo-1585829365295-ab7cd400c167?w=800&q=80';

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug: rawSlug } = await params;
  let slug = rawSlug;
  try {
    slug = decodeURIComponent(rawSlug);
  } catch {}
  const state = (await getStateBySlug(slug)) || (await getStateBySlug(rawSlug));
  if (!state) {
    return { title: 'राज्य नहीं मिला', robots: { index: false, follow: false } };
  }
  const [stArts, catArts] = await Promise.all([
    getArticlesByState(state.id, 1),
    getPublishedArticles({ categorySlug: state.slug, limit: 1 }),
  ]);
  const hasArticles = stArts.length > 0 || catArts.length > 0;
  const canonical = `${siteConfig.url}/states/${encodeURIComponent(state.slug)}`;
  return {
    title: `${state.name} समाचार — ताज़ा खबरें व जिलेवार रिपोर्ट`,
    description: `${state.name} की ताज़ा खबरें, राजनीति, विकास और जिलावार विशेष रिपोर्ट — Khabar Cut।`,
    alternates: { canonical },
    ...(!hasArticles ? { robots: { index: false, follow: true } } : {}),
    openGraph: {
      title: `${state.name} समाचार`,
      description: `${state.name} की ताज़ा हिंदी खबरें और जिलेवार अपडेट्स।`,
      url: canonical,
      type: 'website',
    },
  };
}

export default async function StatePage({ params }: Props) {
  const { slug: rawSlug } = await params;
  let slug = rawSlug;
  try {
    slug = decodeURIComponent(rawSlug);
  } catch {}

  const state = (await getStateBySlug(slug)) || (await getStateBySlug(rawSlug));
  if (!state) {
    notFound();
  }

  const [stateArticles, districts, categoryArticles] = await Promise.all([
    getArticlesByState(state.id, 18),
    getDistrictsByState(state.id),
    getPublishedArticles({ categorySlug: state.slug, limit: 12 }),
  ]);

  const seen = new Set<string>();
  const articles: ArticleListItem[] = [];
  for (const item of [...stateArticles, ...categoryArticles]) {
    if (!seen.has(item.id)) {
      seen.add(item.id);
      articles.push(item);
    }
  }

  const canonical = `${siteConfig.url}/states/${encodeURIComponent(state.slug)}`;
  const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'होम', item: siteConfig.url },
      { '@type': 'ListItem', position: 2, name: 'राज्य समाचार', item: `${siteConfig.url}/states` },
      { '@type': 'ListItem', position: 3, name: state.name, item: canonical },
    ],
  };

  const collectionJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: `${state.name} समाचार`,
    url: canonical,
    inLanguage: 'hi-IN',
    description: `${state.name} की ताज़ा खबरें, राजनीति, विकास और जिलावार विशेष रिपोर्ट।`,
  };

  return (
    <main className="mx-auto max-w-[1440px] px-4 sm:px-6 xl:px-10 py-8 bg-[#F7F8FA] dark:bg-transparent">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(collectionJsonLd) }}
      />

      {/* Breadcrumbs */}
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs text-[#727B89] mb-5">
        <Link href="/" className="hover:text-[#D71920]">
          होम
        </Link>
        <ChevronRight className="w-3.5 h-3.5" />
        <Link href="/states" className="hover:text-[#D71920]">
          राज्य समाचार
        </Link>
        <ChevronRight className="w-3.5 h-3.5" />
        <span className="font-bold text-[#101A2C] dark:text-white">{state.name}</span>
      </nav>

      <div className="flex flex-col lg:flex-row gap-8">
        <div className="flex-1 min-w-0">
          <header className="mb-6 pb-5 border-b border-slate-200 dark:border-white/10 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-xl bg-[#D71920] dark:bg-[#D71920] text-white font-black text-sm flex items-center justify-center shrink-0">
                  {state.code}
                </div>
                <div>
                  <h1 className="text-2xl sm:text-3xl font-black text-[#101A2C] dark:text-white">
                    {state.name} समाचार
                  </h1>
                  <p className="text-xs sm:text-sm text-[#727B89] dark:text-slate-400">
                    {articles.length} प्रकाशित खबरें
                    {districts.length > 0 ? ` • ${districts.length} जिले` : ''}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href="/contact?type=tip"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#D71920] dark:bg-[#D71920] text-white text-xs font-bold hover:bg-[#D71920] dark:hover:bg-red-700 transition-colors"
                >
                  <Send className="w-3.5 h-3.5 text-[#C8A45D] dark:text-white" />
                  क्षेत्रीय खबर भेजें
                </Link>
                <Link
                  href="/states"
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-white/15 text-xs font-bold text-[#101A2C] dark:text-slate-200 hover:border-[#D71920]"
                >
                  ← सभी राज्य
                </Link>
              </div>
            </div>

            <StateWeatherBadge stateSlug={state.slug} />
          </header>

          {/* Districts Navigation */}
          {districts.length > 0 && (
            <section aria-label="जिलेवार खबरें" className="mb-7">
              <h2 className="text-xs font-black uppercase tracking-wider text-[#727B89] mb-2.5 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-[#D71920]" /> प्रमुख जिले
              </h2>
              <div className="flex flex-wrap gap-2">
                {districts.map((district) => (
                  <Link
                    key={district.id}
                    href={`/states/${encodeURIComponent(state.slug)}/${encodeURIComponent(district.slug)}`}
                    prefetch={false}
                    className="px-3.5 py-1.5 rounded-full border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0D1526] text-xs font-semibold text-[#171A21] dark:text-slate-200 hover:border-[#D71920] hover:text-[#D71920] transition-colors"
                  >
                    {district.name}
                  </Link>
                ))}
              </div>
            </section>
          )}

          {articles.length === 0 ? (
            <EmptyStatePanel
              icon={Newspaper}
              title={`${state.name} के लिए अभी कोई टैग की गई खबर नहीं है`}
              description="संपादकीय टीम द्वारा इस राज्य की खबरें प्रकाशित होते ही वे यहाँ दिखाई देंगी। तब तक राष्ट्रीय समाचार पढ़ें या अपने क्षेत्र की खबर साझा करें।"
              primaryAction={{ label: 'देश की खबरें पढ़ें', href: '/national' }}
              secondaryAction={{ label: 'खबर भेजें', href: '/contact?type=tip' }}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {articles.map((article) => {
                const catSlug = article.category?.slug || 'national';
                const catName = getCategoryLabel(catSlug, article.category?.name);
                const href = `/${catSlug}/${article.slug}`;
                const imgUrl = getImgUrl(article);
                return (
                  <article
                    key={article.id}
                    className="group rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0D1526] overflow-hidden flex flex-col hover:border-[#D71920] hover:shadow-md transition-all"
                  >
                    <Link href={href} prefetch={false} className="block">
                      <div className="aspect-[16/9] relative overflow-hidden bg-slate-100 dark:bg-slate-900">
                        <Image
                          src={imgUrl}
                          alt={article.title || ''}
                          fill
                          sizes="(max-width: 768px) 100vw, 50vw"
                          className="object-cover group-hover:scale-105 transition-transform duration-500"
                        />
                        {article.category && (
                          <span className="absolute top-3 left-3 px-2.5 py-1 bg-[#D71920] text-white text-[10px] font-bold rounded">
                            {catName}
                          </span>
                        )}
                      </div>
                    </Link>

                    <div className="p-4 flex flex-col flex-1">
                      <Link href={href} prefetch={false}>
                        <h2 className="text-base font-bold text-[#171A21] dark:text-white mb-2 group-hover:text-[#D71920] transition-colors line-clamp-2 leading-snug">
                          {article.title}
                        </h2>
                      </Link>
                      {article.excerpt && (
                        <p className="text-xs text-[#727B89] dark:text-slate-400 line-clamp-2 mb-3">
                          {article.excerpt}
                        </p>
                      )}
                      <div className="mt-auto pt-2.5 border-t border-slate-100 dark:border-white/10 flex items-center justify-between gap-2 text-[11px] text-[#727B89]">
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="flex items-center gap-1 truncate">
                            <User className="h-3 w-3 shrink-0" />
                            {article.author?.display_name || 'खबर कट'}
                          </span>
                          <span className="flex items-center gap-1 shrink-0">
                            <Clock className="h-3 w-3" />
                            {formatIstDate(article.published_at, true)}
                          </span>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <BookmarkButton
                            article={{
                              id: article.id,
                              title: article.title,
                              slug: article.slug,
                              categorySlug: catSlug,
                              categoryName: catName,
                              imageUrl: imgUrl,
                              publishedAt: article.published_at ?? null,
                              readingTime: article.reading_time ?? null,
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

        <aside className="lg:w-[320px] xl:w-[336px] shrink-0">
          <div className="lg:sticky lg:top-32 space-y-6">
            <SidebarAd />
          </div>
        </aside>
      </div>
    </main>
  );
}
