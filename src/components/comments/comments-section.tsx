'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { MessageSquare, Send, Clock, AlertCircle, CheckCircle2, Flame } from 'lucide-react';
import { formatIstDateTime } from '@/lib/date';
import {
  createEmptyReactionsSnapshot,
  getOrCreateCommentVisitorId,
  toggleReactionSnapshot,
  type CommentReactionKey,
  type CommentReactionsSnapshot,
} from '@/lib/comment-reactions';
import { CommentReactionBar } from '@/components/comments/comment-reaction-bar';
import { SwipeableTabBar } from '@/components/ui/swipeable-tabs';

interface Comment {
  id: string;
  author_name: string;
  body: string;
  created_at: string;
  reactions?: CommentReactionsSnapshot;
}

type SortKey = 'popular' | 'newest' | 'oldest';

export function CommentsSection({ articleId }: { articleId: string }) {
  const [comments, setComments] = useState<Comment[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [sortBy, setSortBy] = useState<SortKey>('popular');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [formData, setFormData] = useState({
    author_name: '',
    author_email: '',
    body: '',
  });

  const fetchComments = useCallback(async () => {
    try {
      const sid = getOrCreateCommentVisitorId();
      const qs = sid ? `?visitorId=${encodeURIComponent(sid)}` : '';
      const res = await fetch(`/api/articles/${encodeURIComponent(articleId)}/comments${qs}`, {
        cache: 'no-store',
      });
      const json = await res.json();
      if (res.ok) {
        setComments(json.data || []);
      }
    } catch (err) {
      console.error('Error fetching comments:', err);
    } finally {
      setLoading(false);
    }
  }, [articleId]);

  useEffect(() => {
    let active = true;
    const sid = getOrCreateCommentVisitorId();
    const qs = sid ? `?visitorId=${encodeURIComponent(sid)}` : '';
    fetch(`/api/articles/${encodeURIComponent(articleId)}/comments${qs}`, {
      cache: 'no-store',
    })
      .then(async (res) => {
        const json = await res.json();
        if (!active) return;
        if (res.ok) {
          setComments(json.data || []);
        }
      })
      .catch((err) => {
        if (active) console.error('Error fetching comments:', err);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [articleId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);

    try {
      const res = await fetch(`/api/articles/${encodeURIComponent(articleId)}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      if (res.ok) {
        const json = (await res.json().catch(() => null)) as {
          data?: Comment;
          pendingModeration?: boolean;
        } | null;
        if (json?.pendingModeration) {
          setFeedback({
            type: 'ok',
            text: 'आपकी टिप्पणी सबमिट हो गई है और समीक्षा के बाद लाइव होगी।',
          });
        } else {
          if (json?.data) {
            setComments((prev) => [
              ...prev,
              {
                ...json.data!,
                reactions: json.data!.reactions ?? createEmptyReactionsSnapshot(),
              },
            ]);
          } else {
            void fetchComments();
          }
          setFeedback({
            type: 'ok',
            text: 'आपकी टिप्पणी लाइव हो गई है!',
          });
        }
        setFormData({ author_name: '', author_email: '', body: '' });
      } else {
        const errData = (await res.json().catch(() => null)) as { error?: string } | null;
        setFeedback({
          type: 'err',
          text:
            typeof errData?.error === 'string'
              ? errData.error
              : 'टिप्पणी सबमिट करने में समस्या आई।',
        });
      }
    } catch {
      setFeedback({ type: 'err', text: 'नेटवर्क त्रुटि — कृपया दोबारा प्रयास करें।' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleReactComment = async (commentId: string, reaction: CommentReactionKey) => {
    const sid = getOrCreateCommentVisitorId() || `kc_${Date.now().toString(36)}`;
    let prevSnapshot: CommentReactionsSnapshot | undefined;

    setComments((prev) =>
      prev.map((c) => {
        if (c.id !== commentId) return c;
        prevSnapshot = c.reactions;
        return {
          ...c,
          reactions: toggleReactionSnapshot(c.reactions, reaction),
        };
      })
    );

    try {
      const res = await fetch(
        `/api/articles/${encodeURIComponent(articleId)}/comments/${encodeURIComponent(commentId)}/react`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ reaction, visitorId: sid }),
        }
      );
      if (res.ok) {
        const json = (await res.json().catch(() => null)) as {
          reactions?: CommentReactionsSnapshot;
        } | null;
        if (json?.reactions) {
          setComments((prev) =>
            prev.map((c) =>
              c.id === commentId ? { ...c, reactions: json.reactions } : c
            )
          );
        }
      } else {
        // Rollback on failure
        setComments((prev) =>
          prev.map((c) => (c.id === commentId ? { ...c, reactions: prevSnapshot } : c))
        );
      }
    } catch {
      setComments((prev) =>
        prev.map((c) => (c.id === commentId ? { ...c, reactions: prevSnapshot } : c))
      );
    }
  };

  const sortedComments = useMemo(() => {
    const list = [...comments];
    if (sortBy === 'popular') {
      list.sort((a, b) => {
        const scoreA = (a.reactions?.total ?? 0) + (a.reactions?.counts.like ?? 0);
        const scoreB = (b.reactions?.total ?? 0) + (b.reactions?.counts.like ?? 0);
        if (scoreB !== scoreA) return scoreB - scoreA;
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      });
    } else if (sortBy === 'newest') {
      list.sort(
        (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );
    } else {
      list.sort(
        (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
      );
    }
    return list;
  }, [comments, sortBy]);

  const totalReactions = useMemo(
    () => comments.reduce((sum, c) => sum + Number(c.reactions?.total ?? 0), 0),
    [comments]
  );

  return (
    <section className="mt-10 pt-8 border-t border-slate-200 space-y-6 no-print">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-red-50 border border-red-200 flex items-center justify-center shrink-0">
            <MessageSquare className="w-5 h-5 text-[#D71920]" />
          </div>
          <div>
            <h3 className="text-lg sm:text-xl font-black text-[#171A21] leading-tight">
              टिप्पणियाँ{' '}
              <span className="text-[#D71920] tabular-nums">({comments.length})</span>
            </h3>
            <p className="text-[11px] font-semibold text-slate-500">
              {totalReactions > 0
                ? `${totalReactions} कुल लाइक व रिएक्शन`
                : 'अपनी राय लिखें और दूसरों की टिप्पणी पर रिएक्ट करें'}
            </p>
          </div>
        </div>

        {comments.length > 1 && (
          <SwipeableTabBar<SortKey>
            variant="compact"
            ariaLabel="टिप्पणियाँ क्रमबद्ध करें"
            activeKey={sortBy}
            onChange={setSortBy}
            className="sm:w-auto"
            items={[
              { key: 'popular', label: 'लोकप्रिय', icon: Flame },
              { key: 'newest', label: 'नए' },
              { key: 'oldest', label: 'पुराने' },
            ]}
          />
        )}
      </div>

      {/* Compose Form (Clean White + Red Liquid UI) */}
      <div className="bg-white border border-slate-200 rounded-3xl p-5 sm:p-7 shadow-xs">
        <h4 className="text-sm sm:text-base font-black text-[#171A21] mb-4">
          अपनी राय साझा करें
        </h4>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="author_name"
                className="text-[11px] font-extrabold text-slate-500 uppercase tracking-wider"
              >
                नाम
              </label>
              <input
                id="author_name"
                type="text"
                required
                value={formData.author_name}
                onChange={(e) => setFormData({ ...formData, author_name: e.target.value })}
                className="w-full px-4 py-2.5 bg-[#F7F8FA] border border-slate-200 rounded-xl text-sm text-[#171A21] outline-none focus:bg-white focus:border-[#D71920] focus:ring-2 focus:ring-[#D71920]/10 transition-all placeholder:text-slate-400"
                placeholder="अपना नाम दर्ज करें"
              />
            </div>
            <div className="space-y-1.5">
              <label
                htmlFor="author_email"
                className="text-[11px] font-extrabold text-slate-500 uppercase tracking-wider"
              >
                ईमेल
              </label>
              <input
                id="author_email"
                type="email"
                required
                value={formData.author_email}
                onChange={(e) => setFormData({ ...formData, author_email: e.target.value })}
                className="w-full px-4 py-2.5 bg-[#F7F8FA] border border-slate-200 rounded-xl text-sm text-[#171A21] outline-none focus:bg-white focus:border-[#D71920] focus:ring-2 focus:ring-[#D71920]/10 transition-all placeholder:text-slate-400"
                placeholder="अपना ईमेल दर्ज करें"
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <label
              htmlFor="body"
              className="text-[11px] font-extrabold text-slate-500 uppercase tracking-wider"
            >
              टिप्पणी
            </label>
            <textarea
              id="body"
              required
              rows={3}
              value={formData.body}
              onChange={(e) => setFormData({ ...formData, body: e.target.value })}
              className="w-full px-4 py-3 bg-[#F7F8FA] border border-slate-200 rounded-xl text-sm text-[#171A21] outline-none focus:bg-white focus:border-[#D71920] focus:ring-2 focus:ring-[#D71920]/10 transition-all resize-none placeholder:text-slate-400"
              placeholder="इस खबर पर आपकी राय क्या है?"
            />
          </div>

          {feedback && (
            <div
              className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-bold border ${
                feedback.type === 'ok'
                  ? 'bg-red-50/70 border-red-200 text-[#D71920]'
                  : 'bg-red-50 border-red-300 text-[#AE1218]'
              }`}
            >
              {feedback.type === 'ok' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full sm:w-auto px-7 py-2.5 bg-[#D71920] hover:bg-[#AE1218] text-white font-black text-sm rounded-full transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 shadow-sm cursor-pointer active:scale-95"
          >
            {submitting ? 'भेज रहा है...' : 'टिप्पणी पोस्ट करें'}
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>

      {/* Comments List with Upgraded Likes & Reactions */}
      <div className="space-y-4">
        {loading ? (
          <div className="text-center py-10">
            <div className="inline-block w-7 h-7 border-2 border-slate-200 border-t-[#D71920] rounded-full animate-spin" />
          </div>
        ) : sortedComments.length > 0 ? (
          sortedComments.map((comment, idx) => {
            const isTop = sortBy === 'popular' && idx === 0 && (comment.reactions?.total ?? 0) > 0;
            return (
              <article
                key={comment.id}
                className={`p-4 sm:p-5 rounded-2xl border transition-colors ${
                  isTop
                    ? 'bg-red-50/30 border-red-200'
                    : 'bg-white border-slate-200 hover:border-red-200/80'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-full bg-red-50 border border-red-200 text-[#D71920] flex items-center justify-center font-black text-sm shrink-0">
                    {comment.author_name.charAt(0).toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h5 className="text-sm font-black text-[#171A21] truncate">
                        {comment.author_name}
                      </h5>
                      {isTop && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#D71920] text-white text-[9.5px] font-black uppercase tracking-wider">
                          <Flame className="w-2.5 h-2.5" /> टॉप कमेंट
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1 text-[10.5px] text-slate-400 font-semibold">
                        <Clock className="w-3 h-3" />
                        {formatIstDateTime(comment.created_at)}
                      </span>
                    </div>

                    <p className="mt-1.5 text-[14px] text-slate-700 leading-relaxed whitespace-pre-line break-words">
                      {comment.body}
                    </p>

                    <CommentReactionBar
                      commentId={comment.id}
                      reactions={comment.reactions}
                      onReact={handleReactComment}
                    />
                  </div>
                </div>
              </article>
            );
          })
        ) : (
          <div className="text-center py-10 bg-white border border-slate-200 rounded-3xl">
            <MessageSquare className="w-9 h-9 text-slate-300 mx-auto mb-2.5" />
            <p className="text-sm font-bold text-slate-600">
              अभी कोई टिप्पणी नहीं। सबसे पहले अपनी राय लिखें!
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
