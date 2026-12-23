'use client';

import * as React from 'react';
import {
  Sparkles,
  FileText,
  ShieldCheck,
  Wand2,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  X,
} from 'lucide-react';
import { toast } from 'sonner';

interface ArticleAiToolbarProps {
  title: string;
  bodyPlain: string;
  categoryName: string;
  locationName?: string;
  keywords?: string[];
  onApplySummary: (summary: string) => void;
  onApplyDraft: (htmlDraft: string) => void;
  onCleanNoise: () => void;
}

interface FactCheckReport {
  confidenceScore?: number;
  verifiedClaims?: string[];
  flaggedMisinformation?: string[];
  factCheckNotes?: string;
  manualReviewRequired?: boolean;
}

function markdownToSimpleHtml(md: string): string {
  const escaped = md
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
  return escaped
    .split(/\n{2,}/)
    .map((block) => {
      const t = block.trim();
      if (!t) return '';
      if (t.startsWith('### ')) return `<h3>${t.slice(4)}</h3>`;
      if (t.startsWith('## ')) return `<h2>${t.slice(3)}</h2>`;
      if (t.startsWith('# ')) return `<h2>${t.slice(2)}</h2>`;
      const bolded = t.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
      return `<p>${bolded.replace(/\n/g, '<br/>')}</p>`;
    })
    .filter(Boolean)
    .join('\n');
}

