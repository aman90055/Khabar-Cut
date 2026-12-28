'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  MessageCircle,
  CheckCircle2,
  ListChecks,
  HelpCircle,
  Clock,
  AlertTriangle,
  Info,
  ShieldCheck,
  ShieldAlert,
  ArrowUpRight,
  Play,
  Loader2,
} from 'lucide-react';
import {
  extractPollIdsFromSegments,
  splitHtmlByEmbeds,
  type ArticleCalloutEmbed,
  type ArticleFaqEmbed,
  type ArticleHighlightsEmbed,
  type ArticlePollEmbed,
  type ArticleRelatedEmbed,
  type ArticleTimelineEmbed,
  type ArticleVideoEmbed,
} from '@/lib/article-embeds';
import { extractYouTubeVideoId } from '@/lib/live-stream';

interface PollVoteSnapshot {
  counts: Record<string, number>;
  totalVotes: number;
  userVotedOptionId: string | null;
}

function getOrCreateArticlePollVisitor(): string {
  if (typeof window === 'undefined') return 'server';
  const key = 'kc_article_poll_visitor';
  try {
    const existing = window.localStorage.getItem(key);
    if (existing && existing.length >= 8) return existing;
    const next = `apv-${crypto.randomUUID()}`;
    window.localStorage.setItem(key, next);
    return next;
  } catch {
    return `apv-${Math.random().toString(36).slice(2, 12)}`;
  }
}

