'use client';

import * as React from 'react';
import { BarChart3, CheckCircle2, Loader2 } from 'lucide-react';
import type { LivePollSnapshot } from '@/lib/live-stream';

interface LivePollCardProps {
  poll: LivePollSnapshot;
  voting: boolean;
  onVote: (pollId: string, optionId: string) => void;
}

export function LivePollCard({ poll, voting, onVote }: LivePollCardProps) {
  const hasVoted = Boolean(poll.userVotedOptionId);

  return (
    <section
      aria-label="लाइव जनमत"
      className="rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5 shadow-xs space-y-3.5"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-8 h-8 rounded-xl bg-red-50 border border-red-200 text-[#D71920] flex items-center justify-center shrink-0">
            <BarChart3 className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <p className="text-[10px] font-black uppercase tracking-[0.12em] text-[#D71920]">
              लाइव जनमत पोल
            </p>
            <h3 className="text-sm font-black text-[#171A21] leading-snug">
              {poll.question}
            </h3>
          </div>
        </div>
        <span className="px-2.5 py-1 rounded-full bg-[#F7F8FA] border border-slate-200 text-[10.5px] font-extrabold text-slate-600 tabular-nums shrink-0">
          {poll.totalVotes} वोट
        </span>
      </div>

      <div className="space-y-2">
        {poll.options.map((opt) => {
          const pct =
            poll.totalVotes > 0 ? Math.round((opt.votes / poll.totalVotes) * 100) : 0;
          const isSelected = poll.userVotedOptionId === opt.id;

          return (
            <button
              key={opt.id}
              type="button"
              disabled={voting}
              onClick={() => onVote(poll.id, opt.id)}
              aria-pressed={isSelected}
              className={`relative w-full overflow-hidden rounded-xl border text-left px-3.5 py-2.5 transition-all cursor-pointer active:scale-[0.99] disabled:opacity-70 ${
                isSelected
                  ? 'border-[#D71920] bg-red-50/40'
                  : 'border-slate-200 bg-[#F7F8FA] hover:border-[#D71920]/50 hover:bg-white'
              }`}
            >
              {(hasVoted || poll.totalVotes > 0) && (
                <span
                  className={`absolute inset-y-0 left-0 transition-all duration-500 ${
                    isSelected ? 'bg-[#D71920]/15' : 'bg-slate-200/70'
                  }`}
                  style={{ width: `${pct}%` }}
                  aria-hidden="true"
                />
              )}
              <div className="relative flex items-center justify-between gap-2 text-xs">
                <span className="font-bold text-[#171A21] flex items-center gap-1.5 min-w-0">
                  {isSelected && (
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#D71920] shrink-0" />
                  )}
                  <span className="truncate">{opt.label}</span>
                </span>
                <span className="font-black text-[#171A21] tabular-nums shrink-0 flex items-center gap-1">
                  {voting && isSelected ? (
                    <Loader2 className="w-3 h-3 animate-spin text-[#D71920]" />
                  ) : null}
                  {hasVoted || poll.totalVotes > 0 ? `${pct}%` : 'वोट दें'}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
