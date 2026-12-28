'use client';

import * as React from 'react';
import {
  Loader2,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  ChevronDown,
  ChevronUp,
  Target,
  SearchCheck,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  evaluateArticleSeo,
  type SeoCheckGroup,
  type SeoCheckItem,
} from '@/lib/seo/rank-math';
import { enforceSeo100 } from '@/lib/seo/auto-optimizer';
import { containsNonAscii } from '@/lib/seo/slug';

interface SeoRankPanelProps {
  title: string;
  slug: string;
  categorySlug: string;
  excerpt: string;
  content: string;
  metaTitle: string;
  metaDescription: string;
  focusKeyword: string;
  featuredImageUrl: string;
  photoCredit: string;
  tags: string[];
  onMetaTitleChange: (val: string) => void;
  onMetaDescriptionChange: (val: string) => void;
  onFocusKeywordChange: (val: string) => void;
  onApplyTags?: (tags: string[]) => void;
  onApplySlug?: (slug: string) => void;
  onApplyContent?: (html: string) => void;
  onApplyExcerpt?: (excerpt: string) => void;
  onApplyPhotoCredit?: (credit: string) => void;
  defaultOpen?: boolean;
  compact?: boolean;
}

const GROUP_LABELS: Record<SeoCheckGroup, string> = {
  basic: 'Basic SEO (55 अंक)',
  additional: 'Additional SEO (30 अंक)',
  readability: 'Readability & Structure (15 अंक)',
};

function ScoreRing({ score }: { score: number }) {
  const radius = 24;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, score));
  const dashOffset = circumference - (clamped / 100) * circumference;

  const tone =
    clamped >= 80
      ? { stroke: '#10b981', text: 'text-emerald-600 dark:text-emerald-400', bg: 'bg-emerald-50 dark:bg-emerald-500/10' }
      : clamped >= 50
        ? { stroke: '#f59e0b', text: 'text-amber-600 dark:text-amber-400', bg: 'bg-amber-50 dark:bg-amber-500/10' }
        : { stroke: '#ef4444', text: 'text-red-600 dark:text-red-400', bg: 'bg-red-50 dark:bg-red-500/10' };

  return (
    <div className={`relative w-14 h-14 rounded-full flex items-center justify-center shrink-0 ${tone.bg}`}>
      <svg className="w-14 h-14 -rotate-90" viewBox="0 0 60 60" aria-hidden="true">
        <circle
          cx="30"
          cy="30"
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth="4.5"
          className="text-slate-200 dark:text-slate-800"
        />
        <circle
          cx="30"
          cy="30"
          r={radius}
          fill="none"
          stroke={tone.stroke}
          strokeWidth="4.5"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          className="transition-all duration-300 ease-out"
        />
      </svg>
      <span className={`absolute text-sm font-black tabular-nums ${tone.text}`}>
        {clamped}
      </span>
    </div>
  );
}

function StatusIcon({ status }: { status: SeoCheckItem['status'] }) {
  if (status === 'pass') return <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />;
  if (status === 'warn') return <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />;
  return <XCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />;
}