function ArticlePollCarousel({
  polls,
  snapshots,
  votingPollId,
  previewMode,
  onVote,
}: {
  polls: ArticlePollEmbed[];
  snapshots: Record<string, PollVoteSnapshot>;
  votingPollId: string | null;
  previewMode?: boolean;
  onVote: (pollId: string, optionId: string) => void;
}) {
  const [activeIdx, setActiveIdx] = React.useState(0);
  const safeIdx = Math.min(activeIdx, Math.max(0, polls.length - 1));
  const poll = polls[safeIdx];
  const snap = snapshots[poll.id] || {
    counts: {},
    totalVotes: 0,
    userVotedOptionId: null,
  };
  const hasVoted = Boolean(snap.userVotedOptionId);
  const isVoting = votingPollId === poll.id;
  const twoOptionLayout = poll.options.length === 2;

  return (
    <section
      aria-label={poll.kicker || 'अपनी राय दें'}
      className="not-prose my-6 rounded-2xl border border-slate-200/90 border-t-[3px] border-t-[#D71920] bg-white p-4 sm:p-5 shadow-[0_10px_30px_-14px_rgba(15,23,42,0.16)] space-y-4"
    >
      {/* Header matching modern newsroom "Share your opinion" card */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-8 h-8 rounded-full bg-red-50 border border-red-200 text-[#D71920] flex items-center justify-center shrink-0">
            <MessageCircle className="w-4 h-4 fill-[#D71920]/15" />
          </span>
          <div className="min-w-0">
            <p className="text-[12.5px] font-black text-[#D71920] leading-tight truncate">
              {poll.kicker || 'अपनी राय दें'}
            </p>
            <p className="text-[11px] font-semibold text-slate-500 tabular-nums leading-tight mt-0.5">
              {previewMode ? 'प्रीव्यू मोड' : `${snap.totalVotes.toLocaleString('en-IN')} वोट`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <span className="text-[11px] font-bold text-slate-500 tabular-nums mr-1">
            {safeIdx + 1} / {polls.length}
          </span>
          <button
            type="button"
            disabled={safeIdx <= 0}
            onClick={() => setActiveIdx((i) => Math.max(0, i - 1))}
            aria-label="पिछला पोल"
            className="w-7 h-7 rounded-full border border-slate-200 bg-[#F7F8FA] hover:border-[#D71920] hover:text-[#D71920] text-slate-600 disabled:opacity-35 flex items-center justify-center cursor-pointer transition-colors"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={safeIdx >= polls.length - 1}
            onClick={() => setActiveIdx((i) => Math.min(polls.length - 1, i + 1))}
            aria-label="अगला पोल"
            className="w-7 h-7 rounded-full border border-slate-200 bg-[#F7F8FA] hover:border-[#D71920] hover:text-[#D71920] text-slate-600 disabled:opacity-35 flex items-center justify-center cursor-pointer transition-colors"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Question */}
      <h3 className="text-[16px] sm:text-[18px] font-black text-[#171A21] leading-snug">
        {poll.question}
      </h3>

      {/* Radio-style Option Pills (2-col on desktop for Yes/No just like modern news cards) */}
      <div
        className={`grid gap-2.5 ${
          twoOptionLayout ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'
        }`}
      >
        {poll.options.map((opt) => {
          const votes = snap.counts[opt.id] || 0;
          const pct = snap.totalVotes > 0 ? Math.round((votes / snap.totalVotes) * 100) : 0;
          const isSelected = snap.userVotedOptionId === opt.id;

          return (
            <button
              key={opt.id}
              type="button"
              disabled={isVoting || previewMode}
              onClick={() => onVote(poll.id, opt.id)}
              aria-pressed={isSelected}
              className={`relative overflow-hidden rounded-xl border px-3.5 py-3 text-left transition-all cursor-pointer active:scale-[0.99] disabled:cursor-default ${
                isSelected
                  ? 'border-[#D71920] bg-red-50/40'
                  : 'border-slate-200 bg-[#F7F8FA] hover:border-[#D71920]/60 hover:bg-white'
              }`}
            >
              {(hasVoted || snap.totalVotes > 0) && (
                <span
                  aria-hidden="true"
                  className={`absolute inset-y-0 left-0 transition-all duration-500 ${
                    isSelected ? 'bg-[#D71920]/15' : 'bg-slate-200/70'
                  }`}
                  style={{ width: `${pct}%` }}
                />
              )}

              <div className="relative flex items-center justify-between gap-2.5">
                <span className="flex items-center gap-2.5 min-w-0">
                  {isSelected ? (
                    <CheckCircle2 className="w-4.5 h-4.5 text-[#D71920] shrink-0" />
                  ) : (
                    <span className="w-4.5 h-4.5 rounded-full border-2 border-slate-300 bg-white shrink-0" />
                  )}
                  <span className="text-[13.5px] font-bold text-[#171A21] leading-snug">
                    {opt.label}
                  </span>
                </span>
                {(hasVoted || snap.totalVotes > 0) && (
                  <span className="text-xs font-black text-[#171A21] tabular-nums shrink-0 flex items-center gap-1">
                    {isVoting && isSelected && (
                      <Loader2 className="w-3 h-3 animate-spin text-[#D71920]" />
                    )}
                    {pct}%
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {hasVoted && !previewMode && (
        <p className="text-[11px] font-bold text-slate-500 text-center">
          आपका वोट दर्ज हो गया है · कभी भी विकल्प बदल सकते हैं
        </p>
      )}
    </section>
  );
}

function ArticleHighlightsCard({ block }: { block: ArticleHighlightsEmbed }) {
  return (
    <section className="not-prose my-6 rounded-2xl border border-red-200/90 bg-gradient-to-br from-red-50/60 via-white to-white p-4 sm:p-5 space-y-3 shadow-xs">
      <h3 className="flex items-center gap-2 text-sm font-black text-[#171A21]">
        <span className="w-7 h-7 rounded-lg bg-[#D71920] text-white flex items-center justify-center shrink-0">
          <ListChecks className="w-4 h-4" />
        </span>
        {block.title}
      </h3>
      <ul className="space-y-2.5">
        {block.items.map((item, idx) => (
          <li key={idx} className="flex items-start gap-2.5 text-[14px] text-[#171A21] leading-relaxed">
            <span className="w-5 h-5 rounded-full bg-red-100 text-[#D71920] text-[11px] font-black flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
              {idx + 1}
            </span>
            <span className="font-semibold">{item}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function ArticleFaqAccordion({ block }: { block: ArticleFaqEmbed }) {
  const [openIdx, setOpenIdx] = React.useState<number | null>(0);
  return (
    <section className="not-prose my-6 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-3 shadow-xs">
      <h3 className="flex items-center gap-2 text-sm font-black text-[#171A21]">
        <HelpCircle className="w-4.5 h-4.5 text-[#D71920] shrink-0" />
        {block.title}
      </h3>
      <div className="divide-y divide-slate-200/80 border border-slate-200/80 rounded-xl overflow-hidden">
        {block.items.map((item, idx) => {
          const open = openIdx === idx;
          return (
            <div key={idx} className="bg-white">
              <button
                type="button"
                aria-expanded={open}
                onClick={() => setOpenIdx(open ? null : idx)}
                className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left hover:bg-[#F7F8FA] transition-colors cursor-pointer"
              >
                <span className="text-[13.5px] font-extrabold text-[#171A21] leading-snug">
                  {item.q}
                </span>
                <ChevronDown
                  className={`w-4 h-4 text-[#D71920] shrink-0 transition-transform duration-200 ${
                    open ? 'rotate-180' : ''
                  }`}
                />
              </button>
              {open && (
                <div className="px-4 pb-3.5 text-[13.5px] text-slate-700 leading-relaxed bg-[#F7F8FA]/70 border-t border-slate-100 pt-2.5">
                  {item.a}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

function ArticleTimelineCard({ block }: { block: ArticleTimelineEmbed }) {
  return (
    <section className="not-prose my-6 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4 shadow-xs">
      <h3 className="flex items-center gap-2 text-sm font-black text-[#171A21]">
        <Clock className="w-4.5 h-4.5 text-[#D71920] shrink-0" />
        {block.title}
      </h3>
      <ol className="relative border-l-2 border-red-200 ml-2.5 pl-5 space-y-4">
        {block.items.map((item, idx) => (
          <li key={idx} className="relative space-y-0.5">
            <span
              aria-hidden="true"
              className="absolute -left-[27px] top-1 w-3 h-3 rounded-full bg-[#D71920] border-2 border-white shadow-xs"
            />
            <span className="inline-block px-2 py-0.5 rounded-full bg-red-50 border border-red-200 text-[#D71920] text-[10.5px] font-black tabular-nums">
              {item.time}
            </span>
            <p className="text-[14px] font-extrabold text-[#171A21] leading-snug">
              {item.title}
            </p>
            {item.detail && (
              <p className="text-[13px] text-slate-600 leading-relaxed">{item.detail}</p>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}

function ArticleCalloutCard({ block }: { block: ArticleCalloutEmbed }) {
  const styles = {
    important: {
      wrap: 'border-red-200 bg-red-50/70 border-l-4 border-l-[#D71920]',
      badge: 'text-[#D71920]',
      Icon: AlertTriangle,
    },
    note: {
      wrap: 'border-slate-200 bg-[#F7F8FA] border-l-4 border-l-slate-700',
      badge: 'text-slate-700',
      Icon: Info,
    },
    'fact-true': {
      wrap: 'border-emerald-200 bg-emerald-50/70 border-l-4 border-l-emerald-600',
      badge: 'text-emerald-700',
      Icon: ShieldCheck,
    },
    'fact-false': {
      wrap: 'border-amber-200 bg-amber-50/70 border-l-4 border-l-amber-600',
      badge: 'text-amber-700',
      Icon: ShieldAlert,
    },
  }[block.tone];

  const Icon = styles.Icon;

  return (
    <aside className={`not-prose my-6 rounded-r-2xl border p-4 sm:p-5 space-y-1.5 ${styles.wrap}`}>
      <p className={`flex items-center gap-1.5 text-xs font-black uppercase tracking-wider ${styles.badge}`}>
        <Icon className="w-4 h-4 shrink-0" />
        {block.title}
      </p>
      <p className="text-[14px] text-[#171A21] font-medium leading-relaxed">{block.body}</p>
    </aside>
  );
}

function ArticleRelatedCard({ block }: { block: ArticleRelatedEmbed }) {
  const isExternal = /^https?:\/\//i.test(block.href);
  const inner = (
    <div className="not-prose my-6 rounded-2xl border border-slate-200 hover:border-[#D71920] bg-[#F7F8FA] hover:bg-white p-3.5 sm:p-4 flex items-center gap-3.5 transition-all group shadow-xs">
      {block.imageUrl && (
        <div className="w-20 h-16 sm:w-24 sm:h-18 rounded-xl overflow-hidden bg-slate-200 shrink-0">
          <img
            src={block.imageUrl}
            alt={block.title}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        </div>
      )}
      <div className="min-w-0 flex-1 space-y-1">
        <span className="text-[10px] font-black uppercase tracking-[0.12em] text-[#D71920]">
          {block.kicker || 'यह भी पढ़ें'}
        </span>
        <p className="text-[14px] sm:text-[15px] font-extrabold text-[#171A21] group-hover:text-[#D71920] line-clamp-2 leading-snug transition-colors">
          {block.title}
        </p>
      </div>
      <span className="w-8 h-8 rounded-full bg-white border border-slate-200 group-hover:bg-[#D71920] group-hover:border-[#D71920] group-hover:text-white text-slate-600 flex items-center justify-center shrink-0 transition-colors">
        <ArrowUpRight className="w-4 h-4" />
      </span>
    </div>
  );

  if (isExternal) {
    return (
      <a href={block.href} target="_blank" rel="noopener noreferrer" className="block">
        {inner}
      </a>
    );
  }
  return (
    <Link href={block.href} prefetch={false} className="block">
      {inner}
    </Link>
  );
}

function ArticleVideoEmbed({ block }: { block: ArticleVideoEmbed }) {
  const ytId = extractYouTubeVideoId(block.url);
  const isVertical = block.aspect === '9:16';

  return (
    <figure className="not-prose my-6 space-y-2">
      <div
        className={`relative rounded-2xl overflow-hidden border border-slate-200 bg-black shadow-sm mx-auto ${
          isVertical ? 'aspect-[9/16] max-w-[340px]' : 'aspect-video w-full'
        }`}
      >
        {ytId ? (
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${ytId}?rel=0&modestbranding=1`}
            title={block.title || 'Khabar Cut Video'}
            className="w-full h-full border-0"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
          />
        ) : (
          <video
            src={block.url}
            controls
            playsInline
            preload="metadata"
            className="w-full h-full object-contain bg-black"
          />
        )}
      </div>
      {block.title && (
        <figcaption className="flex items-center justify-center gap-1.5 text-xs font-bold text-slate-600">
          <Play className="w-3 h-3 text-[#D71920] fill-[#D71920]" />
          {block.title}
        </figcaption>
      )}
    </figure>
  );
}

interface ArticleContentRendererProps {
  html: string;
  previewMode?: boolean;
  htmlClassName?: string;
}

const DEFAULT_PROSE_CLASS =
  'prose-kc [&>h2]:text-xl [&>h2]:sm:text-2xl [&>h2]:font-extrabold [&>h2]:text-[#101A2C] [&>h2]:mt-8 [&>h2]:mb-3.5 [&>h2]:border-l-4 [&>h2]:border-[#D71920] [&>h2]:pl-3.5 [&>h3]:text-lg [&>h3]:font-bold [&>h3]:text-[#101A2C] [&>h3]:mt-6 [&>h3]:mb-2.5 [&>p]:mb-5 [&>p]:text-[#171A21] [&>blockquote]:border-l-4 [&>blockquote]:border-[#D71920] [&>blockquote]:bg-[#F7F8FA] [&>blockquote]:px-5 [&>blockquote]:py-3.5 [&>blockquote]:rounded-r-xl [&>ul]:list-disc [&>ul]:pl-6 [&>ul]:mb-5 [&>ol]:list-decimal [&>ol]:pl-6 [&>ol]:mb-5';

export function ArticleContentRenderer({
  html,
  previewMode = false,
  htmlClassName = DEFAULT_PROSE_CLASS,
}: ArticleContentRendererProps) {
  const segments = React.useMemo(() => splitHtmlByEmbeds(html), [html]);
  const pollIds = React.useMemo(() => extractPollIdsFromSegments(segments), [segments]);
  const pollIdsKey = pollIds.join(',');

  const [snapshots, setSnapshots] = React.useState<Record<string, PollVoteSnapshot>>({});
  const [votingPollId, setVotingPollId] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (previewMode || !pollIdsKey) return;
    let cancelled = false;
    const vid = getOrCreateArticlePollVisitor();
    void fetch(
      `/api/public/article-polls?ids=${encodeURIComponent(pollIdsKey)}&visitorId=${encodeURIComponent(vid)}`
    )
      .then((r) => (r.ok ? r.json() : null))
      .then((json: { data?: Record<string, PollVoteSnapshot> } | null) => {
        if (!cancelled && json?.data) {
          setSnapshots(json.data);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [pollIdsKey, previewMode]);

  const handleVote = async (pollId: string, optionId: string) => {
    if (previewMode || votingPollId) return;
    setVotingPollId(pollId);
    try {
      const res = await fetch('/api/public/article-polls', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pollId,
          optionId,
          visitorId: getOrCreateArticlePollVisitor(),
        }),
      });
      const json = (await res.json().catch(() => null)) as {
        data?: PollVoteSnapshot;
      } | null;
      if (res.ok && json?.data) {
        setSnapshots((prev) => ({
          ...prev,
          [pollId]: json.data!,
        }));
      }
    } catch {
      // Non-fatal
    } finally {
      setVotingPollId(null);
    }
  };

  return (
    <div>
      {segments.map((seg, idx) => {
        if (seg.kind === 'html') {
          return (
            <div
              key={`html-${idx}`}
              className={htmlClassName}
              dangerouslySetInnerHTML={{ __html: seg.html }}
            />
          );
        }

        if (seg.kind === 'poll-group') {
          return (
            <ArticlePollCarousel
              key={`poll-group-${seg.polls[0].id}-${idx}`}
              polls={seg.polls}
              snapshots={snapshots}
              votingPollId={votingPollId}
              previewMode={previewMode}
              onVote={(pid, oid) => void handleVote(pid, oid)}
            />
          );
        }

        const block = seg.block;
        switch (block.type) {
          case 'highlights':
            return <ArticleHighlightsCard key={block.id} block={block} />;
          case 'faq':
            return <ArticleFaqAccordion key={block.id} block={block} />;
          case 'timeline':
            return <ArticleTimelineCard key={block.id} block={block} />;
          case 'callout':
            return <ArticleCalloutCard key={block.id} block={block} />;
          case 'related':
            return <ArticleRelatedCard key={block.id} block={block} />;
          case 'video':
            return <ArticleVideoEmbed key={block.id} block={block} />;
          default:
            return null;
        }
      })}
    </div>
  );
}
