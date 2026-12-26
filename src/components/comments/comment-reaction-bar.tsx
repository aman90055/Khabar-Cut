'use client';

import * as React from 'react';
import { ThumbsUp, SmilePlus } from 'lucide-react';
import {
  COMMENT_EMOJI_PICKER_META,
  COMMENT_REACTION_EMOJI_MAP,
  COMMENT_REACTION_LABEL_MAP,
  createEmptyReactionsSnapshot,
  type CommentReactionKey,
  type CommentReactionsSnapshot,
} from '@/lib/comment-reactions';

interface CommentReactionBarProps {
  commentId: string;
  reactions?: CommentReactionsSnapshot;
  onReact: (commentId: string, reaction: CommentReactionKey) => void | Promise<void>;
  compact?: boolean;
}

/**
 * Clean White + Red Liquid UI reaction & upgraded like bar for comments.
 * Works across both Article Comments and Reel Comments Sheet.
 */
export function CommentReactionBar({
  commentId,
  reactions,
  onReact,
  compact = false,
}: CommentReactionBarProps) {
  const [pickerOpen, setPickerOpen] = React.useState(false);
  const [poppingKey, setPoppingKey] = React.useState<CommentReactionKey | null>(null);
  const containerRef = React.useRef<HTMLDivElement | null>(null);

  const snapshot = reactions ?? createEmptyReactionsSnapshot();
  const isLiked = snapshot.userReactions.includes('like');
  const likeCount = Number(snapshot.counts.like ?? 0);

  // Close picker on outside click
  React.useEffect(() => {
    if (!pickerOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setPickerOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [pickerOpen]);

  const triggerReact = (key: CommentReactionKey) => {
    try {
      navigator.vibrate?.(10);
    } catch {}
    setPoppingKey(key);
    setPickerOpen(false);
    setTimeout(() => {
      setPoppingKey((prev) => (prev === key ? null : prev));
    }, 320);
    void onReact(commentId, key);
  };

  // Active emoji pills (excluding primary 'like', shown separately as upgraded button)
  const activeEmojiChips = COMMENT_EMOJI_PICKER_META.filter(
    (item) => (snapshot.counts[item.key] ?? 0) > 0 || snapshot.userReactions.includes(item.key)
  );

  return (
    <div
      ref={containerRef}
      className={`relative flex flex-wrap items-center ${compact ? 'gap-1.5 mt-1.5' : 'gap-2 mt-2.5'}`}
    >
      {/* Upgraded Primary Like Button */}
      <button
        type="button"
        onClick={() => triggerReact('like')}
        aria-pressed={isLiked}
        aria-label={isLiked ? 'लाइक हटाएं' : 'लाइक करें'}
        className={`inline-flex items-center gap-1 rounded-full border font-extrabold transition-all cursor-pointer active:scale-95 ${
          compact ? 'px-2 py-0.5 text-[10.5px]' : 'px-2.5 py-1 text-[11.5px]'
        } ${
          isLiked
            ? 'bg-[#D71920] text-white border-[#D71920] shadow-xs'
            : 'bg-white text-slate-600 border-slate-200 hover:border-[#D71920]/50 hover:text-[#D71920]'
        }`}
      >
        <ThumbsUp
          className={`${compact ? 'w-3 h-3' : 'w-3.5 h-3.5'} transition-transform duration-200 ${
            poppingKey === 'like' ? 'scale-125 -rotate-12' : ''
          } ${isLiked ? 'fill-white text-white' : ''}`}
        />
        <span>लाइक</span>
        {likeCount > 0 && (
          <span className="tabular-nums font-black">{likeCount}</span>
        )}
      </button>

      {/* Inline Active Emoji Reaction Chips */}
      {activeEmojiChips.map((item) => {
        const active = snapshot.userReactions.includes(item.key);
        const count = Number(snapshot.counts[item.key] ?? 0);
        return (
          <button
            key={item.key}
            type="button"
            onClick={() => triggerReact(item.key)}
            aria-pressed={active}
            title={COMMENT_REACTION_LABEL_MAP[item.key]}
            className={`inline-flex items-center gap-1 rounded-full border font-bold transition-all cursor-pointer active:scale-95 ${
              compact ? 'px-2 py-0.5 text-[10.5px]' : 'px-2.5 py-1 text-[11.5px]'
            } ${
              active
                ? 'bg-red-50 text-[#D71920] border-red-300 shadow-xs'
                : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-red-200 hover:bg-red-50/50'
            }`}
          >
            <span
              className={`leading-none transition-transform duration-200 ${
                poppingKey === item.key ? 'scale-135' : ''
              }`}
            >
              {COMMENT_REACTION_EMOJI_MAP[item.key]}
            </span>
            {count > 0 && <span className="tabular-nums font-black">{count}</span>}
          </button>
        );
      })}

      {/* Add Reaction Picker Trigger */}
      <div className="relative">
        <button
          type="button"
          onClick={() => setPickerOpen((o) => !o)}
          aria-expanded={pickerOpen}
          aria-label="प्रतिक्रिया चुनें"
          title="रिएक्शन जोड़ें"
          className={`inline-flex items-center justify-center rounded-full border transition-all cursor-pointer active:scale-95 ${
            compact ? 'w-6 h-6' : 'h-7 px-2 gap-1 text-[11px] font-bold'
          } ${
            pickerOpen
              ? 'bg-red-50 text-[#D71920] border-red-300'
              : 'bg-white text-slate-500 border-slate-200 hover:border-[#D71920]/40 hover:text-[#D71920]'
          }`}
        >
          <SmilePlus className={compact ? 'w-3.5 h-3.5' : 'w-3.5 h-3.5'} />
          {!compact && <span className="hidden sm:inline">रिएक्ट</span>}
        </button>

        {/* Floating White + Red Liquid Emoji Picker */}
        {pickerOpen && (
          <div
            role="menu"
            aria-label="रिएक्शन चुनें"
            className="absolute bottom-full left-0 mb-2 z-50 flex items-center gap-1 p-1.5 rounded-full bg-white border border-slate-200 shadow-[0_12px_32px_-8px_rgba(15,23,42,0.22)]"
          >
            {COMMENT_EMOJI_PICKER_META.map((item) => {
              const active = snapshot.userReactions.includes(item.key);
              return (
                <button
                  key={item.key}
                  type="button"
                  role="menuitem"
                  onClick={() => triggerReact(item.key)}
                  title={item.label}
                  aria-label={item.label}
                  className={`w-8 h-8 rounded-full flex items-center justify-center text-base transition-all cursor-pointer hover:scale-125 active:scale-95 ${
                    active ? 'bg-red-100 ring-1 ring-[#D71920]/30' : 'hover:bg-slate-100'
                  }`}
                >
                  {item.emoji}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
