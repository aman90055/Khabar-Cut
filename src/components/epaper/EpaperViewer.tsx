'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Portal } from '@/components/ui/portal';
import {
  ChevronLeft,
  ChevronRight,
  Printer,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  X,
  Scissors,
  Share2,
  Copy,
  Check,
  ExternalLink,
  Calendar,
  BookOpen,
} from 'lucide-react';
import { toast } from 'sonner';
import type { EpaperArticle, EpaperPageData } from '@/lib/epaper-parser';
import { getCityDateline } from '@/lib/epaper-parser';
import { siteConfig } from '@/config/site';

interface MarketQuoteRow {
  id: string;
  label: string;
  value: string;
  changePct: string;
  isPositive: boolean;
}

interface EpaperViewerProps {
  pages: EpaperPageData[];
  todayHindi: string;
  todayShort: string;
  editionNumber: number;
  selectedDate?: string;
}

const EDITION_SHORTCUTS = [
  { label: 'राष्ट्रीय संस्करण', editionSlug: 'front' },
  { label: 'देश', editionSlug: 'national' },
  { label: 'झारखंड व राज्य', editionSlug: 'states' },
  { label: 'बिज़नेस व बाज़ार', editionSlug: 'business' },
  { label: 'खेल विशेष', editionSlug: 'sports' },
  { label: 'टेक व शिक्षा', editionSlug: 'tech-edu' },
];

function ClipBox({
  article,
  onOpen,
  className = '',
  children,
}: {
  article: EpaperArticle;
  onOpen: (a: EpaperArticle) => void;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={() => onOpen(article)}
      className={`group relative block w-full text-left transition-colors hover:bg-[#FFFDF5] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D71920] hover:outline hover:outline-1 hover:outline-dashed hover:outline-[#D71920] p-2 -m-2 cursor-pointer ${className}`}
      title="पूरी खबर की कटिंग पढ़ने के लिए क्लिक करें"
    >
      <span className="no-print pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity absolute top-1 right-1 z-10 inline-flex items-center gap-1 bg-[#D71920] text-white text-[9px] font-sans font-bold px-1.5 py-0.5 shadow-sm">
        <Scissors className="w-2.5 h-2.5" /> कटिंग पढ़ें
      </span>
      {children}
    </button>
  );
}

function DropCapParagraph({ text, dateline }: { text: string; dateline?: string }) {
  const firstChar = text.charAt(0);
  const rest = text.slice(1);
  return (
    <p className="epaper-justified text-[13px] leading-[1.68] text-[#1c1c1c]">
      {dateline ? (
        <>
          <strong className="font-bold text-[#000]">{dateline}: </strong>
          {text}
        </>
      ) : (
        <>
          <span className="float-left text-[40px] leading-[0.82] font-black pr-1.5 pt-1 text-[#111]">
            {firstChar}
          </span>
          {rest}
        </>
      )}
    </p>
  );
}

