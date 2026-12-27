'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  X,
  Loader2,
  ArrowUpRight,
  Copy,
  Check,
  Gauge,
  SkipForward,
  User,
  Send,
  AlertCircle,
  BadgeCheck,
  MessageCircle,
  EyeOff,
  PictureInPicture2,
  RotateCcw,
  RotateCw,
  ExternalLink,
} from 'lucide-react';
import { Portal } from '@/components/ui/portal';
import { ModernSharePanel } from '@/components/public/modern-share-panel';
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

const QUICK_EMOJIS = ['👍', '❤️', '🔥', '👏', '🙏', '😮'];

function formatRelativeHindi(dateIso: string): string {
  const ts = new Date(dateIso).getTime();
  if (!Number.isFinite(ts)) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'अभी';
  const min = Math.floor(diffSec / 60);
  if (min < 60) return `${min} मि. पहले`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr} घं. पहले`;
  const day = Math.floor(hr / 24);
  if (day < 7) return `${day} दिन पहले`;
  return new Date(ts).toLocaleDateString('hi-IN', { month: 'short', day: 'numeric' });
}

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
  const inputRef = React.useRef<HTMLInputElement | null>(null);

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

  const appendEmoji = (emoji: string) => {
    onCommentInputChange(commentInput ? `${commentInput} ${emoji}` : emoji);
    inputRef.current?.focus();
  };

  const userInitial = (sessionUser?.fullName || guestName || 'प').trim().charAt(0).toUpperCase();

  return (
    <Portal lockScroll onEscape={onClose}>
      <div
        className="fixed inset-0 z-[9500] bg-slate-950/55 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
        onClick={onClose}
        role="dialog"
        aria-modal="true"
        aria-label="टिप्पणियाँ"
      >
        <div
          className="w-full sm:max-w-[460px] h-[78dvh] sm:h-[min(78dvh,640px)] rounded-t-[28px] sm:rounded-[28px] bg-white text-[#171A21] border border-slate-200/90 flex flex-col overflow-hidden shadow-[0_24px_80px_-16px_rgba(15,23,42,0.35)] animate-slide-up"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Modern Header */}
          <div className="pt-2.5 pb-3 px-4 border-b border-slate-200/90 flex flex-col items-center bg-white shrink-0 gap-2.5">
            <span className="sm:hidden w-10 h-1 rounded-full bg-slate-300" />
            <div className="w-full flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <h3 className="text-[15px] font-black text-[#171A21] tracking-tight">
                  टिप्पणियाँ
                </h3>
                <span className="px-2 py-0.5 rounded-full bg-red-50 border border-red-200 text-[#D71920] text-[11px] font-black tabular-nums">
                  {count}
                </span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {comments.length > 1 && (
                  <div className="inline-flex items-center gap-0.5 bg-slate-100 rounded-full p-0.5">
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
                        className={`px-2.5 py-1 rounded-full text-[10.5px] font-extrabold transition cursor-pointer ${
                          sortBy === opt.key
                            ? 'bg-[#D71920] text-white shadow-xs'
                            : 'text-slate-600 hover:text-[#171A21]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                )}

                <button
                  type="button"
                  onClick={onClose}
                  aria-label="बंद करें"
                  className="w-8 h-8 rounded-full bg-slate-100 hover:bg-red-50 hover:text-[#D71920] text-slate-600 flex items-center justify-center transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {articleHref && reel.article?.title && (
            <Link
              href={articleHref}
              onClick={onClose}
              className="mx-3.5 mt-3 p-2.5 px-3 rounded-2xl bg-red-50/80 hover:bg-red-100/70 border border-red-200/80 flex items-center justify-between gap-3 transition-colors shrink-0"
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

          {/* Comments List */}
          <div className="flex-1 overflow-y-auto overscroll-contain px-4 py-3.5 space-y-3">
            {loading ? (
              <div className="flex flex-col items-center justify-center py-12 gap-2 text-slate-400">
                <Loader2 className="w-6 h-6 animate-spin text-[#D71920]" />
                <span className="text-xs font-semibold">टिप्पणियाँ लोड हो रही हैं...</span>
              </div>
            ) : sortedComments.length === 0 ? (
              <div className="flex flex-col items-center justify-center text-center py-12 space-y-2">
                <div className="w-12 h-12 rounded-2xl bg-red-50 border border-red-100 flex items-center justify-center text-[#D71920]">
                  <MessageCircle className="w-6 h-6" />
                </div>
                <p className="text-sm font-black text-[#171A21]">अभी कोई टिप्पणी नहीं</p>
                <p className="text-xs text-slate-500 max-w-[240px]">
                  इस रील पर सबसे पहले अपनी राय लिखें!
                </p>
              </div>
            ) : (
              sortedComments.map((c) => (
                <div key={c.id} className="flex items-start gap-2.5">
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-black shrink-0 mt-0.5 ${
                      c.is_staff
                        ? 'bg-[#D71920] text-white shadow-xs'
                        : 'bg-red-50 text-[#D71920] border border-red-200'
                    }`}
                  >
                    {c.author_name.charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1 rounded-2xl bg-[#F7F8FA] border border-slate-200/70 px-3 py-2 space-y-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-xs font-extrabold text-[#171A21]">
                        {c.author_name}
                      </span>
                      {c.is_staff && (
                        <>
                          <BadgeCheck className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                          <span className="px-1.5 py-0.5 rounded-full bg-red-50 border border-red-200 text-[#D71920] text-[9px] font-black">
                            {c.role_name || 'संपादकीय टीम'}
                          </span>
                        </>
                      )}
                      <span className="text-[10px] font-semibold text-slate-400">
                        · {formatRelativeHindi(c.created_at)}
                      </span>
                    </div>
                    <p className="text-[12.5px] text-slate-800 leading-relaxed break-words">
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

          {/* Sticky Composer Above Mobile Safe Area */}
          <form
            onSubmit={onSubmit}
            className="p-3 pb-[max(14px,env(safe-area-inset-bottom))] border-t border-slate-200/90 bg-white space-y-2 shrink-0"
          >
            {errorMsg && (
              <p className="flex items-center gap-1.5 text-[11px] font-bold text-[#D71920] px-1">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                {errorMsg}
              </p>
            )}

            {/* Quick Emoji Insert Strip */}
            <div className="flex items-center justify-between gap-1 px-1 overflow-x-auto scrollbar-hide">
              {QUICK_EMOJIS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => appendEmoji(emoji)}
                  aria-label={`${emoji} जोड़ें`}
                  className="w-9 h-8 rounded-full hover:bg-red-50 text-lg flex items-center justify-center transition-transform active:scale-125 cursor-pointer shrink-0"
                >
                  {emoji}
                </button>
              ))}
            </div>

            {!sessionUser && (
              <div className="flex items-center justify-between gap-2">
                <input
                  type="text"
                  value={guestName}
                  onChange={(e) => onGuestNameChange(e.target.value)}
                  placeholder="आपका नाम (वैकल्पिक)"
                  className="flex-1 min-w-0 rounded-full border border-slate-200 bg-[#F7F8FA] focus:bg-white px-3.5 py-1.5 text-xs text-[#171A21] placeholder:text-slate-400 focus:outline-none focus:border-[#D71920]"
                />
                <Link
                  href={`/login?redirectTo=${encodeURIComponent(`/reels?reel=${reel.slug}`)}`}
                  onClick={onClose}
                  className="px-2.5 py-1.5 rounded-full bg-red-50 text-[11px] font-extrabold text-[#D71920] hover:bg-red-100 shrink-0"
                >
                  लॉगिन
                </Link>
              </div>
            )}

            <div className="flex items-center gap-2">
              <span className="w-9 h-9 rounded-full bg-red-50 border border-red-200 text-[#D71920] text-xs font-black flex items-center justify-center shrink-0">
                {userInitial}
              </span>
              <input
                ref={inputRef}
                type="text"
                required
                value={commentInput}
                onChange={(e) => onCommentInputChange(e.target.value)}
                placeholder="अपनी टिप्पणी लिखें..."
                className="flex-1 min-w-0 h-10 rounded-full border border-slate-200 bg-[#F7F8FA] focus:bg-white px-4 text-[13px] text-[#171A21] placeholder:text-slate-400 focus:outline-none focus:border-[#D71920] transition-colors"
              />
              <button
                type="submit"
                disabled={posting || !commentInput.trim()}
                aria-label="टिप्पणी पोस्ट करें"
                className="w-10 h-10 rounded-full bg-[#D71920] hover:bg-[#AE1218] disabled:opacity-40 text-white flex items-center justify-center shrink-0 cursor-pointer transition-all active:scale-95 shadow-sm"
              >
                {posting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4 -ml-0.5" />
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </Portal>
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
    <Portal lockScroll onEscape={onClose}>
      <ModernSharePanel
        title={reel.title}
        shareUrl={shareUrl}
        thumbnailUrl={reel.thumbnail_url}
        eyebrow="Khabar Cut Reels"
        copied={copied}
        onCopyLink={onCopyLink}
        onNativeShare={onNativeShare}
        articleHref={articleHref}
        articleLabel={reel.cta_label || 'पूरी खबर पढ़ें'}
        onClose={onClose}
      />
    </Portal>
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
  clearMode?: boolean;
  onClearModeToggle?: () => void;
  canPiP?: boolean;
  onPiPToggle?: () => void;
  onSeekDelta?: (deltaSec: number) => void;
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
  clearMode = false,
  onClearModeToggle,
  canPiP = false,
  onPiPToggle,
  onSeekDelta,
  copied,
  onCopyLink,
  onClose,
}: ReelOptionsSheetProps) {
  const articleHref = getReelArticleHref(reel.article);

  return (
    <Portal lockScroll onEscape={onClose}>
      <div
        className="fixed inset-0 z-[9500] bg-slate-950/55 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
        onClick={onClose}
        role="dialog"
        aria-modal="true"
        aria-label="रील सेटिंग्स"
      >
        <div
          className="w-full sm:max-w-[420px] rounded-t-[28px] sm:rounded-[28px] bg-white text-[#171A21] border border-slate-200/90 p-5 pb-[max(20px,env(safe-area-inset-bottom))] space-y-4 shadow-[0_24px_80px_-16px_rgba(15,23,42,0.35)] animate-slide-up"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex flex-col items-center relative">
            <span className="sm:hidden w-10 h-1 rounded-full bg-slate-300 mb-3" />
            <div className="w-full flex items-center justify-between">
              <h3 className="text-[15px] font-black text-[#171A21]">प्लेयर विकल्प</h3>
              <button
                type="button"
                onClick={onClose}
                aria-label="बंद करें"
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-red-50 hover:text-[#D71920] text-slate-600 flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Playback Speed */}
          <div className="rounded-2xl bg-[#F7F8FA] border border-slate-200/80 p-3.5 space-y-2.5">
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
            className="w-full flex items-center justify-between gap-3 rounded-2xl bg-[#F7F8FA] hover:bg-slate-100/80 border border-slate-200/80 p-3.5 transition-colors cursor-pointer"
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

          {/* Quick Modern Tools: Seek -5/+5, Clear View, PiP */}
          {(onSeekDelta || onClearModeToggle || (canPiP && onPiPToggle)) && (
            <div className="grid grid-cols-2 gap-2">
              {onSeekDelta && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      onSeekDelta(-5);
                      onClose();
                    }}
                    className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-[#F7F8FA] border border-slate-200 hover:border-[#D71920]/50 hover:text-[#D71920] text-xs font-extrabold text-[#171A21] cursor-pointer transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> 5 सेकंड पीछे
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onSeekDelta(5);
                      onClose();
                    }}
                    className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-[#F7F8FA] border border-slate-200 hover:border-[#D71920]/50 hover:text-[#D71920] text-xs font-extrabold text-[#171A21] cursor-pointer transition-colors"
                  >
                    <RotateCw className="w-3.5 h-3.5" /> 5 सेकंड आगे
                  </button>
                </>
              )}
              {onClearModeToggle && (
                <button
                  type="button"
                  onClick={() => {
                    onClearModeToggle();
                    onClose();
                  }}
                  className={`flex items-center justify-center gap-1.5 py-2.5 rounded-xl border text-xs font-extrabold cursor-pointer transition-colors ${
                    clearMode
                      ? 'bg-[#D71920] border-[#D71920] text-white'
                      : 'bg-[#F7F8FA] border-slate-200 text-[#171A21] hover:border-[#D71920]/50 hover:text-[#D71920]'
                  }`}
                >
                  <EyeOff className="w-3.5 h-3.5" /> {clearMode ? 'UI दिखाएं' : 'क्लीन व्यू'}
                </button>
              )}
              {canPiP && onPiPToggle && (
                <button
                  type="button"
                  onClick={() => {
                    onPiPToggle();
                    onClose();
                  }}
                  className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-[#F7F8FA] border border-slate-200 hover:border-[#D71920]/50 hover:text-[#D71920] text-xs font-extrabold text-[#171A21] cursor-pointer transition-colors"
                >
                  <PictureInPicture2 className="w-3.5 h-3.5 text-[#D71920]" /> मिनी प्लेयर
                </button>
              )}
            </div>
          )}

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
            {reel.video_url && !reel.video_url.includes('youtube') && !reel.video_url.includes('youtu.be') && (
              <a
                href={reel.video_url}
                target="_blank"
                rel="noopener noreferrer"
                onClick={onClose}
                className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 hover:border-[#D71920]/40 hover:text-[#D71920] text-xs font-bold transition-colors"
              >
                <span className="flex items-center gap-2">
                  <ExternalLink className="w-4 h-4 text-slate-500" />
                  मूल वीडियो नए टैब में खोलें
                </span>
                <ArrowUpRight className="w-4 h-4" />
              </a>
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
    </Portal>
  );
}
