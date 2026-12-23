'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  Sparkles,
  Brain,
  Cpu,
  ShieldAlert,
  LineChart,
  History,
  Settings2,
  Save,
  Loader2,
  ArrowRight,
  Zap,
  CheckCircle2,
} from 'lucide-react';
import { toast } from 'sonner';
import { AdminPageHeader, AdminKpiGrid } from '@/components/admin/ui';

interface AiDashboardData {
  creditsUsed?: number;
  creditsLimit?: number;
  provider?: string;
  prompts?: {
    writer?: string;
    seo?: string;
    translator?: string;
  };
}

const SUITE_TOOLS = [
  {
    name: 'AI Article Writer',
    href: '/admin/ai/writer',
    desc: 'हेडलाइन और विषय से हिंदी/अंग्रेज़ी न्यूज़ रिपोर्ट ड्राफ्ट बनाएं।',
    icon: Brain,
    tag: 'Editorial',
  },
  {
    name: 'AI Fact-Checker',
    href: '/admin/ai/fact-check',
    desc: 'प्रकाशन से पहले दावों, भाषा और संभावित भ्रामक बिंदुओं की समीक्षा।',
    icon: ShieldAlert,
    tag: 'Verification',
  },
  {
    name: 'AI SEO Studio',
    href: '/admin/ai/seo',
    desc: 'मेटा टाइटल, विवरण, फोकस कीवर्ड और टैग सुझाव तैयार करें।',
    icon: LineChart,
    tag: 'Discovery',
  },
  {
    name: 'AI Translator',
    href: '/admin/ai/translator',
    desc: 'हिंदी ↔ अंग्रेज़ी व अन्य भाषाओं में त्वरित अनुवाद।',
    icon: Settings2,
    tag: 'Localization',
  },
  {
    name: 'TV Scripts & Socials',
    href: '/admin/ai/scripts',
    desc: 'वीडियो बुलेटिन स्क्रिप्ट, WhatsApp व X थ्रेड तैयार करें।',
    icon: History,
    tag: 'Broadcast',
  },
  {
    name: 'Virtual Teleprompter',
    href: '/admin/ai/anchor',
    desc: 'एंकर रीडिंग मोड, स्पीड कंट्रोल और लाइव स्क्रिप्ट प्लेबैक।',
    icon: Cpu,
    tag: 'Studio',
  },
  {
    name: 'Pipeline Automator',
    href: '/admin/ai/workflow',
    desc: 'ड्राफ्ट से लेकर समीक्षा और प्रकाशन तक के वर्कफ़्लो टेम्पलेट्स।',
    icon: Sparkles,
    tag: 'Workflow',
  },
];

