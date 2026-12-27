'use client';

import * as React from 'react';
import {
  BarChart3,
  MessageCircle,
  Pin,
  Trash2,
  Plus,
  Loader2,
  RefreshCw,
  RotateCcw,
  StopCircle,
  Heart,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  LIVE_REACTIONS_META,
  formatLiveRelativeTime,
  type LiveHubState,
} from '@/lib/live-stream';

interface LiveControlsPanelProps {
  initialState: LiveHubState;
}

export function LiveControlsPanel({ initialState }: LiveControlsPanelProps) {
  const [state, setState] = React.useState<LiveHubState>(initialState);
  const [loading, setLoading] = React.useState(false);

  // Create Poll form
  const [question, setQuestion] = React.useState('');
  const [options, setOptions] = React.useState<string[]>(['हाँ', 'नहीं']);
  const [creatingPoll, setCreatingPoll] = React.useState(false);
  const [confirmReset, setConfirmReset] = React.useState(false);

  const refreshState = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/live/controls');
      const json = (await res.json()) as { data?: LiveHubState; error?: string };
      if (!res.ok || !json.data) throw new Error(json.error || 'Refresh failed');
      setState(json.data);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Refresh नहीं हो सका');
    } finally {
      setLoading(false);
    }
  };

  const handleCreatePoll = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanOpts = options.map((o) => o.trim()).filter(Boolean);
    if (question.trim().length < 4 || cleanOpts.length < 2) {
      toast.error('प्रश्न और कम से कम 2 विकल्प भरें');
      return;
    }
    setCreatingPoll(true);
    try {
      const res = await fetch('/api/admin/live/controls', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: question.trim(), options: cleanOpts }),
      });
      const json = (await res.json()) as { data?: LiveHubState; error?: string };
      if (!res.ok || !json.data) throw new Error(json.error || 'पोल नहीं बन सका');
      setState(json.data);
      setQuestion('');
      setOptions(['हाँ', 'नहीं']);
      toast.success('नया लाइव जनमत पोल शुरू हो गया!');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'पोल त्रुटि');
    } finally {
      setCreatingPoll(false);
    }
  };

  const handleAction = async (
    payload:
      | { action: 'close_poll'; pollId: string }
      | { action: 'pin_chat'; messageId: string; pinned: boolean }
      | { action: 'delete_chat'; messageId: string },
    successMsg: string
  ) => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/live/controls', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as { data?: LiveHubState; error?: string };
      if (!res.ok || !json.data) throw new Error(json.error || 'Action failed');
      setState(json.data);
      toast.success(successMsg);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'त्रुटि हुई');
    } finally {
      setLoading(false);
    }
  };

  const handleResetReactions = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/live/controls', { method: 'DELETE' });
      const json = (await res.json()) as { data?: LiveHubState; error?: string };
      if (!res.ok || !json.data) throw new Error(json.error || 'Reset failed');
      setState(json.data);
      setConfirmReset(false);
      toast.success('सभी लाइव रिएक्शन काउंट रीसेट हो गए।');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'रीसेट त्रुटि');
    } finally {
      setLoading(false);
    }
  };

  const totalReactions = Object.values(state.reactions).reduce(
    (sum, n) => sum + Number(n || 0),
    0
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Live Poll Manager + Reaction Stats */}
      <div className="lg:col-span-5 space-y-6">
        <section className="rounded-3xl border border-slate-200/90 bg-white shadow-xs overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200/80 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-[#D71920]" />
              <h3 className="text-sm font-black text-[#171A21]">लाइव जनमत पोल कंट्रोल</h3>
            </div>
            <button
              type="button"
              onClick={() => void refreshState()}
              aria-label="ताज़ा करें"
              className="p-1.5 rounded-full hover:bg-red-50 text-slate-500 hover:text-[#D71920] cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>

          <div className="p-5 space-y-4">
            {state.activePoll && (
              <div className="rounded-2xl border border-red-200 bg-red-50/50 p-3.5 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[10px] font-black uppercase tracking-wider text-[#D71920]">
                      अभी लाइव पोल ({state.activePoll.totalVotes} वोट)
                    </span>
                    <p className="text-xs font-extrabold text-[#171A21] mt-0.5">
                      {state.activePoll.question}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      void handleAction(
                        { action: 'close_poll', pollId: state.activePoll!.id },
                        'लाइव पोल बंद कर दिया गया।'
                      )
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-red-200 text-[#D71920] text-[10.5px] font-extrabold hover:bg-[#D71920] hover:text-white transition-colors cursor-pointer shrink-0"
                  >
                    <StopCircle className="w-3 h-3" /> बंद करें
                  </button>
                </div>
                <div className="space-y-1.5">
                  {state.activePoll.options.map((opt) => (
                    <div
                      key={opt.id}
                      className="flex items-center justify-between text-[11.5px] bg-white rounded-lg px-2.5 py-1.5 border border-slate-200/80"
                    >
                      <span className="font-semibold text-[#171A21]">{opt.label}</span>
                      <span className="font-black text-[#D71920] tabular-nums">
                        {opt.votes} वोट
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <form onSubmit={handleCreatePoll} className="space-y-3">
              <div className="space-y-1">
                <label className="text-[11px] font-black uppercase tracking-wider text-slate-500">
                  नया पोल प्रश्न
                </label>
                <input
                  type="text"
                  maxLength={220}
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  placeholder="जैसे: क्या आप इस फैसले से सहमत हैं?"
                  className="w-full rounded-xl border border-slate-200 bg-[#F7F8FA] focus:bg-white px-3.5 py-2 text-xs font-bold text-[#171A21] focus:border-[#D71920] outline-none"
                />
              </div>

              <div className="space-y-2">
                <label className="text-[11px] font-black uppercase tracking-wider text-slate-500">
                  विकल्प (2–4)
                </label>
                {options.map((opt, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <input
                      type="text"
                      maxLength={80}
                      value={opt}
                      onChange={(e) =>
                        setOptions((prev) =>
                          prev.map((v, i) => (i === idx ? e.target.value : v))
                        )
                      }
                      placeholder={`विकल्प ${idx + 1}`}
                      className="flex-1 min-w-0 rounded-xl border border-slate-200 bg-[#F7F8FA] focus:bg-white px-3 py-1.5 text-xs text-[#171A21] focus:border-[#D71920] outline-none"
                    />
                    {options.length > 2 && (
                      <button
                        type="button"
                        onClick={() =>
                          setOptions((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="p-1.5 rounded-lg text-slate-400 hover:text-[#D71920] cursor-pointer"
                        aria-label="विकल्प हटाएं"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
                {options.length < 4 && (
                  <button
                    type="button"
                    onClick={() => setOptions((prev) => [...prev, ''])}
                    className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[#D71920] hover:underline cursor-pointer"
                  >
                    <Plus className="w-3 h-3" /> एक और विकल्प जोड़ें
                  </button>
                )}
              </div>

              <button
                type="submit"
                disabled={creatingPoll}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-full bg-[#D71920] hover:bg-[#AE1218] text-white text-xs font-extrabold transition-colors cursor-pointer disabled:opacity-50"
              >
                {creatingPoll ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <BarChart3 className="w-3.5 h-3.5" />
                )}
                नया लाइव पोल लॉन्च करें
              </button>
            </form>
          </div>
        </section>

        {/* Live Reaction Stats */}
        <section className="rounded-3xl border border-slate-200/90 bg-white shadow-xs p-5 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-black text-[#171A21] flex items-center gap-2">
              <Heart className="w-4 h-4 text-[#D71920]" /> लाइव रिएक्शन ({totalReactions})
            </h3>
            {confirmReset ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void handleResetReactions()}
                  className="px-2.5 py-1 rounded-full bg-[#D71920] text-white text-[10.5px] font-extrabold cursor-pointer"
                >
                  हाँ, रीसेट
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="px-2.5 py-1 rounded-full border border-slate-200 text-slate-600 text-[10.5px] font-bold cursor-pointer"
                >
                  नहीं
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-500 hover:text-[#D71920] cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" /> रीसेट
              </button>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2">
            {LIVE_REACTIONS_META.map((item) => (
              <div
                key={item.key}
                className="rounded-2xl border border-slate-200 bg-[#F7F8FA] p-2.5 text-center space-y-0.5"
              >
                <span className="text-xl leading-none block">{item.emoji}</span>
                <p className="text-sm font-black text-[#171A21] tabular-nums">
                  {state.reactions[item.key] ?? 0}
                </p>
                <p className="text-[10px] font-semibold text-slate-500">{item.label}</p>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Live Chat Moderation Panel */}
      <section className="lg:col-span-7 rounded-3xl border border-slate-200/90 bg-white shadow-xs overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200/80 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <MessageCircle className="w-4 h-4 text-[#D71920]" />
            <h3 className="text-sm font-black text-[#171A21]">
              लाइव चैट मॉडरेशन ({state.messages.length})
            </h3>
          </div>
          <button
            type="button"
            onClick={() => void refreshState()}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-slate-200 text-xs font-bold text-[#171A21] hover:border-[#D71920] hover:text-[#D71920] cursor-pointer"
          >
            <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} /> रिफ्रेश
          </button>
        </div>

        <div className="max-h-[520px] overflow-y-auto divide-y divide-slate-200/80">
          {state.messages.length === 0 ? (
            <p className="text-xs text-slate-500 text-center py-12">
              अभी कोई लाइव चैट संदेश नहीं आया है।
            </p>
          ) : (
            [...state.messages].reverse().map((msg) => (
              <div
                key={msg.id}
                className={`px-5 py-3 flex items-start justify-between gap-3 ${
                  msg.isPinned ? 'bg-red-50/60' : 'bg-white'
                }`}
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-xs font-extrabold text-[#171A21]">
                      {msg.authorName}
                    </span>
                    {msg.isStaff && (
                      <span className="px-1.5 py-0.5 rounded-full bg-red-50 border border-red-200 text-[#D71920] text-[9px] font-black">
                        {msg.authorRole || 'Staff'}
                      </span>
                    )}
                    {msg.isPinned && (
                      <span className="px-1.5 py-0.5 rounded-full bg-[#D71920] text-white text-[9px] font-black">
                        Pinned
                      </span>
                    )}
                    <span className="text-[10px] text-slate-400">
                      · {formatLiveRelativeTime(msg.createdAt)}
                    </span>
                  </div>
                  <p className="text-xs text-slate-700 break-words">{msg.body}</p>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      void handleAction(
                        {
                          action: 'pin_chat',
                          messageId: msg.id,
                          pinned: !msg.isPinned,
                        },
                        msg.isPinned ? 'संदेश अनपिन हो गया।' : 'संदेश पिन हो गया!'
                      )
                    }
                    aria-label={msg.isPinned ? 'अनपिन करें' : 'पिन करें'}
                    className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
                      msg.isPinned
                        ? 'bg-[#D71920] border-[#D71920] text-white'
                        : 'bg-white border-slate-200 text-slate-500 hover:border-[#D71920] hover:text-[#D71920]'
                    }`}
                  >
                    <Pin className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void handleAction(
                        { action: 'delete_chat', messageId: msg.id },
                        'चैट संदेश हटा दिया गया।'
                      )
                    }
                    aria-label="संदेश हटाएं"
                    className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-500 hover:border-[#D71920] hover:text-[#D71920] transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