export function SeoRankPanel({
  title,
  slug,
  categorySlug,
  excerpt,
  content,
  metaTitle,
  metaDescription,
  focusKeyword,
  featuredImageUrl,
  photoCredit,
  tags,
  onMetaTitleChange,
  onMetaDescriptionChange,
  onFocusKeywordChange,
  onApplyTags,
  onApplySlug,
  onApplyContent,
  onApplyExcerpt,
  onApplyPhotoCredit,
  defaultOpen = true,
  compact = false,
}: SeoRankPanelProps) {
  const [open, setOpen] = React.useState(defaultOpen);
  const [isOptimizing, setIsOptimizing] = React.useState(false);
  const [lastSummary, setLastSummary] = React.useState<{
    applied: string[];
    remaining: string[];
    score: number;
    passedCount: number;
    totalCount: number;
  } | null>(null);

  const audit = React.useMemo(
    () =>
      evaluateArticleSeo({
        title,
        slug,
        excerpt,
        content,
        metaTitle,
        metaDescription,
        focusKeyword,
        featuredImageUrl,
        photoCredit,
        tags,
      }),
    [
      title,
      slug,
      excerpt,
      content,
      metaTitle,
      metaDescription,
      focusKeyword,
      featuredImageUrl,
      photoCredit,
      tags,
    ]
  );

  const gradeBadge =
    audit.grade === 'good'
      ? {
          label: 'Strong · 80+',
          cls: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300',
        }
      : audit.grade === 'fair'
        ? {
            label: 'Needs Work',
            cls: 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300',
          }
        : {
            label: 'Weak SEO',
            cls: 'bg-red-100 text-red-800 dark:bg-red-500/20 dark:text-red-300',
          };

  const titleLen = metaTitle.length;
  const descLen = metaDescription.length;

  const applyLocalSeoFallback = () => {
    const enforced = enforceSeo100({
      title,
      slug,
      categorySlug,
      excerpt,
      content,
      metaTitle,
      metaDescription,
      focusKeyword,
      featuredImageUrl,
      photoCredit,
      tags,
    });
    onFocusKeywordChange(enforced.focusKeyword);
    onMetaTitleChange(enforced.metaTitle);
    onMetaDescriptionChange(enforced.metaDescription);
    if (onApplyExcerpt && enforced.excerpt) onApplyExcerpt(enforced.excerpt);
    if (onApplyPhotoCredit && enforced.photoCredit && !photoCredit.trim()) {
      onApplyPhotoCredit(enforced.photoCredit);
    }
    if (onApplyContent && enforced.content && enforced.content !== content) {
      onApplyContent(enforced.content);
    }
    const post = evaluateArticleSeo({
      title,
      slug,
      excerpt: enforced.excerpt,
      content: enforced.content,
      metaTitle: enforced.metaTitle,
      metaDescription: enforced.metaDescription,
      focusKeyword: enforced.focusKeyword,
      featuredImageUrl,
      photoCredit: enforced.photoCredit,
      tags: enforced.tags,
    });
    setLastSummary({
      applied: enforced.appliedFixes,
      remaining: enforced.remainingManualFixes,
      score: post.score,
      passedCount: post.passedCount,
      totalCount: post.totalCount,
    });
    toast.success(`Auto SEO लागू: ${post.score}/100 (${post.passedCount}/${post.totalCount} जाँच पास)`);
  };

  const handleAiOptimize = async () => {
    if (title.trim().length < 4) {
      toast.error('पहले खबर का शीर्षक (Title) लिखें');
      return;
    }
    setIsOptimizing(true);
    try {
      const res = await fetch('/api/admin/ai/seo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          content,
          excerpt,
          slug,
          categorySlug,
          featuredImageUrl,
          photoCredit,
          focusKeyword,
          tags,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json) {
        applyLocalSeoFallback();
        return;
      }

      if (typeof json.focusKeyword === 'string' && json.focusKeyword.trim()) {
        onFocusKeywordChange(json.focusKeyword.trim());
      }
      if (typeof json.metaTitle === 'string' && json.metaTitle.trim()) {
        onMetaTitleChange(json.metaTitle.trim().slice(0, 65));
      }
      if (typeof json.metaDescription === 'string' && json.metaDescription.trim()) {
        onMetaDescriptionChange(json.metaDescription.trim().slice(0, 160));
      }
      if (onApplyTags && Array.isArray(json.tags) && json.tags.length > 0) {
        onApplyTags(Array.from(new Set([...tags, ...json.tags])).slice(0, 10));
      }
      if (onApplySlug && typeof json.slug === 'string' && json.slug.trim() && !containsNonAscii(json.slug)) {
        onApplySlug(json.slug.trim());
      }
      if (onApplyExcerpt && typeof json.excerpt === 'string' && json.excerpt.trim() && excerpt.trim().length < 30) {
        onApplyExcerpt(json.excerpt.trim());
      }
      if (onApplyPhotoCredit && typeof json.photoCredit === 'string' && json.photoCredit.trim() && !photoCredit.trim()) {
        onApplyPhotoCredit(json.photoCredit.trim());
      }
      if (
        onApplyContent &&
        typeof json.optimizedContent === 'string' &&
        json.optimizedContent.trim() &&
        json.optimizedContent !== content
      ) {
        onApplyContent(json.optimizedContent);
      }

      const appliedList = Array.isArray(json.appliedFixes)
        ? json.appliedFixes.filter((x: unknown): x is string => typeof x === 'string')
        : [];
      const remList = Array.isArray(json.remainingManualFixes)
        ? json.remainingManualFixes.filter((x: unknown): x is string => typeof x === 'string')
        : [];
      setLastSummary({
        applied: appliedList,
        remaining: remList,
        score: Number(json.seoScore ?? audit.score),
        passedCount: Number(json.passedCount ?? audit.passedCount),
        totalCount: Number(json.totalCount ?? audit.totalCount),
      });

      toast.success(
        `AI SEO Optimize पूर्ण: ${json.beforeScore ?? audit.score} → ${json.seoScore ?? audit.score}/100 (${json.passedCount ?? audit.passedCount}/${json.totalCount ?? audit.totalCount} पास)`
      );
    } catch {
      applyLocalSeoFallback();
    } finally {
      setIsOptimizing(false);
    }
  };

  const groups: SeoCheckGroup[] = ['basic', 'additional', 'readability'];

  return (
    <section className="rounded-2xl border border-slate-200/80 dark:border-[#1F2D45] bg-white dark:bg-[#0D1526] shadow-sm overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 hover:bg-slate-50/70 dark:hover:bg-white/[0.02] transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-3 min-w-0">
          <ScoreRing score={audit.score} />
          <div className="text-left min-w-0">
            <p className="text-sm font-extrabold text-[#101A2C] dark:text-white leading-tight flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5">
                <SearchCheck className="w-4 h-4 text-[#D71920]" />
                SEO Rank Math
              </span>
              <span className={`text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full ${gradeBadge.cls}`}>
                {gradeBadge.label}
              </span>
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              {audit.passedCount}/{audit.totalCount} जाँच पास · {audit.wordCount} शब्द
              {focusKeyword ? ` · "${focusKeyword}"` : ''}
            </p>
          </div>
        </div>
        {open ? (
          <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
        ) : (
          <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
        )}
      </button>

      {open && (
        <div className="px-4 sm:px-5 pb-5 pt-4 border-t border-slate-100 dark:border-[#1F2D45] space-y-5">
          {/* Focus Keyword + AI Optimize */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-[10.5px] font-black uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <Target className="w-3.5 h-3.5 text-[#D71920]" /> Focus Keyword (मुख्य कीवर्ड)
              </label>
              <button
                type="button"
                onClick={() => void handleAiOptimize()}
                disabled={isOptimizing || title.trim().length < 4}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold bg-[#D71920] hover:bg-[#AE1218] text-white shadow-sm disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                {isOptimizing && <Loader2 className="w-3 h-3 animate-spin" />}
                {isOptimizing ? 'खबर पढ़कर 100 बना रहा...' : 'AI Optimize SEO 100'}
              </button>
            </div>
            <input
              type="text"
              value={focusKeyword}
              onChange={(e) => onFocusKeywordChange(e.target.value)}
              maxLength={100}
              placeholder="जैसे: झारखंड बजट 2026, G20 Summit, लाहौर रेलवे प्रदर्शन"
              className="w-full px-3.5 py-2.5 text-sm font-medium rounded-xl border border-slate-200 dark:border-[#24344F] bg-slate-50/80 dark:bg-[#0B1220] text-[#101A2C] dark:text-slate-100 placeholder:text-slate-400 focus:bg-white dark:focus:bg-[#0B1220] focus:border-[#D71920] focus:ring-2 focus:ring-[#D71920]/15 outline-none transition-all"
            />
            {lastSummary && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/80 p-3 space-y-1.5 text-[11px]">
                <p className="font-black text-emerald-800">
                  स्कोर: {lastSummary.score}/100 ({lastSummary.passedCount}/{lastSummary.totalCount} जाँच पास)
                </p>
                {lastSummary.applied.length > 0 && (
                  <p className="text-emerald-700 leading-snug">
                    लागू सुधार: {lastSummary.applied.join(' · ')}
                  </p>
                )}
                {lastSummary.remaining.length > 0 && (
                  <p className="text-amber-800 font-semibold leading-snug pt-0.5 border-t border-emerald-200/80">
                    शेष (मैन्युअल): {lastSummary.remaining.join(' · ')}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Live Google Search Snippet Preview */}
          <div className="rounded-xl border border-slate-200 dark:border-[#24344F] bg-slate-50/80 dark:bg-[#0B1220] p-3.5 space-y-1">
            <div className="flex items-center gap-2 mb-1">
              <img
                src="/logo.png"
                alt="Khabar Cut"
                className="w-6 h-6 rounded-full object-contain bg-white border border-slate-200 shrink-0"
              />
              <div className="min-w-0 leading-tight">
                <p className="text-[11px] font-bold text-[#101A2C] dark:text-slate-200">
                  Khabar Cut News
                </p>
                <p className="text-[10px] text-slate-500 truncate">
                  https://khabarcut.in › {categorySlug} › {slug || 'clean-english-seo-slug'}
                </p>
              </div>
            </div>
            <p className="text-[14.5px] font-semibold text-[#1a0dab] dark:text-blue-400 line-clamp-1">
              {metaTitle || title || 'Your article headline appears here in Google'}
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
              {metaDescription ||
                excerpt ||
                'Add a crisp Meta Description (110–160 chars) so Google displays a compelling summary.'}
            </p>
          </div>

          {/* Meta Title & Meta Description Inputs */}
          <div className="grid grid-cols-1 gap-3.5">
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <label className="font-black uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400">
                  Meta Title
                </label>
                <span
                  className={`font-bold tabular-nums ${
                    titleLen >= 35 && titleLen <= 65
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : titleLen > 65
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-slate-400'
                  }`}
                >
                  {titleLen}/70 {titleLen >= 35 && titleLen <= 65 ? '✓ आदर्श' : '(35–65)'}
                </span>
              </div>
              <input
                type="text"
                value={metaTitle}
                onChange={(e) => onMetaTitleChange(e.target.value)}
                placeholder={title || 'SEO headline for Google…'}
                maxLength={70}
                className="w-full px-3.5 py-2 text-xs sm:text-sm rounded-xl border border-slate-200 dark:border-[#24344F] bg-slate-50/70 dark:bg-[#0B1220] text-[#101A2C] dark:text-slate-100 placeholder:text-slate-400 focus:bg-white dark:focus:bg-white focus:border-[#D71920] outline-none transition-all"
              />
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <label className="font-black uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400">
                  Meta Description
                </label>
                <span
                  className={`font-bold tabular-nums ${
                    descLen >= 110 && descLen <= 160
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : descLen > 160
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-slate-400'
                  }`}
                >
                  {descLen}/200 {descLen >= 110 && descLen <= 160 ? '✓ आदर्श' : '(110–160)'}
                </span>
              </div>
              <textarea
                value={metaDescription}
                onChange={(e) => onMetaDescriptionChange(e.target.value)}
                placeholder={excerpt || 'Ideal 110–160 chars summarizing the key news fact with focus keyword…'}
                rows={compact ? 3 : 2}
                maxLength={200}
                className="w-full px-3.5 py-2 text-xs sm:text-sm rounded-xl border border-slate-200 dark:border-[#24344F] bg-slate-50/70 dark:bg-[#0B1220] text-[#101A2C] dark:text-slate-100 placeholder:text-slate-400 focus:bg-white dark:focus:bg-white focus:border-[#D71920] outline-none transition-all resize-none"
              />
            </div>
          </div>

          {/* 14-Check Live Rank Math Checklist */}
          <div className="space-y-3.5 pt-2 border-t border-slate-100 dark:border-[#1F2D45]">
            {groups.map((grp) => {
              const items = audit.checks.filter((c) => c.group === grp);
              const grpPts = items.reduce((s, c) => s + c.points, 0);
              const grpMax = items.reduce((s, c) => s + c.maxPoints, 0);
              return (
                <div key={grp} className="space-y-1.5">
                  <div className="flex items-center justify-between text-[10.5px] font-black uppercase tracking-[0.1em] text-slate-500 dark:text-slate-400">
                    <span>{GROUP_LABELS[grp]}</span>
                    <span className="tabular-nums text-[#101A2C] dark:text-slate-200">
                      {grpPts}/{grpMax}
                    </span>
                  </div>
                  <ul className="space-y-1.5">
                    {items.map((item) => (
                      <li
                        key={item.id}
                        className="flex items-start gap-2 rounded-lg px-2.5 py-1.5 bg-slate-50/70 dark:bg-white/[0.02] border border-slate-100 dark:border-[#1F2D45]"
                      >
                        <StatusIcon status={item.status} />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-[11.5px] font-bold text-[#101A2C] dark:text-slate-100 leading-snug">
                              {item.label}
                            </p>
                            <span className="text-[10px] font-black tabular-nums text-slate-400 shrink-0">
                              {item.points}/{item.maxPoints}
                            </span>
                          </div>
                          <p className="text-[10.5px] text-slate-500 dark:text-slate-400 leading-snug mt-0.5">
                            {item.detail}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
