'use client';

import * as React from 'react';
import { Monitor, Smartphone, X, Clock, Globe, Share2 } from 'lucide-react';
import { Portal } from '@/components/ui/portal';
import { sanitizeHtml } from '@/utils/sanitize';
import { ArticleContentRenderer } from '@/components/articles/article-content-renderer';

interface ArticlePreviewModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  excerpt: string;
  bodyHtml: string;
  slug: string;
  categorySlug: string;
  categoryName: string;
  featuredImageUrl: string;
  photoCredit: string;
  authorName: string;
  metaTitle: string;
  metaDescription: string;
  readingTime: number;
  stateName?: string;
}

export function ArticlePreviewModal({
  open,
  onClose,
  title,
  excerpt,
  bodyHtml,
  slug,
  categorySlug,
  categoryName,
  featuredImageUrl,
  photoCredit,
  authorName,
  metaTitle,
  metaDescription,
  readingTime,
  stateName,
}: ArticlePreviewModalProps) {
  const [viewport, setViewport] = React.useState<'desktop' | 'mobile'>('desktop');
  const [mode, setMode] = React.useState<'article' | 'social'>('article');

  if (!open) return null;

  const displayTitle = title.trim() || 'Article Headline Preview';
  const displayUrl = `https://khabarcut.in/${categorySlug || 'national'}/${slug || 'article-slug'}`;
  const seoTitle = (metaTitle.trim() || displayTitle) + ' | Khabar Cut';
  const seoDesc =
    metaDescription.trim() || excerpt.trim() || 'खबर कट पर पूरी सत्यापित रिपोर्ट पढ़ें।';

  return (
    <Portal lockScroll onEscape={onClose}>
      <div
        className="fixed inset-0 z-[9500] bg-black/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5"
        onClick={onClose}
      >
        <div
          className="bg-[#F7F8FA] dark:bg-[#0B1220] border border-slate-200 dark:border-[#1F2D45] rounded-2xl w-full max-w-5xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Preview Header */}
          <div className="px-4 sm:px-5 py-3 bg-[#D71920] text-white flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="text-[10.5px] font-black uppercase tracking-[0.14em] text-[#DEC285]">
                Live Preview
              </span>
              <div className="flex items-center bg-white/10 rounded-lg p-0.5 text-[11px] font-bold">
                <button
                  type="button"
                  onClick={() => setMode('article')}
                  className={`px-2.5 py-1 rounded-md cursor-pointer transition-colors ${
                    mode === 'article' ? 'bg-[#D71920] text-white' : 'text-slate-300'
                  }`}
                >
                  Article
                </button>
                <button
                  type="button"
                  onClick={() => setMode('social')}
                  className={`px-2.5 py-1 rounded-md cursor-pointer transition-colors ${
                    mode === 'social' ? 'bg-[#D71920] text-white' : 'text-slate-300'
                  }`}
                >
                  Google & WhatsApp
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {mode === 'article' && (
                <div className="flex items-center bg-white/10 rounded-lg p-0.5">
                  <button
                    type="button"
                    onClick={() => setViewport('desktop')}
                    aria-label="Desktop preview"
                    className={`p-1.5 rounded-md cursor-pointer ${
                      viewport === 'desktop' ? 'bg-white text-[#101A2C]' : 'text-slate-300'
                    }`}
                  >
                    <Monitor className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewport('mobile')}
                    aria-label="Mobile preview"
                    className={`p-1.5 rounded-md cursor-pointer ${
                      viewport === 'mobile' ? 'bg-white text-[#101A2C]' : 'text-slate-300'
                    }`}
                  >
                    <Smartphone className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={onClose}
                aria-label="Close preview"
                className="p-1.5 rounded-lg bg-white/10 hover:bg-[#D71920] text-white cursor-pointer transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Preview Body */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-6">
            {mode === 'social' ? (
              <div className="max-w-2xl mx-auto space-y-6">
                {/* Google Search Snippet */}
                <div className="rounded-2xl bg-white dark:bg-[#101A2C] border border-slate-200 dark:border-[#1F2D45] p-5 space-y-1.5">
                  <p className="text-[10.5px] font-black uppercase tracking-wider text-slate-400 flex items-center gap-1.5 mb-2">
                    <Globe className="w-3.5 h-3.5 text-[#D71920]" /> Google Search Preview
                  </p>
                  <p className="text-xs text-slate-500 truncate">{displayUrl}</p>
                  <h3 className="text-lg font-bold text-[#1a0dab] dark:text-sky-400 leading-snug line-clamp-2">
                    {seoTitle}
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">
                    {seoDesc}
                  </p>
                </div>

                {/* WhatsApp / Social Share Card */}
                <div className="rounded-2xl bg-white dark:bg-[#101A2C] border border-slate-200 dark:border-[#1F2D45] p-5 space-y-3">
                  <p className="text-[10.5px] font-black uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                    <Share2 className="w-3.5 h-3.5 text-emerald-600" /> WhatsApp / X Card Preview
                  </p>
                  <div className="max-w-sm rounded-xl border border-slate-200 dark:border-[#1F2D45] overflow-hidden bg-slate-50 dark:bg-[#0B1220]">
                    {featuredImageUrl && (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={featuredImageUrl}
                        alt={displayTitle}
                        className="w-full aspect-[1200/630] object-cover"
                      />
                    )}
                    <div className="p-3 space-y-1">
                      <p className="text-[10px] font-bold uppercase text-slate-400">khabarcut.in</p>
                      <p className="text-sm font-extrabold text-[#101A2C] dark:text-white line-clamp-2 leading-snug">
                        {metaTitle.trim() || displayTitle}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                        {seoDesc}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div
                className={`mx-auto bg-white dark:bg-[#101A2C] border border-slate-200 dark:border-[#1F2D45] rounded-2xl shadow-sm p-5 sm:p-8 space-y-5 transition-all ${
                  viewport === 'mobile' ? 'max-w-[390px]' : 'max-w-3xl'
                }`}
              >
                <div className="flex flex-wrap items-center gap-2 text-[10.5px] font-bold">
                  <span className="px-2.5 py-0.5 rounded bg-[#D71920] text-white uppercase tracking-wider">
                    {categoryName || 'National'}
                  </span>
                  {stateName && (
                    <span className="px-2 py-0.5 rounded bg-[#C8A45D]/20 text-[#8F6F2C] dark:text-[#DEC285]">
                      {stateName}
                    </span>
                  )}
                  <span className="text-slate-400 inline-flex items-center gap-1 ml-auto">
                    <Clock className="w-3 h-3" /> {readingTime} मिनट पढ़ें
                  </span>
                </div>

                <h1 className="text-2xl sm:text-3xl font-black text-[#101A2C] dark:text-white leading-tight">
                  {displayTitle}
                </h1>

                {excerpt && (
                  <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 border-l-4 border-[#C8A45D] pl-3.5 leading-relaxed">
                    {excerpt}
                  </p>
                )}

                <p className="text-xs font-semibold text-slate-500 border-y border-slate-100 dark:border-[#1F2D45] py-2.5">
                  बायलाइन: <strong className="text-[#101A2C] dark:text-white">{authorName}</strong> · Khabar Cut Newsroom
                </p>

                {featuredImageUrl && (
                  <figure className="space-y-1.5">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={featuredImageUrl}
                      alt={displayTitle}
                      className="w-full aspect-[16/9] object-cover rounded-xl bg-slate-100 dark:bg-slate-900"
                    />
                    <figcaption className="text-[11px] text-slate-500 text-right">
                      फोटो क्रेडिट: {photoCredit.trim() || `${authorName} / Khabar Cut`}
                    </figcaption>
                  </figure>
                )}

                <ArticleContentRenderer
                  previewMode
                  html={sanitizeHtml(
                    bodyHtml || '<p class="text-slate-400 italic">यहाँ आपकी खबर दिखेगी...</p>'
                  )}
                  htmlClassName="prose-kc text-[16px] leading-[1.8] text-[#171A21] [&>h2]:text-xl [&>h2]:font-extrabold [&>h2]:mt-6 [&>h2]:mb-2 [&>p]:mb-4 [&>ul]:list-disc [&>ul]:pl-5 [&>ul]:mb-4"
                />
              </div>
            )}
          </div>
        </div>
      </div>
    </Portal>
  );
}