export function ArticleAiToolbar({
  title,
  bodyPlain,
  categoryName,
  locationName,
  keywords = [],
  onApplySummary,
  onApplyDraft,
  onCleanNoise,
}: ArticleAiToolbarProps) {
  const [busy, setBusy] = React.useState<'summary' | 'draft' | 'fact' | null>(null);
  const [factReport, setFactReport] = React.useState<FactCheckReport | null>(null);

  const handleSummary = async () => {
    const source = bodyPlain.trim() || title.trim();
    if (source.length < 15) {
      toast.error('पहले हेडलाइन या खबर की सामग्री लिखें');
      return;
    }
    setBusy('summary');
    try {
      const res = await fetch('/api/admin/ai/summarize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: `${title}\n\n${bodyPlain.slice(0, 3000)}` }),
      });
      const json = (await res.json()) as {
        twoLineSummary?: string;
        oneLineSummary?: string;
        error?: string;
      };
      if (!res.ok) throw new Error(json?.error || 'Summary failed');
      const best = (json.twoLineSummary || json.oneLineSummary || '').trim();
      if (!best) throw new Error('Empty summary');
      onApplySummary(best.slice(0, 300));
      toast.success('AI Summary तैयार होकर Deck में जुड़ गया!');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'AI Summary बनाने में समस्या आई');
    } finally {
      setBusy(null);
    }
  };

  const handleDraft = async () => {
    if (title.trim().length < 6) {
      toast.error('पहले एक साफ़ हेडलाइन लिखें');
      return;
    }
    if (bodyPlain.trim().length > 40) {
      const ok = window.confirm(
        'आपके आर्टिकल में पहले से सामग्री मौजूद है। क्या आप नया AI ड्राफ्ट इसकी जगह जोड़ना चाहते हैं?'
      );
      if (!ok) return;
    }
    setBusy('draft');
    try {
      const hasDevanagari = /[\u0900-\u097F]/.test(title);
      const res = await fetch('/api/admin/ai/writer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          headline: title.trim(),
          topic: title.trim(),
          keywords: keywords.join(', '),
          category: categoryName || 'General',
          location: locationName || 'National',
          language: hasDevanagari ? 'Hindi (Devanagari)' : 'English',
          type: 'News Report',
        }),
      });
      const json = (await res.json()) as { articleText?: string; error?: string };
      if (!res.ok || !json.articleText) {
        throw new Error(json?.error || 'AI Draft failed');
      }
      if (/gemini api key|not configured/i.test(json.articleText)) {
        throw new Error('AI key उपलब्ध नहीं है');
      }
      onApplyDraft(markdownToSimpleHtml(json.articleText));
      toast.success('AI न्यूज़ ड्राफ्ट तैयार! कृपया प्रकाशित करने से पहले तथ्य जांच लें।');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'AI ड्राफ्ट बनाने में समस्या आई');
    } finally {
      setBusy(null);
    }
  };

  const handleFactCheck = async () => {
    const text = `${title}\n\n${bodyPlain}`.trim();
    if (text.length < 30) {
      toast.error('फैक्ट-चेक के लिए कम से कम एक छोटा पैराग्राफ लिखें');
      return;
    }
    setBusy('fact');
    try {
      const res = await fetch('/api/admin/ai/fact-check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: text.slice(0, 3500) }),
      });
      const json = (await res.json()) as FactCheckReport & { error?: string };
      if (!res.ok) throw new Error(json?.error || 'Fact check failed');
      setFactReport(json);
      toast.success('AI फैक्ट-चेक रिपोर्ट तैयार!');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'फैक्ट-चेक में समस्या आई');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[#C8A45D]/35 bg-[#FDFBF6] dark:bg-[#101A2C] px-3.5 py-2.5">
        <span className="inline-flex items-center gap-1.5 text-[10.5px] font-black uppercase tracking-[0.12em] text-[#8F6F2C] dark:text-[#DEC285] mr-1">
          <Sparkles className="w-3.5 h-3.5" /> AI Newsroom
        </span>

        <button
          type="button"
          disabled={busy !== null}
          onClick={() => void handleSummary()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-[#0B1220] border border-slate-200 dark:border-[#24344F] hover:border-[#D71920] text-[#101A2C] dark:text-slate-100 text-[11px] font-bold disabled:opacity-50 cursor-pointer transition-colors"
        >
          {busy === 'summary' ? <Loader2 className="w-3 h-3 animate-spin" /> : <FileText className="w-3 h-3 text-[#D71920]" />}
          AI Summary
        </button>

        <button
          type="button"
          disabled={busy !== null}
          onClick={() => void handleDraft()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-[#0B1220] border border-slate-200 dark:border-[#24344F] hover:border-[#D71920] text-[#101A2C] dark:text-slate-100 text-[11px] font-bold disabled:opacity-50 cursor-pointer transition-colors"
        >
          {busy === 'draft' ? <Loader2 className="w-3 h-3 animate-spin" /> : <Wand2 className="w-3 h-3 text-[#C8A45D]" />}
          AI Draft
        </button>

        <button
          type="button"
          disabled={busy !== null}
          onClick={() => void handleFactCheck()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-[#0B1220] border border-slate-200 dark:border-[#24344F] hover:border-emerald-600 text-[#101A2C] dark:text-slate-100 text-[11px] font-bold disabled:opacity-50 cursor-pointer transition-colors"
        >
          {busy === 'fact' ? <Loader2 className="w-3 h-3 animate-spin" /> : <ShieldCheck className="w-3 h-3 text-emerald-600" />}
          Fact-Check
        </button>

        <button
          type="button"
          onClick={onCleanNoise}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-[#0B1220] border border-slate-200 dark:border-[#24344F] hover:border-[#101A2C] text-slate-600 dark:text-slate-300 text-[11px] font-bold cursor-pointer transition-colors ml-auto"
          title="Strip 'Read more At:', duplicate spaces & stray newlines"
        >
          Clean Paste
        </button>
      </div>

      {factReport && (
        <div className="rounded-2xl border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50/70 dark:bg-emerald-950/30 p-4 space-y-2.5 text-xs">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-extrabold text-emerald-900 dark:text-emerald-200">
              {factReport.manualReviewRequired ? (
                <AlertTriangle className="w-4 h-4 text-amber-600" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              )}
              <span>
                AI Fact-Check Score: {factReport.confidenceScore ?? 0}/100
              </span>
            </div>
            <button
              type="button"
              onClick={() => setFactReport(null)}
              aria-label="Close fact check"
              className="text-slate-500 hover:text-[#D71920] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          {factReport.factCheckNotes && (
            <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
              {factReport.factCheckNotes}
            </p>
          )}
          {Array.isArray(factReport.flaggedMisinformation) && factReport.flaggedMisinformation.length > 0 && (
            <ul className="list-disc pl-5 space-y-0.5 text-amber-800 dark:text-amber-300 font-semibold">
              {factReport.flaggedMisinformation.map((flag, i) => (
                <li key={i}>{flag}</li>
              ))}
            </ul>
          )}
          <p className="text-[10.5px] text-slate-500 dark:text-slate-400">
            नोट: यह AI सहायता है — प्रकाशित करने से पहले प्राथमिक स्रोत से मानवीय सत्यापन ज़रूरी है।
          </p>
        </div>
      )}
    </div>
  );
}