export default function AIDashboardPage() {
  const [data, setData] = React.useState<AiDashboardData | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [prompts, setPrompts] = React.useState({
    writer: '',
    seo: '',
    translator: '',
  });
  const [isSavingPrompts, setIsSavingPrompts] = React.useState(false);

  React.useEffect(() => {
    let cancelled = false;
    fetch('/api/admin/ai/dashboard', { cache: 'no-store' })
      .then(async (res) => {
        if (!res.ok) return null;
        return (await res.json()) as AiDashboardData;
      })
      .then((json) => {
        if (cancelled || !json) return;
        setData(json);
        if (json.prompts) {
          setPrompts({
            writer: json.prompts.writer || '',
            seo: json.prompts.seo || '',
            translator: json.prompts.translator || '',
          });
        }
      })
      .catch(() => {
        if (!cancelled) toast.error('AI dashboard डेटा लोड नहीं हो सका');
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const savePrompts = async () => {
    setIsSavingPrompts(true);
    try {
      const res = await fetch('/api/admin/ai/dashboard', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompts }),
      });
      if (!res.ok) throw new Error('Failed to save');
      toast.success('System prompt templates सफलतापूर्वक सेव हो गए!');
    } catch {
      toast.error('Prompts सेव करने में समस्या आई');
    } finally {
      setIsSavingPrompts(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[45vh] gap-2 text-slate-400">
        <Loader2 className="h-6 w-6 animate-spin text-[#D71920]" />
        <span className="text-xs font-semibold">AI Newsroom लोड हो रहा है…</span>
      </div>
    );
  }

  const creditsUsed = Number(data?.creditsUsed ?? 0);
  const creditsLimit = Number(data?.creditsLimit ?? 0);
  const creditsPercent = creditsLimit > 0 ? Math.min(100, (creditsUsed / creditsLimit) * 100) : 0;

  return (
    <div className="space-y-6 pb-10">
      <AdminPageHeader
        kicker="AI Editorial Suite"
        title="AI Newsroom Control Center"
        description="लेखन, फैक्ट-चेक, SEO, अनुवाद, टीवी स्क्रिप्ट और टेलीप्रॉम्प्टर के लिए एकीकृत AI टूल्स और सिस्टम प्रॉम्प्ट्स।"
        badge="7 Tools"
        actions={
          <Link
            href="/admin/articles/new"
            className="inline-flex items-center gap-2 rounded-xl bg-[#D71920] hover:bg-[#AE1218] text-white text-xs font-extrabold px-4 py-2.5 shadow-md transition-colors"
          >
            <Zap className="w-4 h-4" /> New AI-Assisted Article
          </Link>
        }
      />

      <AdminKpiGrid
        columns={3}
        items={[
          {
            label: 'AI Modules',
            value: SUITE_TOOLS.length,
            tone: 'navy',
            icon: Sparkles,
            hint: 'Active studio tools',
          },
          {
            label: 'Primary Engine',
            value: data?.provider || 'Gemini API',
            tone: 'emerald',
            icon: CheckCircle2,
            hint: 'Configured server-side',
          },
          {
            label: 'Tracked Quota',
            value: creditsLimit > 0 ? `${creditsUsed}/${creditsLimit}` : '—',
            tone: 'gold',
            icon: Cpu,
            hint: creditsLimit > 0 ? `${creditsPercent.toFixed(0)}% used` : 'Managed via Google AI Studio',
          },
        ]}
      />

      {/* Quick Launch Suite */}
      <section className="space-y-3">
        <h2 className="text-[11px] font-black uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">
          Launch AI Assistant Suite
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {SUITE_TOOLS.map((tool) => {
            const Icon = tool.icon;
            return (
              <Link
                key={tool.href}
                href={tool.href}
                className="group rounded-2xl border border-slate-200/80 dark:border-[#1F2D45] bg-white dark:bg-[#0D1526] p-5 shadow-xs hover:border-[#C8A45D] hover:shadow-md transition-all flex flex-col justify-between gap-4"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="w-9 h-9 rounded-xl bg-[#D71920]/10 text-[#D71920] dark:bg-[#D71920]/20 dark:text-rose-300 flex items-center justify-center">
                      <Icon className="w-4 h-4" />
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-white/10 text-[9.5px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-300">
                      {tool.tag}
                    </span>
                  </div>
                  <h3 className="text-sm font-extrabold text-[#101A2C] dark:text-white group-hover:text-[#D71920] transition-colors">
                    {tool.name}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    {tool.desc}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-extrabold text-[#101A2C] dark:text-[#DEC285] group-hover:text-[#D71920] transition-colors">
                  Open Tool <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      {/* System Prompt Engineering */}
      <section className="rounded-2xl border border-slate-200/80 dark:border-[#1F2D45] bg-white dark:bg-[#0D1526] p-5 sm:p-6 shadow-xs space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-[#1F2D45]">
          <div>
            <h2 className="text-sm font-black uppercase tracking-wider text-[#101A2C] dark:text-white">
              System Prompt Engineering
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              AI Writer, SEO और Translator द्वारा उपयोग किए जाने वाले संपादकीय निर्देश।
            </p>
          </div>
          <button
            type="button"
            onClick={() => void savePrompts()}
            disabled={isSavingPrompts}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#D71920] hover:bg-[#AE1218] text-white text-xs font-extrabold cursor-pointer disabled:opacity-60"
          >
            {isSavingPrompts ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            Save Prompts
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <label className="space-y-1.5">
            <span className="text-[10.5px] font-black uppercase tracking-wider text-slate-500">
              AI Writer Instructions
            </span>
            <textarea
              value={prompts.writer}
              onChange={(e) => setPrompts((p) => ({ ...p, writer: e.target.value }))}
              rows={5}
              placeholder="निष्पक्ष, तथ्य-आधारित हिंदी न्यूज़ रिपोर्ट लिखें…"
              className="w-full rounded-xl border border-slate-200 dark:border-[#24344F] bg-slate-50 dark:bg-[#0B1220] p-3 text-xs leading-relaxed text-[#101A2C] dark:text-white outline-none focus:border-[#D71920]"
            />
          </label>
          <label className="space-y-1.5">
            <span className="text-[10.5px] font-black uppercase tracking-wider text-slate-500">
              AI SEO Instructions
            </span>
            <textarea
              value={prompts.seo}
              onChange={(e) => setPrompts((p) => ({ ...p, seo: e.target.value }))}
              rows={5}
              placeholder="Google News व Discover के अनुकूल मेटा विवरण…"
              className="w-full rounded-xl border border-slate-200 dark:border-[#24344F] bg-slate-50 dark:bg-[#0B1220] p-3 text-xs leading-relaxed text-[#101A2C] dark:text-white outline-none focus:border-[#D71920]"
            />
          </label>
          <label className="space-y-1.5">
            <span className="text-[10.5px] font-black uppercase tracking-wider text-slate-500">
              AI Translator Context
            </span>
            <textarea
              value={prompts.translator}
              onChange={(e) => setPrompts((p) => ({ ...p, translator: e.target.value }))}
              rows={5}
              placeholder="प्राकृतिक पत्रकारिता शैली में अनुवाद करें…"
              className="w-full rounded-xl border border-slate-200 dark:border-[#24344F] bg-slate-50 dark:bg-[#0B1220] p-3 text-xs leading-relaxed text-[#101A2C] dark:text-white outline-none focus:border-[#D71920]"
            />
          </label>
        </div>
      </section>
    </div>
  );
}
