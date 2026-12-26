'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  X,
  Loader2,
  ArrowUpRight,
  Share2,
  Copy,
  Check,
  Gauge,
  SkipForward,
  User,
  Send,
  AlertCircle,
} from 'lucide-react';
import type { ReelRecord } from '@/features/videos/types';
import { getReelArticleHref } from '@/lib/reels-utils';
import type { CommentReactionKey, CommentReactionsSnapshot } from '@/lib/comment-reactions';
import { CommentReactionBar } from '@/components/comments/comment-reaction-bar';

export interface ReelCommentItem {
  id: string;
  author_name: string;
  body: string;
  created_at: string;
  is_staff?: boolean;
  role_name?: string | null;
  reactions?: CommentReactionsSnapshot;
}

export interface ReelSessionUser {
  fullName: string;
  email: string;
  avatarUrl?: string | null;
}

export type PlaybackSpeed = 1 | 1.25 | 1.5 | 2;
export const PLAYBACK_SPEEDS: PlaybackSpeed[] = [1, 1.25, 1.5, 2];

interface ReelCommentsSheetProps {
  reel: ReelRecord;
  comments: ReelCommentItem[];
  count: number;
  loading: boolean;
  sessionUser: ReelSessionUser | null;
  guestName: string;
  onGuestNameChange: (val: string) => void;
  commentInput: string;
  onCommentInputChange: (val: string) => void;
  posting: boolean;
  errorMsg?: string | null;
  onSubmit: (e: React.FormEvent) => void;
  onReactComment?: (commentId: string, reaction: CommentReactionKey) => void | Promise<void>;
  onClose: () => void;
}

