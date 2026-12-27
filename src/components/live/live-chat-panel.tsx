'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  Send,
  Pin,
  BadgeCheck,
  MessageCircle,
  Loader2,
  AlertCircle,
  Lock,
} from 'lucide-react';
import {
  formatLiveRelativeTime,
  type LiveChatMessageItem,
} from '@/lib/live-stream';

const CHAT_EMOJIS = ['👍', '❤️', '🔥', '👏', '🙏', '😮'];

interface LiveChatPanelProps {
  messages: LiveChatMessageItem[];
  chatEnabled: boolean;
  pinnedAnnouncement?: string;
  sessionUserName?: string | null;
  guestName: string;
  onGuestNameChange: (val: string) => void;
  input: string;
  onInputChange: (val: string) => void;
  sending: boolean;
  errorMsg: string | null;
  onSubmit: (e: React.FormEvent) => void;
}

export function LiveChatPanel({
  messages,
  chatEnabled,
  pinnedAnnouncement,
  sessionUserName,
  guestName,
  onGuestNameChange,
  input,
  onInputChange,
  sending,
  errorMsg,
  onSubmit,
}: LiveChatPanelProps) {
  const listRef = React.useRef<HTMLDivElement | null>(null);
  const inputRef = React.useRef<HTMLInputElement | null>(null);

  React.useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    if (distanceFromBottom < 140) {
      el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
    }
  }, [messages.length]);

  const pinnedMessage = React.useMemo(
    () => messages.find((m) => m.isPinned) || null,
    [messages]
  );

  const appendEmoji = (emoji: string) => {
    onInputChange(input ? `${input} ${emoji}` : emoji);
    inputRef.current?.focus();
  };

  const userInitial = (sessionUserName || guestName || 'द')
    .trim()
    .charAt(0)
    .toUpperCase();

  return (
    <div className="flex flex-col h-[460px] lg:h-[520px]">
      {/* Pinned Editorial Announcement / Pinned Chat */}
      {(pinnedAnnouncement || pinnedMessage) && (
        <div className="mx-3.5 mt-3 rounded-2xl border border-red-200 bg-red-50/80 px-3 py-2 flex items-start gap-2 shrink-0">
          <Pin className="w-3.5 h-3.5 text-[#D71920] shrink-0 mt-0.5" />
          <div className="min-w-0 text-[11.5px] leading-snug">
            <span className="font-black text-[#D71920] mr-1">
              {pinnedMessage ? `${pinnedMessage.authorName}:` : 'संपादकीय संदेश:'}
            </span>
            <span className="font-semibold text-[#171A21] break-words">
              {pinnedMessage ? pinnedMessage.body : pinnedAnnouncement}
            </span>
          </div>
        </div>
      )}

      {/* Messages Feed */}
      <div
        ref={listRef}
        className="flex-1 overflow-y-auto overscroll-contain px-3.5 py-3 space-y-2.5"
      >
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-4 space-y-2">
            <div className="w-11 h-11 rounded-2xl bg-red-50 border border-red-100 text-[#D71920] flex items-center justify-center">
              <MessageCircle className="w-5 h-5" />
            </div>
            <p className="text-sm font-black text-[#171A21]">लाइव चैट शुरू करें</p>
            <p className="text-xs text-slate-500 max-w-[220px]">
              इस प्रसारण पर सबसे पहले अपनी राय या सवाल लिखें।
            </p>
          </div>
        ) : (
          messages.map((msg) => (
            <div key={msg.id} className="flex items-start gap-2">
              <div
                className={`w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-black shrink-0 mt-0.5 ${
                  msg.isStaff
                    ? 'bg-[#D71920] text-white shadow-xs'
                    : 'bg-red-50 text-[#D71920] border border-red-200'
                }`}
              >
                {msg.authorName.charAt(0).toUpperCase()}
              </div>
              <div
                className={`min-w-0 flex-1 rounded-2xl px-3 py-2 border ${
                  msg.isPinned
                    ? 'bg-red-50/70 border-red-200'
                    : 'bg-[#F7F8FA] border-slate-200/70'
                }`}
              >
                <div className="flex items-center gap-1 flex-wrap">
                  <span className="text-[11.5px] font-extrabold text-[#171A21]">
                    {msg.authorName}
                  </span>
                  {msg.isStaff && (
                    <>
                      <BadgeCheck className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                      <span className="px-1.5 py-0.5 rounded-full bg-red-50 border border-red-200 text-[#D71920] text-[9px] font-black leading-none">
                        {msg.authorRole || 'संपादकीय टीम'}
                      </span>
                    </>
                  )}
                  <span className="text-[10px] font-semibold text-slate-400">
                    · {formatLiveRelativeTime(msg.createdAt)}
                  </span>
                </div>
                <p className="text-[12.5px] text-slate-800 leading-relaxed break-words mt-0.5">
                  {msg.body}
                </p>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Composer */}
      {chatEnabled ? (
        <form
          onSubmit={onSubmit}
          className="p-3 border-t border-slate-200/90 bg-white space-y-2 shrink-0"
        >
          {errorMsg && (
            <p className="flex items-center gap-1.5 text-[11px] font-bold text-[#D71920] px-1">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              {errorMsg}
            </p>
          )}

          {/* Quick Emoji Strip */}
          <div className="flex items-center justify-between gap-1 overflow-x-auto scrollbar-hide">
            {CHAT_EMOJIS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => appendEmoji(emoji)}
                aria-label={`${emoji} जोड़ें`}
                className="w-8 h-7 rounded-full hover:bg-red-50 text-base flex items-center justify-center transition-transform active:scale-125 cursor-pointer shrink-0"
              >
                {emoji}
              </button>
            ))}
          </div>

          {!sessionUserName && (
            <div className="flex items-center gap-2">
              <input
                type="text"
                maxLength={60}
                value={guestName}
                onChange={(e) => onGuestNameChange(e.target.value)}
                placeholder="आपका नाम (वैकल्पिक)"
                className="flex-1 min-w-0 rounded-full border border-slate-200 bg-[#F7F8FA] focus:bg-white px-3 py-1.5 text-[11.5px] text-[#171A21] placeholder:text-slate-400 focus:outline-none focus:border-[#D71920]"
              />
              <Link
                href="/login?redirectTo=%2Flive"
                className="px-2.5 py-1.5 rounded-full bg-red-50 text-[10.5px] font-extrabold text-[#D71920] hover:bg-red-100 shrink-0"
              >
                लॉगिन
              </Link>
            </div>
          )}

          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-full bg-red-50 border border-red-200 text-[#D71920] text-[11px] font-black flex items-center justify-center shrink-0">
              {userInitial}
            </span>
            <input
              ref={inputRef}
              type="text"
              maxLength={300}
              value={input}
              onChange={(e) => onInputChange(e.target.value)}
              placeholder="लाइव चैट में लिखें..."
              className="flex-1 min-w-0 h-9 rounded-full border border-slate-200 bg-[#F7F8FA] focus:bg-white px-3.5 text-xs text-[#171A21] placeholder:text-slate-400 focus:outline-none focus:border-[#D71920] transition-colors"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              aria-label="संदेश भेजें"
              className="w-9 h-9 rounded-full bg-[#D71920] hover:bg-[#AE1218] disabled:opacity-40 text-white flex items-center justify-center shrink-0 cursor-pointer transition-all active:scale-95 shadow-xs"
            >
              {sending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4 -ml-0.5" />
              )}
            </button>
          </div>
        </form>
      ) : (
        <div className="p-3.5 border-t border-slate-200/90 bg-[#F7F8FA] flex items-center justify-center gap-2 text-xs font-bold text-slate-500 shrink-0">
          <Lock className="w-3.5 h-3.5 text-[#D71920]" />
          लाइव चैट अभी संपादकीय टीम द्वारा बंद है
        </div>
      )}
    </div>
  );
}
