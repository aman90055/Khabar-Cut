'use client';

import * as React from 'react';
import {
  X,
  Plus,
  Trash2,
  MessageCircle,
  ListChecks,
  HelpCircle,
  Clock,
  ShieldCheck,
  Newspaper,
  PlayCircle,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { Portal } from '@/components/ui/portal';
import {
  ARTICLE_EMBED_TYPES,
  EMBED_META,
  createEmbedId,
  type ArticleCalloutTone,
  type ArticleEmbedBlock,
  type ArticleEmbedType,
} from '@/lib/article-embeds';

const ICON_BY_TYPE: Record<ArticleEmbedType, React.ComponentType<{ className?: string }>> = {
  poll: MessageCircle,
  highlights: ListChecks,
  faq: HelpCircle,
  timeline: Clock,
  callout: ShieldCheck,
  related: Newspaper,
  video: PlayCircle,
};

interface RecentArticlePick {
  id: string;
  title: string;
  slug: string;
  category?: { slug?: string | null } | null;
  featured_image?: { public_url?: string | null; url?: string | null } | null;
}

interface EmbedBlockModalProps {
  open: boolean;
  editingBlock: ArticleEmbedBlock | null;
  onClose: () => void;
  onSave: (block: ArticleEmbedBlock) => void;
}

export function EmbedBlockModal({
  open,
  editingBlock,
  onClose,
  onSave,
}: EmbedBlockModalProps) {
  const [blockType, setBlockType] = React.useState<ArticleEmbedType>('poll');
  const [error, setError] = React.useState('');

  // Poll fields
  const [pollKicker, setPollKicker] = React.useState('अपनी राय दें');
  const [pollQuestion, setPollQuestion] = React.useState('');
  const [pollOptions, setPollOptions] = React.useState<Array<{ id: string; label: string }>>([
    { id: 'opt-1', label: 'हाँ' },
    { id: 'opt-2', label: 'नहीं' },
  ]);

  // Highlights fields
  const [hlTitle, setHlTitle] = React.useState('इस खबर की मुख्य बातें');
  const [hlItems, setHlItems] = React.useState<string[]>(['', '']);

  // FAQ fields
  const [faqTitle, setFaqTitle] = React.useState('अक्सर पूछे जाने वाले सवाल');
  const [faqItems, setFaqItems] = React.useState<Array<{ q: string; a: string }>>([
    { q: '', a: '' },
  ]);

  // Timeline fields
  const [tlTitle, setTlTitle] = React.useState('घटनाक्रम (Timeline)');
  const [tlItems, setTlItems] = React.useState<
    Array<{ time: string; title: string; detail: string }>
  >([{ time: '', title: '', detail: '' }]);

  // Callout fields
  const [calloutTone, setCalloutTone] = React.useState<ArticleCalloutTone>('important');
  const [calloutTitle, setCalloutTitle] = React.useState('महत्वपूर्ण तथ्य');
  const [calloutBody, setCalloutBody] = React.useState('');

  // Related fields
  const [relKicker, setRelKicker] = React.useState('यह भी पढ़ें');
  const [relTitle, setRelTitle] = React.useState('');
  const [relHref, setRelHref] = React.useState('');
  const [relImage, setRelImage] = React.useState('');
  const [recentArticles, setRecentArticles] = React.useState<RecentArticlePick[]>([]);

  // Video fields
  const [vidTitle, setVidTitle] = React.useState('');
  const [vidUrl, setVidUrl] = React.useState('');
  const [vidAspect, setVidAspect] = React.useState<'16:9' | '9:16'>('16:9');

  // Hydrate when opening or switching editingBlock
  React.useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => {
      setError('');
      if (!editingBlock) {
        setBlockType('poll');
        setPollKicker('अपनी राय दें');
        setPollQuestion('');
        setPollOptions([
          { id: 'opt-1', label: 'हाँ' },
          { id: 'opt-2', label: 'नहीं' },
        ]);
        setHlTitle('इस खबर की मुख्य बातें');
        setHlItems(['', '']);
        setFaqTitle('अक्सर पूछे जाने वाले सवाल');
        setFaqItems([{ q: '', a: '' }]);
        setTlTitle('घटनाक्रम (Timeline)');
        setTlItems([{ time: '', title: '', detail: '' }]);
        setCalloutTone('important');
        setCalloutTitle('महत्वपूर्ण तथ्य');
        setCalloutBody('');
        setRelKicker('यह भी पढ़ें');
        setRelTitle('');
        setRelHref('');
        setRelImage('');
        setVidTitle('');
        setVidUrl('');
        setVidAspect('16:9');
        return;
      }

      setBlockType(editingBlock.type);
      switch (editingBlock.type) {
        case 'poll':
          setPollKicker(editingBlock.kicker || 'अपनी राय दें');
          setPollQuestion(editingBlock.question);
          setPollOptions(editingBlock.options);
          break;
        case 'highlights':
          setHlTitle(editingBlock.title);
          setHlItems(editingBlock.items);
          break;
        case 'faq':
          setFaqTitle(editingBlock.title);
          setFaqItems(editingBlock.items);
          break;
        case 'timeline':
          setTlTitle(editingBlock.title);
          setTlItems(
            editingBlock.items.map((i) => ({
              time: i.time,
              title: i.title,
              detail: i.detail || '',
            }))
          );
          break;
        case 'callout':
          setCalloutTone(editingBlock.tone);
          setCalloutTitle(editingBlock.title);
          setCalloutBody(editingBlock.body);
          break;
        case 'related':
          setRelKicker(editingBlock.kicker || 'यह भी पढ़ें');
          setRelTitle(editingBlock.title);
          setRelHref(editingBlock.href);
          setRelImage(editingBlock.imageUrl || '');
          break;
        case 'video':
          setVidTitle(editingBlock.title || '');
          setVidUrl(editingBlock.url);
          setVidAspect(editingBlock.aspect || '16:9');
          break;
      }
    }, 0);
    return () => window.clearTimeout(t);
  }, [open, editingBlock]);

  // Lazy-fetch recent articles when user switches to "यह भी पढ़ें"
  React.useEffect(() => {
    if (!open || blockType !== 'related' || recentArticles.length > 0) return;
    void fetch('/api/articles?limit=8&status=PUBLISHED')
      .then((r) => (r.ok ? r.json() : null))
      .then((json: { data?: RecentArticlePick[]; articles?: RecentArticlePick[] } | null) => {
        const list = json?.data || json?.articles || [];
        if (Array.isArray(list)) setRecentArticles(list.slice(0, 8));
      })
      .catch(() => {});
  }, [open, blockType, recentArticles.length]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const id = editingBlock?.id || createEmbedId(blockType);

    if (blockType === 'poll') {
      const q = pollQuestion.trim();
      const opts = pollOptions
        .map((o, idx) => ({ id: o.id || `opt-${idx + 1}`, label: o.label.trim() }))
        .filter((o) => Boolean(o.label));
      if (q.length < 3 || opts.length < 2) {
        setError('कृपया पोल प्रश्न और कम से कम 2 विकल्प भरें।');
        return;
      }
      onSave({
        type: 'poll',
        id,
        kicker: pollKicker.trim() || 'अपनी राय दें',
        question: q,
        options: opts.slice(0, 4),
      });
      return;
    }

    if (blockType === 'highlights') {
      const items = hlItems.map((s) => s.trim()).filter(Boolean);
      if (!hlTitle.trim() || items.length === 0) {
        setError('कृपया शीर्षक और कम से कम 1 बिंदु भरें।');
        return;
      }
      onSave({
        type: 'highlights',
        id,
        title: hlTitle.trim(),
        items: items.slice(0, 8),
      });
      return;
    }

    if (blockType === 'faq') {
      const items = faqItems
        .map((i) => ({ q: i.q.trim(), a: i.a.trim() }))
        .filter((i) => i.q.length >= 2 && i.a.length >= 2);
      if (!faqTitle.trim() || items.length === 0) {
        setError('कृपया कम से कम 1 पूरा सवाल और जवाब भरें।');
        return;
      }
      onSave({ type: 'faq', id, title: faqTitle.trim(), items: items.slice(0, 8) });
      return;
    }

    if (blockType === 'timeline') {
      const items = tlItems
        .map((i) => ({
          time: i.time.trim(),
          title: i.title.trim(),
          detail: i.detail.trim() || undefined,
        }))
        .filter((i) => i.time && i.title);
      if (!tlTitle.trim() || items.length === 0) {
        setError('कृपया कम से कम 1 समय और घटना शीर्षक भरें।');
        return;
      }
      onSave({ type: 'timeline', id, title: tlTitle.trim(), items: items.slice(0, 10) });
      return;
    }

    if (blockType === 'callout') {
      if (!calloutTitle.trim() || !calloutBody.trim()) {
        setError('कृपया शीर्षक और मुख्य विवरण दोनों भरें।');
        return;
      }
      onSave({
        type: 'callout',
        id,
        tone: calloutTone,
        title: calloutTitle.trim(),
        body: calloutBody.trim(),
      });
      return;
    }

    if (blockType === 'related') {
      const href = relHref.trim();
      if (!relTitle.trim() || (!href.startsWith('/') && !/^https?:\/\//i.test(href))) {
        setError('कृपया खबर शीर्षक और सही लिंक (/... या https://...) भरें।');
        return;
      }
      const img = relImage.trim();
      onSave({
        type: 'related',
        id,
        kicker: relKicker.trim() || 'यह भी पढ़ें',
        title: relTitle.trim(),
        href,
        imageUrl: img && (img.startsWith('/') || /^https?:\/\//i.test(img)) ? img : undefined,
      });
      return;
    }

    if (blockType === 'video') {
      const url = vidUrl.trim();
      if (!/^https?:\/\//i.test(url)) {
        setError('कृपया सही YouTube या MP4 वीडियो लिंक (https://...) डालें।');
        return;
      }
      onSave({
        type: 'video',
        id,
        title: vidTitle.trim() || undefined,
        url,
        aspect: vidAspect,
      });
    }
  };

  return (
    <Portal lockScroll onEscape={onClose}>
      <div
        className="fixed inset-0 z-[9500] bg-slate-950/55 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5"
        onClick={onClose}
        role="dialog"
        aria-modal="true"
        aria-label="इंटरैक्टिव ब्लॉक जोड़ें"
      >
        <form
          onSubmit={handleSubmit}
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-2xl max-h-[88vh] flex flex-col rounded-[28px] bg-white text-[#171A21] border border-slate-200 shadow-2xl overflow-hidden"
        >
          {/* Header */}
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3 shrink-0">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.14em] text-[#D71920]">
                Article Embed Studio
              </p>
              <h2 className="text-base font-black text-[#171A21]">
                {editingBlock ? 'इंटरैक्टिव ब्लॉक संपादित करें' : 'खबर के बीच में नया ब्लॉक जोड़ें'}
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="बंद करें"
              className="w-8 h-8 rounded-full bg-slate-100 hover:bg-red-50 hover:text-[#D71920] text-slate-600 flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-5 space-y-5">
            {/* 7 Block Type Picker */}
            {!editingBlock && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {ARTICLE_EMBED_TYPES.map((type) => {
                  const Icon = ICON_BY_TYPE[type];
                  const active = blockType === type;
                  return (
                    <button
                      key={type}
                      type="button"
                      onClick={() => {
                        setBlockType(type);
                        setError('');
                      }}
                      className={`p-2.5 rounded-2xl border text-left transition-all cursor-pointer space-y-1 ${
                        active
                          ? 'bg-red-50 border-[#D71920] shadow-xs'
                          : 'bg-[#F7F8FA] border-slate-200 hover:border-red-200 hover:bg-white'
                      }`}
                    >
                      <Icon
                        className={`w-4 h-4 ${
                          active ? 'text-[#D71920]' : 'text-slate-500'
                        }`}
                      />
                      <p className="text-xs font-black text-[#171A21] leading-tight">
                        {EMBED_META[type].label}
                      </p>
                      <p className="text-[10px] text-slate-500 leading-tight line-clamp-1">
                        {EMBED_META[type].shortDesc}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}

            {error && (
              <p className="flex items-center gap-1.5 text-xs font-bold text-[#D71920] bg-red-50 border border-red-200 rounded-xl px-3 py-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                {error}
              </p>
            )}

            {/* Dynamic Builder Form */}
            {blockType === 'poll' && (
              <div className="space-y-3.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <label className="text-[11px] font-black uppercase tracking-wider text-slate-500">
                    पोल हेडर (Kicker)
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setPollOptions([
                        { id: 'opt-1', label: 'हाँ' },
                        { id: 'opt-2', label: 'नहीं' },
                      ])
                    }
                    className="text-[11px] font-extrabold text-[#D71920] hover:underline cursor-pointer"
                  >
                    हाँ / नहीं प्रीसेट लगाएं
                  </button>
                </div>
                <input
                  type="text"
                  maxLength={60}
                  value={pollKicker}
                  onChange={(e) => setPollKicker(e.target.value)}
                  placeholder="अपनी राय दें"
                  className="w-full rounded-xl border border-slate-200 bg-[#F7F8FA] focus:bg-white px-3.5 py-2 text-xs font-bold outline-none focus:border-[#D71920]"
                />
                <div className="space-y-1">
                  <label className="text-[11px] font-black uppercase tracking-wider text-slate-500">
                    सवाल *
                  </label>
                  <textarea
                    rows={2}
                    maxLength={260}
                    value={pollQuestion}
                    onChange={(e) => setPollQuestion(e.target.value)}
                    placeholder="जैसे: क्या संसद में इस मुद्दे पर विशेष बहस होनी चाहिए?"
                    className="w-full rounded-xl border border-slate-200 bg-[#F7F8FA] focus:bg-white px-3.5 py-2.5 text-sm font-bold outline-none focus:border-[#D71920] resize-none"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-[11px] font-black uppercase tracking-wider text-slate-500">
                    विकल्प (2–4)
                  </label>
                  {pollOptions.map((opt, idx) => (
                    <div key={opt.id || idx} className="flex items-center gap-2">
                      <input
                        type="text"
                        maxLength={120}
                        value={opt.label}
                        onChange={(e) =>
                          setPollOptions((prev) =>
                            prev.map((v, i) =>
                              i === idx ? { ...v, label: e.target.value } : v
                            )
                          )
                        }
                        placeholder={`विकल्प ${idx + 1}`}
                        className="flex-1 min-w-0 rounded-xl border border-slate-200 bg-[#F7F8FA] focus:bg-white px-3 py-2 text-xs font-semibold outline-none focus:border-[#D71920]"
                      />
                      {pollOptions.length > 2 && (
                        <button
                          type="button"
                          onClick={() =>
                            setPollOptions((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="p-2 text-slate-400 hover:text-[#D71920] cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ))}
                  {pollOptions.length < 4 && (
                    <button
                      type="button"
                      onClick={() =>
                        setPollOptions((prev) => [
                          ...prev,
                          { id: `opt-${Date.now().toString(36)}`, label: '' },
                        ])
                      }
                      className="inline-flex items-center gap-1 text-xs font-extrabold text-[#D71920] hover:underline cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" /> एक और विकल्प जोड़ें
                    </button>
                  )}
                </div>
                <p className="text-[11px] text-slate-500 bg-[#F7F8FA] rounded-xl px-3 py-2 border border-slate-200/70">
                  💡 टिप: एक के बाद एक 2 या अधिक पोल डालने पर खबर में अपने आप <strong>&lt; 1 / N &gt;</strong> स्लाइडर बन जाता है।
                </p>
              </div>
            )}

            {blockType === 'highlights' && (
              <div className="space-y-3">
                <input
                  type="text"
                  maxLength={120}
                  value={hlTitle}
                  onChange={(e) => setHlTitle(e.target.value)}
                  placeholder="इस खबर की मुख्य बातें"
                  className="w-full rounded-xl border border-slate-200 bg-[#F7F8FA] focus:bg-white px-3.5 py-2 text-sm font-bold outline-none focus:border-[#D71920]"
                />
                {hlItems.map((item, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <span className="w-6 h-6 rounded-full bg-red-50 text-[#D71920] text-xs font-black flex items-center justify-center shrink-0">
                      {idx + 1}
                    </span>
                    <input
                      type="text"
                      maxLength={280}
                      value={item}
                      onChange={(e) =>
                        setHlItems((prev) =>
                          prev.map((v, i) => (i === idx ? e.target.value : v))
                        )
                      }
                      placeholder={`मुख्य बिंदु ${idx + 1}`}
                      className="flex-1 min-w-0 rounded-xl border border-slate-200 bg-[#F7F8FA] focus:bg-white px-3 py-2 text-xs outline-none focus:border-[#D71920]"
                    />
                    {hlItems.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setHlItems((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="p-2 text-slate-400 hover:text-[#D71920] cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
                {hlItems.length < 8 && (
                  <button
                    type="button"
                    onClick={() => setHlItems((prev) => [...prev, ''])}
                    className="inline-flex items-center gap-1 text-xs font-extrabold text-[#D71920] hover:underline cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> बिंदु जोड़ें
                  </button>
                )}
              </div>
            )}

            {blockType === 'faq' && (
              <div className="space-y-3">
                <input
                  type="text"
                  maxLength={120}
                  value={faqTitle}
                  onChange={(e) => setFaqTitle(e.target.value)}
                  placeholder="अक्सर पूछे जाने वाले सवाल"
                  className="w-full rounded-xl border border-slate-200 bg-[#F7F8FA] focus:bg-white px-3.5 py-2 text-sm font-bold outline-none focus:border-[#D71920]"
                />
                {faqItems.map((item, idx) => (
                  <div
                    key={idx}
                    className="rounded-2xl border border-slate-200 bg-[#F7F8FA] p-3 space-y-2"
                  >
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        maxLength={220}
                        value={item.q}
                        onChange={(e) =>
                          setFaqItems((prev) =>
                            prev.map((v, i) =>
                              i === idx ? { ...v, q: e.target.value } : v
                            )
                          )
                        }
                        placeholder={`सवाल ${idx + 1}`}
                        className="flex-1 min-w-0 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold outline-none focus:border-[#D71920]"
                      />
                      {faqItems.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setFaqItems((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="p-1.5 text-slate-400 hover:text-[#D71920] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <textarea
                      rows={2}
                      maxLength={500}
                      value={item.a}
                      onChange={(e) =>
                        setFaqItems((prev) =>
                          prev.map((v, i) =>
                            i === idx ? { ...v, a: e.target.value } : v
                          )
                        )
                      }
                      placeholder="जवाब लिखें..."
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs outline-none focus:border-[#D71920] resize-none"
                    />
                  </div>
                ))}
                {faqItems.length < 8 && (
                  <button
                    type="button"
                    onClick={() => setFaqItems((prev) => [...prev, { q: '', a: '' }])}
                    className="inline-flex items-center gap-1 text-xs font-extrabold text-[#D71920] hover:underline cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> सवाल-जवाब जोड़ें
                  </button>
                )}
              </div>
            )}

            {blockType === 'timeline' && (
              <div className="space-y-3">
                <input
                  type="text"
                  maxLength={120}
                  value={tlTitle}
                  onChange={(e) => setTlTitle(e.target.value)}
                  placeholder="घटनाक्रम (Timeline)"
                  className="w-full rounded-xl border border-slate-200 bg-[#F7F8FA] focus:bg-white px-3.5 py-2 text-sm font-bold outline-none focus:border-[#D71920]"
                />
                {tlItems.map((item, idx) => (
                  <div
                    key={idx}
                    className="rounded-2xl border border-slate-200 bg-[#F7F8FA] p-3 space-y-2"
                  >
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        maxLength={60}
                        value={item.time}
                        onChange={(e) =>
                          setTlItems((prev) =>
                            prev.map((v, i) =>
                              i === idx ? { ...v, time: e.target.value } : v
                            )
                          )
                        }
                        placeholder="समय/तारीख (जैसे 10:30 AM)"
                        className="w-36 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold outline-none focus:border-[#D71920]"
                      />
                      <input
                        type="text"
                        maxLength={180}
                        value={item.title}
                        onChange={(e) =>
                          setTlItems((prev) =>
                            prev.map((v, i) =>
                              i === idx ? { ...v, title: e.target.value } : v
                            )
                          )
                        }
                        placeholder="क्या हुआ..."
                        className="flex-1 min-w-0 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold outline-none focus:border-[#D71920]"
                      />
                      {tlItems.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setTlItems((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="p-1.5 text-slate-400 hover:text-[#D71920] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <input
                      type="text"
                      maxLength={340}
                      value={item.detail}
                      onChange={(e) =>
                        setTlItems((prev) =>
                          prev.map((v, i) =>
                            i === idx ? { ...v, detail: e.target.value } : v
                          )
                        )
                      }
                      placeholder="अतिरिक्त विवरण (वैकल्पिक)"
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs outline-none focus:border-[#D71920]"
                    />
                  </div>
                ))}
                {tlItems.length < 10 && (
                  <button
                    type="button"
                    onClick={() =>
                      setTlItems((prev) => [...prev, { time: '', title: '', detail: '' }])
                    }
                    className="inline-flex items-center gap-1 text-xs font-extrabold text-[#D71920] hover:underline cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> चरण जोड़ें
                  </button>
                )}
              </div>
            )}

            {blockType === 'callout' && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(
                    [
                      { key: 'important', label: 'महत्वपूर्ण तथ्य' },
                      { key: 'note', label: 'संपादकीय नोट' },
                      { key: 'fact-true', label: 'फैक्ट चेक: सच' },
                      { key: 'fact-false', label: 'फैक्ट चेक: भ्रामक' },
                    ] as const
                  ).map((t) => (
                    <button
                      key={t.key}
                      type="button"
                      onClick={() => {
                        setCalloutTone(t.key);
                        setCalloutTitle(t.label);
                      }}
                      className={`py-2 px-2 rounded-xl border text-[11px] font-extrabold cursor-pointer transition-colors ${
                        calloutTone === t.key
                          ? 'bg-[#D71920] border-[#D71920] text-white'
                          : 'bg-[#F7F8FA] border-slate-200 text-slate-700 hover:border-red-200'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  maxLength={120}
                  value={calloutTitle}
                  onChange={(e) => setCalloutTitle(e.target.value)}
                  placeholder="शीर्षक"
                  className="w-full rounded-xl border border-slate-200 bg-[#F7F8FA] focus:bg-white px-3.5 py-2 text-sm font-bold outline-none focus:border-[#D71920]"
                />
                <textarea
                  rows={3}
                  maxLength={600}
                  value={calloutBody}
                  onChange={(e) => setCalloutBody(e.target.value)}
                  placeholder="यहाँ खास जानकारी, आंकड़ा या फैक्ट चेक निष्कर्ष लिखें..."
                  className="w-full rounded-xl border border-slate-200 bg-[#F7F8FA] focus:bg-white px-3.5 py-2.5 text-xs outline-none focus:border-[#D71920] resize-none"
                />
              </div>
            )}

            {blockType === 'related' && (
              <div className="space-y-3">
                {recentArticles.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-black uppercase tracking-wider text-slate-500">
                      प्रकाशित खबरों में से तुरंत चुनें
                    </p>
                    <div className="max-h-36 overflow-y-auto space-y-1 rounded-2xl border border-slate-200 p-1.5 bg-[#F7F8FA]">
                      {recentArticles.map((art) => {
                        const catSlug = art.category?.slug || 'national';
                        const artHref = `/${catSlug}/${art.slug}`;
                        const img =
                          art.featured_image?.public_url || art.featured_image?.url || '';
                        return (
                          <button
                            key={art.id}
                            type="button"
                            onClick={() => {
                              setRelTitle(art.title);
                              setRelHref(artHref);
                              setRelImage(img);
                            }}
                            className="w-full text-left px-3 py-2 rounded-xl bg-white hover:bg-red-50 border border-transparent hover:border-red-200 text-xs font-bold text-[#171A21] line-clamp-1 cursor-pointer transition-colors"
                          >
                            {art.title}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
                <input
                  type="text"
                  maxLength={60}
                  value={relKicker}
                  onChange={(e) => setRelKicker(e.target.value)}
                  placeholder="यह भी पढ़ें"
                  className="w-full rounded-xl border border-slate-200 bg-[#F7F8FA] focus:bg-white px-3.5 py-2 text-xs font-bold outline-none focus:border-[#D71920]"
                />
                <input
                  type="text"
                  maxLength={220}
                  value={relTitle}
                  onChange={(e) => setRelTitle(e.target.value)}
                  placeholder="जुड़ी खबर की हेडलाइन *"
                  className="w-full rounded-xl border border-slate-200 bg-[#F7F8FA] focus:bg-white px-3.5 py-2 text-sm font-bold outline-none focus:border-[#D71920]"
                />
                <input
                  type="text"
                  maxLength={500}
                  value={relHref}
                  onChange={(e) => setRelHref(e.target.value)}
                  placeholder="/national/article-slug या https://..."
                  className="w-full rounded-xl border border-slate-200 bg-[#F7F8FA] focus:bg-white px-3.5 py-2 text-xs outline-none focus:border-[#D71920]"
                />
                <input
                  type="text"
                  maxLength={500}
                  value={relImage}
                  onChange={(e) => setRelImage(e.target.value)}
                  placeholder="थंबनेल इमेज URL (वैकल्पिक)"
                  className="w-full rounded-xl border border-slate-200 bg-[#F7F8FA] focus:bg-white px-3.5 py-2 text-xs outline-none focus:border-[#D71920]"
                />
              </div>
            )}

            {blockType === 'video' && (
              <div className="space-y-3">
                <input
                  type="url"
                  maxLength={500}
                  value={vidUrl}
                  onChange={(e) => setVidUrl(e.target.value)}
                  placeholder="https://www.youtube.com/watch?v=... या MP4 लिंक *"
                  className="w-full rounded-xl border border-slate-200 bg-[#F7F8FA] focus:bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#D71920]"
                />
                <input
                  type="text"
                  maxLength={180}
                  value={vidTitle}
                  onChange={(e) => setVidTitle(e.target.value)}
                  placeholder="वीडियो कैप्शन / शीर्षक (वैकल्पिक)"
                  className="w-full rounded-xl border border-slate-200 bg-[#F7F8FA] focus:bg-white px-3.5 py-2 text-xs font-bold outline-none focus:border-[#D71920]"
                />
                <div className="flex items-center gap-2">
                  {(['16:9', '9:16'] as const).map((ratio) => (
                    <button
                      key={ratio}
                      type="button"
                      onClick={() => setVidAspect(ratio)}
                      className={`flex-1 py-2 rounded-xl border text-xs font-extrabold cursor-pointer ${
                        vidAspect === ratio
                          ? 'bg-[#D71920] border-[#D71920] text-white'
                          : 'bg-[#F7F8FA] border-slate-200 text-slate-700'
                      }`}
                    >
                      {ratio === '16:9' ? '16:9 सामान्य वीडियो' : '9:16 रील / शॉर्ट्स'}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="px-5 py-3.5 border-t border-slate-200 bg-[#F7F8FA] flex items-center justify-end gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-full border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:border-slate-300 cursor-pointer"
            >
              रद्द करें
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-[#D71920] hover:bg-[#AE1218] text-white text-xs font-extrabold cursor-pointer shadow-xs"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              {editingBlock ? 'अपडेट करें' : 'खबर में जोड़ें'}
            </button>
          </div>
        </form>
      </div>
    </Portal>
  );
}