export function EpaperViewer({
  pages,
  todayHindi,
  todayShort,
  editionNumber,
  selectedDate,
}: EpaperViewerProps) {
  const router = useRouter();
  const [pageIdx, setPageIdx] = React.useState(0);
  const [zoom, setZoom] = React.useState(100);
  const [activeClip, setActiveClip] = React.useState<EpaperArticle | null>(null);
  const [copied, setCopied] = React.useState(false);
  const [editionShared, setEditionShared] = React.useState(false);
  const [marketQuotes, setMarketQuotes] = React.useState<MarketQuoteRow[]>([]);
  const [marketUpdated, setMarketUpdated] = React.useState<string>('');
  const [marketWeather, setMarketWeather] = React.useState<string>('');

  const handleShareEdition = async () => {
    const shareUrl = selectedDate
      ? `${siteConfig.url}/epaper?date=${encodeURIComponent(selectedDate)}`
      : `${siteConfig.url}/epaper`;
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function' && window.innerWidth < 768) {
        await navigator.share({
          title: `खबर कट दैनिक ई-पेपर (${todayShort})`,
          url: shareUrl,
        });
        return;
      }
      await navigator.clipboard.writeText(shareUrl);
      setEditionShared(true);
      toast.success('ई-पेपर लिंक कॉपी हो गया!');
      setTimeout(() => setEditionShared(false), 2000);
    } catch {
      toast.error('लिंक शेयर नहीं हो सका');
    }
  };

  const currentPage = pages[pageIdx] || pages[0];
  const isFrontPage = currentPage?.pageNumber === 1;

  // Real live market & weather data for Ear Panel / Page 6 newspaper table
  React.useEffect(() => {
    let alive = true;
    fetch('/api/public/live-market?city=ranchi', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (!alive || !json) return;
        if (Array.isArray(json.quotes)) {
          setMarketQuotes(json.quotes.slice(0, 6));
        }
        if (json.updatedIst) setMarketUpdated(json.updatedIst);
        if (json.weather?.cityName && json.weather?.tempC !== null && json.weather?.tempC !== undefined) {
          setMarketWeather(`${json.weather.cityName} ${json.weather.tempC}°C`);
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  // Keyboard navigation (Left/Right arrows flip pages, Escape closes clip modal)
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && activeClip) {
        setActiveClip(null);
      } else if (!activeClip && e.key === 'ArrowRight') {
        setPageIdx((i) => Math.min(pages.length - 1, i + 1));
      } else if (!activeClip && e.key === 'ArrowLeft') {
        setPageIdx((i) => Math.max(0, i - 1));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeClip, pages.length]);

  const goToPage = (idx: number) => {
    const clamped = Math.max(0, Math.min(pages.length - 1, idx));
    setPageIdx(clamped);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleCopyLink = async (article: EpaperArticle) => {
    const url = `${siteConfig.url}/${article.categorySlug}/${article.slug}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      toast.success('खबर का लिंक कॉपी हो गया!');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('लिंक कॉपी नहीं हो सका');
    }
  };

  if (!currentPage) return null;

  const arts = currentPage.articles;
  const scaleWidth = Math.round(1180 * (zoom / 100));
  const availableShortcuts = EDITION_SHORTCUTS
    .map((ed) => ({
      label: ed.label,
      pageIdx: pages.findIndex((pg) => pg.editionSlug === ed.editionSlug),
    }))
    .filter((ed) => ed.pageIdx >= 0);

  return (
    <div className="min-h-screen bg-[#F4F5F7]">
      {/* ── Sticky E-Paper Control Toolbar (Clean White + Red Liquid UI, Hidden in Print) ── */}
      <div className="no-print sticky top-16 lg:top-[108px] z-30 bg-white/95 backdrop-blur-md text-[#171A21] border-b border-slate-200 shadow-xs">
        <div className="mx-auto max-w-[1440px] px-3 sm:px-5 py-2 flex flex-wrap lg:flex-nowrap items-center justify-between gap-2">
          {/* Left: Edition Selector */}
          <div className="flex items-center gap-2 min-w-0">
            <BookOpen className="w-4 h-4 text-[#D71920] shrink-0" />
            <span className="hidden sm:inline text-xs font-extrabold tracking-wide text-[#D71920] whitespace-nowrap">
              दैनिक ई-पेपर
            </span>
            <select
              aria-label="संस्करण चुनें"
              value={pageIdx}
              onChange={(e) => goToPage(Number(e.target.value))}
              className="bg-slate-50 border border-slate-200 text-[#171A21] text-xs font-bold rounded-lg px-2.5 py-1.5 outline-none focus:border-[#D71920] cursor-pointer max-w-[155px] sm:max-w-none"
            >
              {pages.map((pg, idx) => (
                <option key={pg.pageNumber} value={idx}>
                  पृष्ठ {pg.pageNumber} — {pg.label}
                </option>
              ))}
            </select>
            {availableShortcuts.length > 1 && (
              <div className="hidden xl:flex items-center gap-1 pl-2 border-l border-slate-200">
                {availableShortcuts.map((ed) => (
                  <button
                    key={ed.label}
                    type="button"
                    onClick={() => goToPage(ed.pageIdx)}
                    className={`px-2.5 py-1 text-[11px] font-bold rounded-full transition-colors cursor-pointer whitespace-nowrap ${
                      pageIdx === ed.pageIdx
                        ? 'bg-[#D71920] text-white shadow-xs'
                        : 'text-slate-600 hover:bg-red-50 hover:text-[#D71920]'
                    }`}
                  >
                    {ed.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Center: Page Flipper */}
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => goToPage(pageIdx - 1)}
              disabled={pageIdx === 0}
              aria-label="पिछला पृष्ठ"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-red-50 hover:text-[#D71920] text-[#171A21] disabled:opacity-40 text-xs font-bold cursor-pointer disabled:cursor-not-allowed transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
              <span className="hidden sm:inline">पिछला</span>
            </button>
            <span className="px-2 text-xs font-extrabold text-[#171A21] tabular-nums whitespace-nowrap">
              {currentPage.pageNumber} / {pages.length}
            </span>
            <button
              type="button"
              onClick={() => goToPage(pageIdx + 1)}
              disabled={pageIdx === pages.length - 1}
              aria-label="अगला पृष्ठ"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-red-50 hover:text-[#D71920] text-[#171A21] disabled:opacity-40 text-xs font-bold cursor-pointer disabled:cursor-not-allowed transition-colors"
            >
              <span className="hidden sm:inline">अगला</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Right: Issue Date, Zoom, Share & Print */}
          <div className="flex items-center gap-1.5 shrink-0">
            {selectedDate && (
              <label className="hidden sm:inline-flex items-center gap-1.5 bg-slate-50 rounded-lg px-2 py-1 text-[11px] font-bold text-[#171A21] border border-slate-200">
                <Calendar className="w-3.5 h-3.5 text-[#D71920] shrink-0" />
                <input
                  type="date"
                  aria-label="ई-पेपर तारीख चुनें"
                  value={selectedDate}
                  max={new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date())}
                  onChange={(e) => {
                    const nextDate = e.target.value;
                    if (nextDate && /^\d{4}-\d{2}-\d{2}$/.test(nextDate)) {
                      router.push(`/epaper?date=${nextDate}`);
                    }
                  }}
                  className="bg-transparent text-[#171A21] text-[11px] font-bold outline-none cursor-pointer"
                />
              </label>
            )}

            <div className="hidden md:flex items-center bg-slate-100 rounded-lg overflow-hidden border border-slate-200/80">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(75, z - 15))}
                aria-label="ज़ूम आउट"
                className="p-1.5 text-slate-700 hover:bg-white hover:text-[#D71920] cursor-pointer transition-colors"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="px-2 text-[11px] font-bold text-[#171A21] tabular-nums">{zoom}%</span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(145, z + 15))}
                aria-label="ज़ूम इन"
                className="p-1.5 text-slate-700 hover:bg-white hover:text-[#D71920] cursor-pointer transition-colors"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              {zoom !== 100 && (
                <button
                  type="button"
                  onClick={() => setZoom(100)}
                  aria-label="रीसेट ज़ूम"
                  className="p-1.5 text-slate-700 hover:bg-white hover:text-[#D71920] border-l border-slate-200 cursor-pointer transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => void handleShareEdition()}
              aria-label="ई-पेपर शेयर करें"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 hover:border-[#D71920]/40 hover:text-[#D71920] text-[#171A21] text-xs font-bold cursor-pointer whitespace-nowrap transition-colors"
            >
              {editionShared ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Share2 className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">{editionShared ? 'कॉपी' : 'शेयर'}</span>
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#D71920] hover:bg-[#AE1218] text-white text-xs font-extrabold shadow-xs cursor-pointer whitespace-nowrap transition-colors"
            >
              <Printer className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">प्रिंट / PDF</span>
            </button>
          </div>
        </div>
      </div>

      {/* ── Desk Canvas Holding Physical Broadsheet Sheet ── */}
      <div className="epaper-desk overflow-x-auto py-4 sm:py-8 px-2 sm:px-6">
        <article
          className="epaper-sheet mx-auto shadow-[0_18px_60px_rgba(0,0,0,0.45)] border border-[#1a1a1a] p-4 sm:p-7 lg:p-9 transition-all duration-200"
          style={{
            width: '100%',
            maxWidth: `${scaleWidth}px`,
            fontFamily: 'var(--font-epaper-serif), "Noto Sans Devanagari", Georgia, serif',
          }}
        >
          {/* ════════════════ FRONT PAGE MASTHEAD ════════════════ */}
          {isFrontPage ? (
            <header className="mb-5">
              {/* Top tiny info rule */}
              <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px] font-sans font-bold text-[#2b2b2b] border-b border-[#141414] pb-1.5 mb-3">
                <span className="inline-flex items-center gap-1">
                  <Calendar className="w-3 h-3 text-[#B91C1C]" />
                  {todayHindi}
                </span>
                <span className="tracking-wider uppercase text-[#141414]">
                  रांची • पटना • लखनऊ • दिल्ली • मुंबई
                </span>
                <span>मूल्य: निःशुल्क डिजिटल संस्करण · पृष्ठ {pages.length}</span>
              </div>

              {/* Ear Panels + Giant Masthead */}
              <div className="grid grid-cols-1 md:grid-cols-12 items-center gap-3 border-b-[3px] border-double border-[#141414] pb-4">
                {/* Left Ear Panel */}
                <div className="hidden md:block md:col-span-3 border border-[#141414] bg-[#F2ECDD] p-2.5 text-center space-y-1">
                  <p className="font-sans text-[10px] font-extrabold uppercase tracking-wider text-[#B91C1C]">
                    स्थापना 2024 • वर्ष 3 • अंक {editionNumber}
                  </p>
                  <p className="text-[11px] font-bold leading-snug text-[#141414]">
                    देश की सबसे तेज़, निष्पक्ष और सत्यापित डिजिटल पत्रकारिता
                  </p>
                  {marketWeather && (
                    <p className="font-sans text-[10px] font-semibold text-[#333] border-t border-[#141414]/25 pt-1">
                      मौसम: {marketWeather}
                    </p>
                  )}
                </div>

                {/* Center Classic Broadsheet Masthead */}
                <div className="md:col-span-6 text-center space-y-1">
                  <div className="flex items-center justify-center gap-3">
                    <img
                      src="/logo.png"
                      alt="Khabar Cut"
                      className="w-11 h-11 sm:w-14 sm:h-14 object-contain grayscale contrast-125"
                    />
                    <h1 className="text-[42px] sm:text-[62px] lg:text-[72px] font-extrabold tracking-tight leading-none text-[#111111]">
                      खबर कट
                    </h1>
                  </div>
                  <p className="font-sans text-[10px] sm:text-[11px] font-extrabold tracking-[0.28em] text-[#B91C1C] uppercase">
                    FAST • FACTUAL • FEARLESS
                  </p>
                  <p className="text-[11px] text-[#333] font-medium">
                    राष्ट्रीय दैनिक समाचार पत्र · संपादक: अमन विश्वकर्मा
                  </p>
                </div>

                {/* Right Ear Panel */}
                <div className="hidden md:block md:col-span-3 border border-[#141414] bg-[#F2ECDD] p-2.5 text-center space-y-1">
                  <p className="font-sans text-[10px] font-extrabold uppercase tracking-wider text-[#141414]">
                    आज के मुख्य अंक में
                  </p>
                  <ul className="text-[11px] leading-snug text-[#222] space-y-0.5 text-left pl-2">
                    <li>• देश व संसद रिपोर्ट — <strong>पृष्ठ 2</strong></li>
                    <li>• राजनीति व न्यायालय — <strong>पृष्ठ 3</strong></li>
                    <li>• सर्राफा व शेयर भाव — <strong>पृष्ठ 6</strong></li>
                  </ul>
                </div>
              </div>

              {/* Crimson Edition Ribbon */}
              <div className="bg-[#B91C1C] text-white font-sans text-[10.5px] font-bold px-3 py-1 flex flex-wrap items-center justify-between gap-2 mt-1">
                <span>राष्ट्रीय मुख्य संस्करण · www.khabarcut.in</span>
                <span>संपर्क: {siteConfig.publisherEmail} · किसी भी खबर बॉक्स पर क्लिक कर कटिंग पढ़ें</span>
              </div>
            </header>
          ) : (
            /* ════════════════ INNER PAGE FOLIO HEADER ════════════════ */
            <header className="mb-5 pb-2 border-b-[3px] border-double border-[#141414]">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="inline-flex items-center justify-center w-9 h-9 bg-[#141414] text-[#FAF6EC] font-sans text-lg font-black">
                    {currentPage.pageNumber}
                  </span>
                  <div>
                    <p className="font-sans text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#B91C1C]">
                      {currentPage.sectionKicker}
                    </p>
                    <h1 className="text-2xl sm:text-3xl font-extrabold text-[#111] leading-tight">
                      {currentPage.label}
                    </h1>
                  </div>
                </div>

                <div className="text-right font-sans text-[11px] text-[#333] leading-snug">
                  <p className="font-black text-[#141414] tracking-wide">खबर कट — राष्ट्रीय दैनिक</p>
                  <p>{todayHindi}</p>
                </div>
              </div>
            </header>
          )}

          {/* ════════════════ FRONT PAGE BROADSHEET LAYOUT ════════════════ */}
          {isFrontPage && arts.length > 0 ? (
            <div className="space-y-5">
              {/* Skybox / Anchor Teaser Strip (only when enough stories exist to avoid undefined crash) */}
              {arts.length >= 6 && (() => {
                const skyboxItems = [
                  { art: arts[6] || arts[3], refPage: 'देश • पृष्ठ 2' },
                  { art: arts[7] || arts[4], refPage: 'राजनीति • पृष्ठ 3' },
                  { art: arts[8] || arts[5], refPage: 'विश्व • पृष्ठ 4' },
                ].filter((item): item is { art: EpaperArticle; refPage: string } => Boolean(item.art));

                if (skyboxItems.length === 0) return null;

                return (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-0 border-b border-[#141414] pb-4 sm:divide-x divide-[#141414]/40">
                    {skyboxItems.map(({ art, refPage }, idx) => (
                      <div key={`${art.id}-${idx}`} className={idx === 0 ? 'sm:pr-3 pb-3 sm:pb-0' : idx === 1 ? 'sm:px-3 pb-3 sm:pb-0' : 'sm:pl-3'}>
                        <ClipBox article={art} onOpen={setActiveClip}>
                          <div className="flex gap-2.5 items-start">
                            <img
                              src={art.imageUrl}
                              alt={art.imageAlt}
                              className="w-16 h-12 object-cover border border-[#141414]/60 shrink-0"
                            />
                            <div className="min-w-0">
                              <span className="font-sans block text-[9.5px] font-extrabold uppercase text-[#B91C1C]">
                                {refPage}
                              </span>
                              <h3 className="text-[12.5px] font-bold leading-snug text-[#111] line-clamp-2">
                                {art.title}
                              </h3>
                            </div>
                          </div>
                        </ClipBox>
                      </div>
                    ))}
                  </div>
                );
              })()}

              {/* MAIN BROADSHEET FOLD: 12-Col Grid (Lead 8 Cols + Side Column 4 Cols) */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-0">
                {/* Main Lead Story (Cols 1-8) */}
                <div className="lg:col-span-8 lg:pr-5 lg:border-r border-[#141414]">
                  <ClipBox article={arts[0]} onOpen={setActiveClip}>
                    <div className="space-y-3">
                      <div className="flex items-center gap-2 font-sans text-[11px] font-extrabold uppercase tracking-wider">
                        <span className="bg-[#B91C1C] text-white px-2 py-0.5">{arts[0].categoryLabel}</span>
                        <span className="text-[#141414]">बैनर मुख्य समाचार</span>
                      </div>

                      <h2 className="text-[28px] sm:text-[36px] lg:text-[42px] font-extrabold leading-[1.18] tracking-tight text-[#0d0d0d]">
                        {arts[0].title}
                      </h2>

                      {arts[0].excerpt && (
                        <p className="text-[15px] sm:text-[16px] font-semibold leading-snug text-[#2d2d2d] border-y border-[#141414]/25 py-2">
                          {arts[0].excerpt}
                        </p>
                      )}

                      <figure className="space-y-1">
                        <img
                          src={arts[0].imageUrl}
                          alt={arts[0].imageAlt}
                          className="w-full aspect-[16/9] object-cover border border-[#141414]"
                        />
                        <figcaption className="font-sans text-[10px] text-[#444] flex justify-between border-b border-[#141414]/20 pb-1">
                          <span>फोटो कैप्शन: {arts[0].title.slice(0, 75)}</span>
                          <span className="font-bold shrink-0 pl-2">{arts[0].authorName}</span>
                        </figcaption>
                      </figure>

                      {/* Real Multi-Column Justified Newspaper Prose */}
                      <div className="sm:columns-2 gap-5 space-y-2.5 [column-rule:1px_solid_rgba(20,20,20,0.22)] pt-1">
                        <DropCapParagraph
                          text={arts[0].paragraphs[0] || arts[0].excerpt}
                          dateline={getCityDateline(arts[0].categorySlug)}
                        />
                        {arts[0].paragraphs.slice(1, 3).map((para, i) => (
                          <p key={i} className="epaper-justified text-[13px] leading-[1.68] text-[#1c1c1c]">
                            {para}
                          </p>
                        ))}
                      </div>
                    </div>
                  </ClipBox>
                </div>

                {/* Right Vertical Sidebar Column (Cols 9-12) */}
                <div className="lg:col-span-4 lg:pl-5 flex flex-col gap-4">
                  <div className="bg-[#141414] text-[#FAF6EC] font-sans text-[11px] font-extrabold uppercase tracking-[0.14em] px-3 py-1.5 text-center">
                    प्रमुख ख़बरें एक नज़र में
                  </div>

                  <div className="divide-y divide-[#141414]/35">
                    {arts.slice(1, 5).map((art) => (
                      <div key={art.id} className="py-3 first:pt-0 last:pb-0">
                        <ClipBox article={art} onOpen={setActiveClip}>
                          <span className="font-sans block text-[9.5px] font-extrabold uppercase text-[#B91C1C] mb-1">
                            {art.categoryLabel}
                          </span>
                          <h3 className="text-[16px] font-extrabold leading-snug text-[#111] mb-1.5">
                            {art.title}
                          </h3>
                          <div className="flex gap-2.5 items-start">
                            <img
                              src={art.imageUrl}
                              alt={art.imageAlt}
                              className="w-20 h-16 object-cover border border-[#141414]/70 shrink-0"
                            />
                            <p className="epaper-justified text-[12px] leading-[1.55] text-[#2b2b2b] line-clamp-4">
                              {art.excerpt}
                            </p>
                          </div>
                        </ClipBox>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Below-the-Fold 3-Column Broadsheet Row */}
              <div className="border-t-2 border-[#141414] pt-4 grid grid-cols-1 md:grid-cols-3 gap-5 md:gap-0 md:divide-x divide-[#141414]/45">
                {arts.slice(5, 8).map((art, i) => (
                  <div key={art.id} className={i === 0 ? 'md:pr-4' : i === 1 ? 'md:px-4' : 'md:pl-4'}>
                    <ClipBox article={art} onOpen={setActiveClip}>
                      <span className="font-sans block text-[10px] font-extrabold uppercase text-[#B91C1C] mb-1">
                        {art.categoryLabel}
                      </span>
                      <h3 className="text-[17px] font-extrabold leading-snug text-[#111] mb-2">
                        {art.title}
                      </h3>
                      <img
                        src={art.imageUrl}
                        alt={art.imageAlt}
                        className="w-full aspect-[16/10] object-cover border border-[#141414]/70 mb-2"
                      />
                      <p className="epaper-justified text-[12.5px] leading-[1.62] text-[#262626] line-clamp-4">
                        {art.paragraphs[0] || art.excerpt}
                      </p>
                    </ClipBox>
                  </div>
                ))}
              </div>

              {/* Bottom Editorial Strip + Corner Editorial Notice */}
              {arts.length > 8 && (
                <div className="border-t-[3px] border-double border-[#141414] pt-4 grid grid-cols-1 lg:grid-cols-12 gap-4">
                  <div className="lg:col-span-9 grid grid-cols-1 sm:grid-cols-2 gap-4 sm:divide-x divide-[#141414]/35">
                    {arts.slice(8, 10).map((art, idx) => (
                      <div key={art.id} className={idx === 1 ? 'sm:pl-4' : ''}>
                        <ClipBox article={art} onOpen={setActiveClip}>
                          <span className="font-sans text-[10px] font-extrabold uppercase text-[#B91C1C]">
                            {art.categoryLabel}
                          </span>
                          <h3 className="text-[15.5px] font-extrabold leading-snug text-[#111] mt-0.5 mb-1">
                            {art.title}
                          </h3>
                          <p className="epaper-justified text-[12px] leading-[1.55] text-[#2b2b2b] line-clamp-3">
                            {art.excerpt}
                          </p>
                        </ClipBox>
                      </div>
                    ))}
                  </div>
                  <div className="lg:col-span-3 border border-[#141414] bg-[#F2ECDD] p-3 flex flex-col justify-between">
                    <div>
                      <p className="font-sans text-[10px] font-black uppercase tracking-wider text-[#B91C1C] border-b border-[#141414]/30 pb-1 mb-1.5">
                        संपादकीय टिप्पणी
                      </p>
                      <p className="text-[11.5px] leading-relaxed text-[#222] epaper-justified">
                        खबर कट में प्रकाशित प्रत्येक रिपोर्ट संपादकीय सत्यापन और निष्पक्षता के मानकों का पालन करती है। किसी तथ्य संशोधन या शिकायत के लिए संपर्क करें।
                      </p>
                    </div>
                    <Link
                      href="/editorial-policy"
                      className="no-print font-sans text-[10.5px] font-bold text-[#B91C1C] hover:underline pt-2"
                    >
                      संपादकीय नीति पढ़ें →
                    </Link>
                  </div>
                </div>
              )}
            </div>
          ) : (
            /* ════════════════ INNER PAGES (2–8) BROADSHEET LAYOUT ════════════════ */
            <div className="space-y-6">
              {arts[0] && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 border-b-2 border-[#141414] pb-5">
                  <div className="lg:col-span-8 lg:pr-5 lg:border-r border-[#141414]/50">
                    <ClipBox article={arts[0]} onOpen={setActiveClip}>
                      <span className="font-sans inline-block bg-[#141414] text-[#FAF6EC] text-[10px] font-extrabold uppercase px-2 py-0.5 mb-2">
                        {arts[0].categoryLabel} • पृष्ठ मुख्य समाचार
                      </span>
                      <h2 className="text-2xl sm:text-3xl font-extrabold leading-[1.24] text-[#0d0d0d] mb-2.5">
                        {arts[0].title}
                      </h2>
                      <img
                        src={arts[0].imageUrl}
                        alt={arts[0].imageAlt}
                        className="w-full aspect-[16/9] object-cover border border-[#141414] mb-3"
                      />
                      <div className="sm:columns-2 gap-5 [column-rule:1px_solid_rgba(20,20,20,0.22)] space-y-2">
                        <DropCapParagraph
                          text={arts[0].paragraphs[0] || arts[0].excerpt}
                          dateline={getCityDateline(arts[0].categorySlug)}
                        />
                        {arts[0].paragraphs.slice(1, 3).map((para, idx) => (
                          <p key={idx} className="epaper-justified text-[13px] leading-[1.68] text-[#1c1c1c]">
                            {para}
                          </p>
                        ))}
                      </div>
                    </ClipBox>
                  </div>

                  {/* Right Side Box: Page 6 gets LIVE Market Table, others get Top Headlines */}
                  <div className="lg:col-span-4 space-y-4">
                    {currentPage.pageNumber === 6 && (
                      <div className="border-2 border-[#141414] bg-[#F2ECDD]">
                        <div className="bg-[#141414] text-[#FAF6EC] px-3 py-1.5 font-sans text-[10.5px] font-extrabold uppercase tracking-wider flex justify-between">
                          <span>सर्राफा व शेयर बाज़ार भाव</span>
                          <span className="text-red-400">LIVE</span>
                        </div>
                        {marketQuotes.length > 0 ? (
                          <table className="w-full text-[11.5px] font-sans border-collapse">
                            <thead>
                              <tr className="border-b border-[#141414] bg-[#EAE2CE] text-left">
                                <th className="py-1.5 px-2.5 font-bold">सूचकांक / धातु</th>
                                <th className="py-1.5 px-2 text-right font-bold">भाव</th>
                                <th className="py-1.5 px-2.5 text-right font-bold">बदलाव</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#141414]/20">
                              {marketQuotes.map((q) => (
                                <tr key={q.id}>
                                  <td className="py-1.5 px-2.5 font-semibold text-[#111]">{q.label}</td>
                                  <td className="py-1.5 px-2 text-right font-bold tabular-nums">{q.value}</td>
                                  <td className={`py-1.5 px-2.5 text-right font-bold tabular-nums ${q.isPositive ? 'text-emerald-800' : 'text-[#B91C1C]'}`}>
                                    {q.changePct}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        ) : (
                          <p className="p-3 text-[11px] font-sans text-[#444]">ताज़ा लाइव भाव लोड हो रहे हैं…</p>
                        )}
                        {marketUpdated && (
                          <p className="px-2.5 py-1 text-[9.5px] font-sans text-[#444] border-t border-[#141414]/20 text-right">
                            अपडेट: {marketUpdated}
                          </p>
                        )}
                      </div>
                    )}

                    <div className="divide-y divide-[#141414]/35">
                      {arts.slice(1, currentPage.pageNumber === 6 ? 3 : 4).map((art) => (
                        <div key={art.id} className="py-3 first:pt-0 last:pb-0">
                          <ClipBox article={art} onOpen={setActiveClip}>
                            <span className="font-sans text-[9.5px] font-extrabold uppercase text-[#B91C1C]">
                              {art.categoryLabel}
                            </span>
                            <h3 className="text-[15.5px] font-extrabold leading-snug text-[#111] my-1">
                              {art.title}
                            </h3>
                            <p className="epaper-justified text-[12px] leading-[1.58] text-[#2b2b2b] line-clamp-3">
                              {art.excerpt}
                            </p>
                          </ClipBox>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Remaining Multi-Column Stories */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 lg:gap-0 lg:divide-x divide-[#141414]/40">
                {arts.slice(currentPage.pageNumber === 6 ? 3 : 4).map((art, i) => (
                  <div
                    key={art.id}
                    className={
                      i % 4 === 0 ? 'lg:pr-4' : i % 4 === 3 ? 'lg:pl-4' : 'lg:px-4'
                    }
                  >
                    <ClipBox article={art} onOpen={setActiveClip}>
                      <img
                        src={art.imageUrl}
                        alt={art.imageAlt}
                        className="w-full aspect-[16/10] object-cover border border-[#141414]/70 mb-2"
                      />
                      <span className="font-sans block text-[9.5px] font-extrabold uppercase text-[#B91C1C]">
                        {art.categoryLabel}
                      </span>
                      <h3 className="text-[15px] font-extrabold leading-snug text-[#111] mt-0.5 mb-1.5">
                        {art.title}
                      </h3>
                      <p className="epaper-justified text-[12px] leading-[1.6] text-[#262626] line-clamp-4">
                        {art.paragraphs[0] || art.excerpt}
                      </p>
                    </ClipBox>
                  </div>
                ))}
              </div>

              {/* Last Page Authentic Colophon / Publisher Imprint Box */}
              {currentPage.pageNumber === pages.length && (
                <div className="border-t-2 border-[#141414] pt-4 mt-4 grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                  <div className="md:col-span-8 text-[11px] font-sans text-[#333] leading-relaxed">
                    <strong className="text-[#111]">प्रकाशक व मुद्रण विवरण:</strong> यह खबर कट (Khabar Cut) का डिजिटल दैनिक समाचार पत्र संस्करण है। संपादक एवं स्वामी: अमन विश्वकर्मा। कार्यालय: {siteConfig.publisherAddress}। ईमेल: {siteConfig.publisherEmail}। किसी भी शिकायत या संशोधन के लिए khabarcut.in/grievance पर संपर्क करें।
                  </div>
                  <div className="md:col-span-4 border border-[#141414] bg-[#F2ECDD] px-3 py-2 text-center font-sans text-[10.5px]">
                    <p className="font-extrabold text-[#141414] tracking-widest">KHABAR CUT MEDIA NETWORK</p>
                    <p className="text-[#B91C1C] font-bold">FAST • FACTUAL • FEARLESS</p>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Newspaper Page Footer Folio */}
          <footer className="mt-6 pt-2 border-t border-[#141414] flex flex-wrap items-center justify-between gap-2 font-sans text-[10.5px] font-bold text-[#333]">
            <span>खबर कट · {todayShort}</span>
            <span>पृष्ठ {currentPage.pageNumber} ({currentPage.label})</span>
            <span>www.khabarcut.in</span>
          </footer>
        </article>
      </div>

      {/* ── Bottom Page Thumbnail Filmstrip (Hidden in Print) ── */}
      <div className="no-print bg-white border-t border-slate-200 px-4 py-4">
        <div className="mx-auto max-w-[1440px]">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-3">
            सभी पृष्ठ ({pages.length} पृष्ठों का संपूर्ण दैनिक अंक) — कीबोर्ड के ← → बटन से भी पृष्ठ बदलें
          </p>
          <div className="flex gap-3 overflow-x-auto pb-1 scrollbar-hide">
            {pages.map((pg, idx) => {
              const active = idx === pageIdx;
              const thumb = pg.articles[0]?.imageUrl;
              return (
                <button
                  key={pg.pageNumber}
                  type="button"
                  onClick={() => goToPage(idx)}
                  className={`shrink-0 w-[108px] text-left transition-all cursor-pointer ${
                    active ? 'ring-2 ring-[#D71920] rounded-sm scale-[1.03]' : 'opacity-80 hover:opacity-100'
                  }`}
                >
                  <div className="h-[132px] bg-[#FAF6EC] border border-slate-300 p-1.5 flex flex-col justify-between overflow-hidden">
                    <div className="border-b border-[#141414] pb-0.5 flex justify-between items-center text-[7px] font-black text-[#141414]">
                      <span>खबर कट</span>
                      <span className="bg-[#B91C1C] text-white px-1">P{pg.pageNumber}</span>
                    </div>
                    {thumb && (
                      <img src={thumb} alt={pg.label} className="w-full h-14 object-cover border border-[#141414]/40 my-1" />
                    )}
                    <div className="space-y-0.5">
                      <div className="h-1 bg-[#141414]/80 w-full" />
                      <div className="h-1 bg-[#141414]/50 w-4/5" />
                      <div className="h-1 bg-[#141414]/35 w-full" />
                      <div className="h-1 bg-[#141414]/35 w-3/4" />
                    </div>
                  </div>
                  <p className={`text-[10.5px] font-bold mt-1.5 truncate ${active ? 'text-[#D71920]' : 'text-slate-600'}`}>
                    {pg.pageNumber}. {pg.label}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* ── Newspaper Clipping Reader Modal ── */}
      {activeClip && (
        <Portal lockScroll onEscape={() => setActiveClip(null)}>
          <div
            className="no-print fixed inset-0 z-[9000] bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6"
            onClick={() => setActiveClip(null)}
            role="dialog"
            aria-modal="true"
            aria-label={activeClip.title}
          >
          <div
            className="epaper-sheet w-full max-w-3xl max-h-[90dvh] overflow-y-auto border-2 border-[#141414] shadow-2xl p-5 sm:p-8"
            style={{
              fontFamily: 'var(--font-epaper-serif), "Noto Sans Devanagari", Georgia, serif',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Clip Header */}
            <div className="flex items-center justify-between gap-2 border-b-2 border-[#141414] pb-2 mb-4 font-sans">
              <div className="text-[11px] font-bold text-[#333] flex flex-wrap items-center gap-2">
                <span className="bg-[#B91C1C] text-white px-2 py-0.5 uppercase tracking-wider text-[10px]">
                  {activeClip.categoryLabel}
                </span>
                <span>खबर कट ई-पेपर कटिंग · पृष्ठ {currentPage.pageNumber}</span>
              </div>
              <button
                type="button"
                onClick={() => setActiveClip(null)}
                aria-label="बंद करें"
                className="w-8 h-8 flex items-center justify-center bg-[#141414] text-white hover:bg-[#B91C1C] transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <h2 className="text-2xl sm:text-3xl font-extrabold leading-[1.25] text-[#0d0d0d] mb-2">
              {activeClip.title}
            </h2>
            <p className="font-sans text-xs text-[#444] mb-4 flex flex-wrap gap-3">
              <span className="font-bold text-[#111]">{activeClip.authorName}</span>
              <span>· {todayHindi}</span>
              <span>· {activeClip.readingTime} मिनट पढ़ें</span>
            </p>

            <img
              src={activeClip.imageUrl}
              alt={activeClip.imageAlt}
              className="w-full aspect-[16/9] object-cover border border-[#141414] mb-5"
            />

            <div className="space-y-4">
              {activeClip.paragraphs.map((para, idx) =>
                idx === 0 ? (
                  <DropCapParagraph
                    key={idx}
                    text={para}
                    dateline={getCityDateline(activeClip.categorySlug)}
                  />
                ) : (
                  <p key={idx} className="epaper-justified text-[15px] leading-[1.82] text-[#1a1a1a]">
                    {para}
                  </p>
                )
              )}
            </div>

            {/* Clip Action Bar */}
            <div className="mt-7 pt-4 border-t-2 border-[#141414] flex flex-wrap items-center gap-2 font-sans">
              <button
                type="button"
                onClick={() => void handleCopyLink(activeClip)}
                className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#141414] hover:bg-[#333] text-white text-xs font-bold cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'कॉपी हो गया' : 'लिंक कॉपी करें'}
              </button>

              <a
                href={`https://wa.me/?text=${encodeURIComponent(
                  `${activeClip.title} — ${siteConfig.url}/${activeClip.categorySlug}/${activeClip.slug}`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold"
              >
                <Share2 className="w-3.5 h-3.5" /> व्हाट्सएप शेयर
              </a>

              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3 py-2 border border-[#141414] text-[#141414] hover:bg-[#141414] hover:text-white text-xs font-bold cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" /> प्रिंट
              </button>

              <Link
                href={`/${activeClip.categorySlug}/${activeClip.slug}`}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#B91C1C] hover:bg-[#8f1515] text-white text-xs font-bold ml-auto"
              >
                वेबसाइट पर पूरा लेख <ExternalLink className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
          </div>
        </Portal>
      )}
    </div>
  );
}