export function ReelCommentsSheet({
  reel,
  comments,
  count,
  loading,
  sessionUser,
  guestName,
  onGuestNameChange,
  commentInput,
  onCommentInputChange,
  posting,
  errorMsg,
  onSubmit,
  onReactComment,
  onClose,
}: ReelCommentsSheetProps) {
  const articleHref = getReelArticleHref(reel.article);
  const [sortBy, setSortBy] = React.useState<'popular' | 'newest'>('popular');

  const sortedComments = React.useMemo(() => {
    const list = [...comments];
    if (sortBy === 'popular') {
      list.sort((a, b) => {
        const sA = (a.reactions?.total ?? 0) + (a.reactions?.counts.like ?? 0);
        const sB = (b.reactions?.total ?? 0) + (b.reactions?.counts.like ?? 0);
        if (sB !== sA) return sB - sA;
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      });
    } else {
      list.sort(
        (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );
    }
    return list;
  }, [comments, sortBy]);

  return (
    <div
      className="absolute inset-0 z-40 bg-black/50 backdrop-blur-[2px] flex flex-col justify-end"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="टिप्पणियाँ"
    >
      <div
        className="h-[72%] rounded-t-[26px] bg-white text-[#171A21] border-t border-slate-200 flex flex-col overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="pt-2.5 pb-2.5 px-4 border-b border-slate-200 flex flex-col items-center relative bg-white shrink-0 gap-2">
          <span className="w-10 h-1 rounded-full bg-slate-300" />
          <div className="w-full flex items-center justify-between gap-2">
            <h3 className="text-sm font-black text-[#171A21]">
              टिप्पणियाँ <span className="text-[#D71920] tabular-nums">({count})</span>
            </h3>
            {comments.length > 1 && (
              <div className="inline-flex items-center gap-1 bg-slate-100 rounded-full p-0.5 mr-8">
                {(
                  [
                    { key: 'popular', label: 'लोकप्रिय' },
                    { key: 'newest', label: 'नए' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setSortBy(opt.key)}
                    className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-extrabold transition cursor-pointer ${
                      sortBy === opt.key
                        ? 'bg-[#D71920] text-white'
                        : 'text-slate-600 hover:text-[#171A21]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close comments"
            className="absolute right-3.5 top-3.5 w-8 h-8 rounded-full flex items-center justify-center text-slate-500 hover:bg-red-50 hover:text-[#D71920] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {articleHref && reel.article?.title && (
          <Link
            href={articleHref}
            className="mx-3.5 mt-3 p-3 rounded-2xl bg-red-50/80 hover:bg-red-100/70 border border-red-200/80 flex items-center justify-between gap-3 transition-colors shrink-0"
          >
            <div className="min-w-0">
              <p className="text-[10px] font-black uppercase tracking-wider text-[#D71920]">
                पूरी रिपोर्ट पढ़ें
              </p>
              <p className="text-xs font-bold text-[#171A21] line-clamp-1">
                {reel.article.title}
              </p>
            </div>
            <ArrowUpRight className="w-4 h-4 text-[#D71920] shrink-0" />
          </Link>
        )}

        <div className="flex-1 overflow-y-auto overscroll-contain px-4 py-3 space-y-3.5">
          {loading ? (
            <div className="flex justify-center py-10">
              <Loader2 className="w-5 h-5 animate-spin text-[#D71920]" />
            </div>
          ) : sortedComments.length === 0 ? (
            <div className="text-center py-10 space-y-1">
              <p className="text-sm font-extrabold text-[#171A21]">अभी कोई टिप्पणी नहीं</p>
              <p className="text-xs text-slate-500">
                इस रील पर सबसे पहले अपनी राय लिखें!
              </p>
            </div>
          ) : (
            sortedComments.map((c) => (
              <div key={c.id} className="flex items-start gap-2.5">
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-black shrink-0 ${
                    c.is_staff
                      ? 'bg-[#D71920] text-white shadow-xs'
                      : 'bg-red-50 text-[#D71920] border border-red-200'
                  }`}
                >
                  {c.author_name.charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-xs font-extrabold text-[#171A21]">
                      {c.author_name}
                    </span>
                    {c.is_staff && (
                      <span className="px-1.5 py-0.5 rounded-full bg-red-50 border border-red-200 text-[#D71920] text-[9px] font-black uppercase">
                        {c.role_name || 'Staff'}
                      </span>
                    )}
                    <span className="text-[10px] text-slate-400">
                      {new Date(c.created_at).toLocaleDateString('hi-IN', {
                        month: 'short',
                        day: 'numeric',
                      })}
                    </span>
                  </div>
                  <p className="text-xs text-slate-700 leading-relaxed break-words">
                    {c.body}
                  </p>
                  {onReactComment && (
                    <CommentReactionBar
                      compact
                      commentId={c.id}
                      reactions={c.reactions}
                      onReact={onReactComment}
                    />
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        <form
          onSubmit={onSubmit}
          className="p-3 border-t border-slate-200 bg-slate-50/90 space-y-2 shrink-0"
        >
          {errorMsg && (
            <p className="flex items-center gap-1.5 text-[11px] font-bold text-[#D71920] px-1">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              {errorMsg}
            </p>
          )}
          {!sessionUser && (
            <div className="flex items-center justify-between gap-2">
              <input
                type="text"
                value={guestName}
                onChange={(e) => onGuestNameChange(e.target.value)}
                placeholder="आपका नाम (वैकल्पिक)"
                className="flex-1 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs text-[#171A21] placeholder:text-slate-400 focus:outline-none focus:border-[#D71920]"
              />
              <Link
                href={`/login?redirectTo=${encodeURIComponent(`/reels?reel=${reel.slug}`)}`}
                className="text-[11px] font-bold text-[#D71920] hover:underline shrink-0"
              >
                लॉगिन
              </Link>
            </div>
          )}
          <div className="flex items-center gap-2">
            <input
              type="text"
              required
              value={commentInput}
              onChange={(e) => onCommentInputChange(e.target.value)}
              placeholder="अपनी टिप्पणी लिखें..."
              className="flex-1 rounded-full border border-slate-200 bg-white px-4 py-2 text-xs text-[#171A21] placeholder:text-slate-400 focus:outline-none focus:border-[#D71920]"
            />
            <button
              type="submit"
              disabled={posting || !commentInput.trim()}
              className="px-4 py-2 rounded-full bg-[#D71920] hover:bg-[#AE1218] disabled:opacity-40 text-white text-xs font-black shrink-0 cursor-pointer transition-colors"
            >
              {posting ? '...' : 'पोस्ट'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface ReelShareSheetProps {
  reel: ReelRecord;
  copied: boolean;
  onNativeShare: () => void;
  onCopyLink: () => void;
  onClose: () => void;
}

export function ReelShareSheet({
  reel,
  copied,
  onNativeShare,
  onCopyLink,
  onClose,
}: ReelShareSheetProps) {
  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'https://khabarcut.in';
  const shareUrl = `${origin}/reels?reel=${encodeURIComponent(reel.slug)}`;
  const articleHref = getReelArticleHref(reel.article);

  return (
    <div
      className="absolute inset-0 z-40 bg-black/50 backdrop-blur-[2px] flex flex-col justify-end"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="रील शेयर करें"
    >
      <div
        className="rounded-t-[26px] bg-white text-[#171A21] border-t border-slate-200 p-5 space-y-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-col items-center relative">
          <span className="w-10 h-1 rounded-full bg-slate-300 mb-3" />
          <h3 className="text-sm font-black text-[#171A21]">शेयर करें</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share sheet"
            className="absolute right-0 top-1.5 w-8 h-8 rounded-full flex items-center justify-center text-slate-500 hover:bg-red-50 hover:text-[#D71920] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-slate-600 line-clamp-2 text-center font-medium">
          {reel.title}
        </p>

        <div className="grid grid-cols-3 gap-2.5">
          <a
            href={`https://wa.me/?text=${encodeURIComponent(`${reel.title} — ${shareUrl}`)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex flex-col items-center justify-center gap-1.5 py-3 rounded-2xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 text-xs font-extrabold transition-colors"
          >
            <Send className="w-4 h-4" />
            WhatsApp
          </a>
          <button
            type="button"
            onClick={onNativeShare}
            className="flex flex-col items-center justify-center gap-1.5 py-3 rounded-2xl bg-[#D71920] hover:bg-[#AE1218] text-white text-xs font-extrabold cursor-pointer transition-colors"
          >
            <Share2 className="w-4 h-4" />
            अन्य ऐप
          </button>
          <button
            type="button"
            onClick={onCopyLink}
            className={`flex flex-col items-center justify-center gap-1.5 py-3 rounded-2xl border text-xs font-extrabold cursor-pointer transition-colors ${
              copied
                ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-[#171A21]'
            }`}
          >
            {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            {copied ? 'कॉपी हुआ' : 'लिंक कॉपी'}
          </button>
        </div>

        {articleHref && (
          <Link
            href={articleHref}
            className="flex items-center justify-center gap-1.5 w-full py-2.5 rounded-2xl border border-red-200 bg-red-50 text-[#D71920] text-xs font-extrabold hover:bg-red-100/70 transition-colors"
          >
            पूरी खबर पढ़ें <ArrowUpRight className="w-4 h-4" />
          </Link>
        )}
      </div>
    </div>
  );
}

interface ReelOptionsSheetProps {
  reel: ReelRecord;
  creatorSlug?: string | null;
  creatorName: string;
  playbackRate: PlaybackSpeed;
  onPlaybackRateChange: (rate: PlaybackSpeed) => void;
  autoNext: boolean;
  onAutoNextToggle: () => void;
  copied: boolean;
  onCopyLink: () => void;
  onClose: () => void;
}

export function ReelOptionsSheet({
  reel,
  creatorSlug,
  creatorName,
  playbackRate,
  onPlaybackRateChange,
  autoNext,
  onAutoNextToggle,
  copied,
  onCopyLink,
  onClose,
}: ReelOptionsSheetProps) {
  const articleHref = getReelArticleHref(reel.article);

  return (
    <div
      className="absolute inset-0 z-40 bg-black/50 backdrop-blur-[2px] flex flex-col justify-end"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="रील सेटिंग्स"
    >
      <div
        className="rounded-t-[26px] bg-white text-[#171A21] border-t border-slate-200 p-5 space-y-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-col items-center relative">
          <span className="w-10 h-1 rounded-full bg-slate-300 mb-3" />
          <h3 className="text-sm font-black text-[#171A21]">प्लेयर विकल्प</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close options"
            className="absolute right-0 top-1.5 w-8 h-8 rounded-full flex items-center justify-center text-slate-500 hover:bg-red-50 hover:text-[#D71920] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Playback Speed */}
        <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-3.5 space-y-2.5">
          <p className="text-xs font-extrabold text-[#171A21] flex items-center gap-1.5">
            <Gauge className="w-4 h-4 text-[#D71920]" /> प्लेबैक स्पीड
          </p>
          <div className="grid grid-cols-4 gap-1.5">
            {PLAYBACK_SPEEDS.map((speed) => {
              const active = playbackRate === speed;
              return (
                <button
                  key={speed}
                  type="button"
                  onClick={() => onPlaybackRateChange(speed)}
                  className={`py-2 rounded-xl text-xs font-black transition-all cursor-pointer ${
                    active
                      ? 'bg-[#D71920] text-white shadow-xs'
                      : 'bg-white border border-slate-200 text-slate-700 hover:border-[#D71920]/40 hover:text-[#D71920]'
                  }`}
                >
                  {speed}×
                </button>
              );
            })}
          </div>
        </div>

        {/* Auto-Next Toggle */}
        <button
          type="button"
          onClick={onAutoNextToggle}
          className="w-full flex items-center justify-between gap-3 rounded-2xl bg-slate-50 hover:bg-slate-100/80 border border-slate-200/80 p-3.5 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-2.5 text-left">
            <SkipForward className="w-4 h-4 text-[#D71920] shrink-0" />
            <div>
              <p className="text-xs font-extrabold text-[#171A21]">ऑटो-नेक्स्ट रील</p>
              <p className="text-[11px] text-slate-500">
                रील खत्म होते ही अगली रील अपने आप चले
              </p>
            </div>
          </div>
          <span
            className={`w-10 h-6 rounded-full p-0.5 transition-colors shrink-0 flex items-center ${
              autoNext ? 'bg-[#D71920] justify-end' : 'bg-slate-300 justify-start'
            }`}
          >
            <span className="w-5 h-5 rounded-full bg-white shadow-xs" />
          </span>
        </button>

        {/* Quick Links */}
        <div className="grid grid-cols-1 gap-2">
          {creatorSlug && (
            <Link
              href={`/authors/${encodeURIComponent(creatorSlug)}`}
              onClick={onClose}
              className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 hover:border-[#D71920]/40 hover:text-[#D71920] text-xs font-bold transition-colors"
            >
              <span className="flex items-center gap-2">
                <User className="w-4 h-4 text-[#D71920]" />
                {creatorName} की प्रोफ़ाइल देखें
              </span>
              <ArrowUpRight className="w-4 h-4" />
            </Link>
          )}
          {articleHref && (
            <Link
              href={articleHref}
              onClick={onClose}
              className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-red-50 border border-red-200 text-[#D71920] hover:bg-red-100/70 text-xs font-extrabold transition-colors"
            >
              <span>{reel.cta_label || 'पूरी खबर पढ़ें'}</span>
              <ArrowUpRight className="w-4 h-4" />
            </Link>
          )}
          <button
            type="button"
            onClick={onCopyLink}
            className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 hover:border-[#D71920]/40 text-xs font-bold transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-2">
              {copied ? (
                <Check className="w-4 h-4 text-emerald-600" />
              ) : (
                <Copy className="w-4 h-4 text-slate-500" />
              )}
              {copied ? 'लिंक कॉपी हो गया' : 'रील लिंक कॉपी करें'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
