'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  LayoutGrid,
  FileText,
  Film,
  Zap,
  Clock,
  Eye,
  Heart,
  Play,
} from 'lucide-react';
import { formatIstDate } from '@/lib/date';
import { formatCompactCount } from '@/lib/reels-utils';
import { BookmarkButton, QuickShareButton } from '@/components/public/article-actions-mini';
import { EmptyStatePanel } from '@/components/public/empty-state-panel';

export interface AuthorPostItem {
  id: string;
  title: string;
  slug: string;
  catSlug: string;
  catLabel: string;
  imageUrl: string | null;
  imageAlt: string;
  publishedAt: string | null;
  readingTime: number | null;
  views: number;
}

export interface AuthorReelItem {
  id: string;
  title: string;
  slug: string;
  thumbnailUrl: string | null;
  viewCount: number;
  likesCount: number;
  createdAt: string;
}

export interface AuthorStoryItem {
  id: string;
  title: string;
  slug: string;
  coverImage: string | null;
  publishedAt: string | null;
}

type TabKey = 'all' | 'posts' | 'reels' | 'story';

export function AuthorContentTabs({
  authorName,
  posts,
  reels,
  stories,
}: {
  authorName: string;
  posts: AuthorPostItem[];
  reels: AuthorReelItem[];
  stories: AuthorStoryItem[];
}) {
  const [tab, setTab] = React.useState<TabKey>('all');

  const tabs: Array<{ key: TabKey; label: string; count: number; icon: React.ComponentType<{ className?: string }> }> = [
    { key: 'all', label: 'All', count: posts.length + reels.length + stories.length, icon: LayoutGrid },
    { key: 'posts', label: 'Posts', count: posts.length, icon: FileText },
    { key: 'reels', label: 'Reels', count: reels.length, icon: Film },
    { key: 'story', label: 'Story', count: stories.length, icon: Zap },
  ];

  const showPosts = tab === 'all' || tab === 'posts';
  const showReels = tab === 'all' || tab === 'reels';
  const showStories = tab === 'all' || tab === 'story';

  const hasAnyInTab =
    (showPosts && posts.length > 0) ||
    (showReels && reels.length > 0) ||
    (showStories && stories.length > 0);

  return (
    <section className="space-y-6">
      {/* Clean White + Red Profile Content Tabs */}
      <div className="flex items-center gap-1 sm:gap-2 border-b border-slate-200 overflow-x-auto scrollbar-hide">
        {tabs.map((item) => {
          const Icon = item.icon;
          const active = tab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              className={`relative inline-flex items-center gap-1.5 px-4 py-3 text-xs sm:text-sm font-black whitespace-nowrap transition-colors cursor-pointer ${
                active ? 'text-[#D71920]' : 'text-slate-500 hover:text-[#171A21]'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{item.label}</span>
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] font-black tabular-nums ${
                  active ? 'bg-red-50 text-[#D71920]' : 'bg-slate-100 text-slate-500'
                }`}
              >
                {item.count}
              </span>
              {active && (
                <span className="absolute bottom-0 inset-x-2 h-[2.5px] rounded-t-full bg-[#D71920]" />
              )}
            </button>
          );
        })}
      </div>

      {!hasAnyInTab ? (
        <EmptyStatePanel
          icon={tab === 'reels' ? Film : tab === 'story' ? Zap : FileText}
          title={
            tab === 'reels'
              ? 'अभी कोई रील प्रकाशित नहीं है'
              : tab === 'story'
              ? 'अभी कोई वेब स्टोरी प्रकाशित नहीं है'
              : 'अभी कोई प्रकाशित सामग्री नहीं है'
          }
          description={`${authorName} द्वारा नई सामग्री प्रकाशित होते ही वह यहाँ दिखाई देगी।`}
          primaryAction={{ label: 'ताज़ा खबरें पढ़ें', href: '/trending' }}
        />
      ) : (
        <div className="space-y-10">
          {/* Reels Grid (shown cleanly first on Reels tab, and below/alongside on All) */}
          {showReels && reels.length > 0 && (
            <div className="space-y-4">
              {tab === 'all' && (
                <h2 className="text-base font-black text-[#171A21] flex items-center gap-2">
                  <Film className="w-4.5 h-4.5 text-[#D71920]" />
                  रील्स ({reels.length})
                </h2>
              )}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-4">
                {reels.map((reel) => (
                  <Link
                    key={reel.id}
                    href={`/reels?reel=${encodeURIComponent(reel.slug)}`}
                    prefetch={false}
                    className="group relative aspect-[9/16] rounded-2xl overflow-hidden bg-slate-900 border border-slate-200 shadow-xs hover:shadow-lg transition-all"
                  >
                    {reel.thumbnailUrl ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={reel.thumbnailUrl}
                        alt={reel.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-slate-800 text-white">
                        <Film className="w-10 h-10 opacity-50" />
                      </div>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-transparent" />
                    <span className="absolute top-2.5 right-2.5 w-7 h-7 rounded-full bg-black/45 backdrop-blur-xs flex items-center justify-center text-white">
                      <Play className="w-3.5 h-3.5 fill-white ml-0.5" />
                    </span>
                    <div className="absolute bottom-2.5 inset-x-2.5 space-y-1.5">
                      <p className="text-xs font-bold text-white line-clamp-2 leading-snug drop-shadow">
                        {reel.title}
                      </p>
                      <div className="flex items-center justify-between text-[11px] font-bold text-white/95">
                        <span className="inline-flex items-center gap-1">
                          <Eye className="w-3 h-3" /> {formatCompactCount(reel.viewCount)}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Heart className="w-3 h-3" /> {formatCompactCount(reel.likesCount)}
                        </span>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {/* Stories Grid */}
          {showStories && stories.length > 0 && (
            <div className="space-y-4">
              {tab === 'all' && (
                <h2 className="text-base font-black text-[#171A21] flex items-center gap-2">
                  <Zap className="w-4.5 h-4.5 text-[#D71920]" />
                  वेब स्टोरीज़ ({stories.length})
                </h2>
              )}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-4">
                {stories.map((story) => (
                  <Link
                    key={story.id}
                    href={`/web-stories/${encodeURIComponent(story.slug)}`}
                    prefetch={false}
                    className="group relative aspect-[3/4] rounded-2xl overflow-hidden bg-slate-900 border border-slate-200 shadow-xs hover:shadow-lg transition-all"
                  >
                    {story.coverImage ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={story.coverImage}
                        alt={story.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-slate-800 text-white">
                        <Zap className="w-10 h-10 opacity-50" />
                      </div>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-transparent" />
                    <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-full bg-[#D71920] text-white text-[9px] font-black uppercase tracking-wider">
                      Story
                    </span>
                    <p className="absolute bottom-3 inset-x-3 text-xs font-bold text-white line-clamp-2 leading-snug drop-shadow">
                      {story.title}
                    </p>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {/* Published Articles Grid */}
          {showPosts && posts.length > 0 && (
            <div className="space-y-4">
              {tab === 'all' && (
                <h2 className="text-base font-black text-[#171A21] flex items-center gap-2">
                  <FileText className="w-4.5 h-4.5 text-[#D71920]" />
                  प्रकाशित खबरें ({posts.length})
                </h2>
              )}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {posts.map((art) => {
                  const href = `/${art.catSlug}/${art.slug}`;
                  return (
                    <article
                      key={art.id}
                      className="border border-slate-200 bg-white overflow-hidden flex flex-col hover:border-[#D71920] hover:shadow-md transition-all group rounded-2xl"
                    >
                      {art.imageUrl && (
                        <Link href={href} prefetch={false} className="block">
                          <div className="aspect-video w-full overflow-hidden bg-slate-100 border-b border-slate-200">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={art.imageUrl}
                              alt={art.imageAlt}
                              className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                            />
                          </div>
                        </Link>
                      )}

                      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                        <div className="space-y-1.5">
                          <span className="text-[10.5px] text-[#D71920] font-extrabold uppercase tracking-wider block">
                            {art.catLabel}
                          </span>
                          <Link href={href} prefetch={false}>
                            <h3 className="text-[15px] font-extrabold text-[#171A21] leading-snug line-clamp-2 group-hover:text-[#D71920] transition-colors">
                              {art.title}
                            </h3>
                          </Link>
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100 text-[11px] text-slate-500">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="inline-flex items-center gap-1 whitespace-nowrap">
                              <Clock className="h-3 w-3" />
                              {formatIstDate(art.publishedAt, true)}
                            </span>
                            {art.views > 0 && (
                              <span className="inline-flex items-center gap-1 tabular-nums whitespace-nowrap">
                                <Eye className="h-3 w-3" />
                                {art.views}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <BookmarkButton
                              article={{
                                id: art.id,
                                title: art.title,
                                slug: art.slug,
                                categorySlug: art.catSlug,
                                categoryName: art.catLabel,
                                imageUrl: art.imageUrl,
                                publishedAt: art.publishedAt,
                                readingTime: art.readingTime,
                              }}
                            />
                            <QuickShareButton title={art.title} href={href} />
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
