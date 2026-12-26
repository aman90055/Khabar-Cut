'use client';

import * as React from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  Mail,
  MapPin,
  Clock,
  Send,
  CheckCircle2,
  Newspaper,
  AlertTriangle,
  FileText,
  Megaphone,
  MessageSquare,
} from 'lucide-react';
import { toast } from 'sonner';
import { siteConfig } from '@/config/site';

type InquiryType = 'tip' | 'correction' | 'press' | 'ad' | 'general';

const INQUIRY_TYPES: Array<{
  key: InquiryType;
  label: string;
  tag: string;
  placeholder: string;
  icon: typeof Newspaper;
}> = [
  {
    key: 'tip',
    label: 'समाचार भेजें (News Tip)',
    tag: 'NEWS TIP',
    placeholder: 'स्थान, घटना का समय, मुख्य तथ्य और स्रोत साझा करें...',
    icon: Newspaper,
  },
  {
    key: 'correction',
    label: 'संशोधन अनुरोध',
    tag: 'CORRECTION',
    placeholder: 'खबर का URL/शीर्षक और सुधार हेतु प्रमाणित विवरण लिखें...',
    icon: AlertTriangle,
  },
  {
    key: 'press',
    label: 'प्रेस विज्ञप्ति',
    tag: 'PRESS RELEASE',
    placeholder: 'संस्था का नाम, आधिकारिक प्रेस विज्ञप्ति और संपर्क विवरण...',
    icon: FileText,
  },
  {
    key: 'ad',
    label: 'विज्ञापन पूछताछ',
    tag: 'ADVERTISING',
    placeholder: 'ब्रांड का नाम, विज्ञापन प्रकार (बैनर / स्पॉन्सर्ड) और अवधि...',
    icon: Megaphone,
  },
  {
    key: 'general',
    label: 'सामान्य संपर्क',
    tag: 'GENERAL',
    placeholder: 'अपना संदेश विस्तार से लिखें...',
    icon: MessageSquare,
  },
];

function resolveInitialType(raw: string | null): InquiryType {
  if (raw === 'tip' || raw === 'correction' || raw === 'press' || raw === 'ad' || raw === 'general') {
    return raw;
  }
  return 'general';
}

export function ContactClient() {
  const searchParams = useSearchParams();
  const [inquiryType, setInquiryType] = React.useState<InquiryType>(() =>
    resolveInitialType(searchParams.get('type'))
  );
  const [name, setName] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [subject, setSubject] = React.useState('');
  const [message, setMessage] = React.useState('');
  const [submitted, setSubmitted] = React.useState(false);
  const [loading, setLoading] = React.useState(false);

  const selectedMeta = INQUIRY_TYPES.find((t) => t.key === inquiryType) || INQUIRY_TYPES[4];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || message.trim().length < 5) {
      toast.error('कृपया नाम, सही ईमेल और कम से कम 5 अक्षरों का संदेश दर्ज करें');
      return;
    }

    setLoading(true);
    try {
      const composedSubject = `[${selectedMeta.tag}] ${subject.trim() || selectedMeta.label}`;
      const res = await fetch('/api/public/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          subject: composedSubject,
          message: message.trim(),
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error || 'Failed to submit message');
      }

      setSubmitted(true);
      setName('');
      setEmail('');
      setSubject('');
      setMessage('');
      toast.success('आपका संदेश खबर कट न्यूज़रूम को सफलतापूर्वक मिल गया है!');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'संदेश भेजने में विफलता। कृपया पुनः प्रयास करें।');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1280px] px-4 sm:px-6 xl:px-10 py-10 space-y-10">
      <header className="text-center space-y-3 max-w-2xl mx-auto">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white text-[#DEC285] font-extrabold text-[10px] uppercase tracking-[0.14em] px-3.5 py-1">
          Contact Newsroom
        </span>
        <h1 className="text-3xl sm:text-4xl font-black text-[#101A2C] dark:text-white tracking-tight">
          Khabar Cut संपादकीय व सहायता डेस्क से जुड़ें
        </h1>
        <p className="text-sm text-[#555E6C] dark:text-slate-400">
          स्थानीय समाचार टिप, तथ्य संशोधन, प्रेस विज्ञप्ति, विज्ञापन या किसी भी सुझाव के लिए नीचे विषय चुनकर सीधे न्यूज़रूम को लिखें।
        </p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Verified Contact Info */}
        <div className="lg:col-span-5 space-y-5">
          <div className="bg-white dark:bg-[#101A2C] border border-[#E2E6ED] dark:border-[#1F2D45] rounded-2xl p-6 shadow-xs space-y-5">
            <h2 className="text-base font-extrabold text-[#101A2C] dark:text-white border-l-4 border-[#D71920] pl-3">
              न्यूज़रूम व पब्लिकेशन कार्यालय
            </h2>

            <div className="space-y-4 text-sm text-[#555E6C] dark:text-slate-300">
              <div className="flex items-start gap-3">
                <MapPin className="w-5 h-5 text-[#D71920] shrink-0 mt-0.5" />
                <div>
                  <strong className="block text-[#101A2C] dark:text-white text-xs uppercase tracking-wider mb-0.5">
                    प्रधान कार्यालय
                  </strong>
                  <span>{siteConfig.publisherAddress}</span>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Mail className="w-5 h-5 text-[#C8A45D] shrink-0 mt-0.5" />
                <div>
                  <strong className="block text-[#101A2C] dark:text-white text-xs uppercase tracking-wider mb-0.5">
                    आधिकारिक ईमेल
                  </strong>
                  <a
                    href={`mailto:${siteConfig.publisherEmail}`}
                    className="text-[#D71920] font-bold hover:underline break-all"
                  >
                    {siteConfig.publisherEmail}
                  </a>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Clock className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <strong className="block text-[#101A2C] dark:text-white text-xs uppercase tracking-wider mb-0.5">
                    संपादकीय समय
                  </strong>
                  <span>24×7 डिजिटल न्यूज़रूम डेस्क</span>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white text-[#171A21] rounded-2xl p-6 space-y-3 border border-slate-200 border-l-4 border-l-[#D71920] shadow-sm">
            <h3 className="text-sm font-extrabold text-[#D71920]">
              तथ्य संशोधन व शिकायत निवारण
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              किसी भी प्रकाशित रिपोर्ट के संबंध में औपचारिक संशोधन या शिकायत दर्ज करने से पहले आप हमारी नीतियां पढ़ सकते हैं।
            </p>
            <div className="flex flex-wrap gap-3 pt-1 text-xs font-bold">
              <Link href="/correction-policy" className="text-[#D71920] hover:text-[#AE1218] hover:underline">
                संशोधन नीति →
              </Link>
              <Link href="/grievance" className="text-[#171A21] hover:text-[#D71920] hover:underline">
                शिकायत निवारण →
              </Link>
            </div>
          </div>
        </div>

        {/* Structured Inquiry Form */}
        <div className="lg:col-span-7 bg-white dark:bg-[#101A2C] border border-[#E2E6ED] dark:border-[#1F2D45] rounded-3xl p-6 sm:p-8 shadow-xs space-y-6">
          <h2 className="text-xl font-black text-[#101A2C] dark:text-white">
            संदेश भेजें (Direct to CRM & Newsroom)
          </h2>

          {submitted ? (
            <div className="bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 rounded-2xl p-7 text-center space-y-3">
              <CheckCircle2 className="w-11 h-11 text-emerald-600 mx-auto" />
              <h3 className="text-base font-extrabold text-emerald-900 dark:text-emerald-100">
                आपका संदेश सफलतापूर्वक प्राप्त हुआ!
              </h3>
              <p className="text-xs text-emerald-800 dark:text-emerald-300 max-w-md mx-auto leading-relaxed">
                यह सीधे हमारे संपादकीय CRM और <strong>{siteConfig.publisherEmail}</strong> डेस्क को भेजा गया है। हमारी टीम जल्द ही आपसे संपर्क करेगी।
              </p>
              <button
                type="button"
                onClick={() => setSubmitted(false)}
                className="mt-2 px-4 py-2 rounded-xl bg-[#D71920] text-white text-xs font-bold hover:bg-[#D71920] cursor-pointer transition-colors"
              >
                एक और संदेश भेजें
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              {/* Inquiry Type Selector */}
              <div className="space-y-2">
                <span className="block text-[11px] font-black uppercase tracking-wider text-[#727B89]">
                  संदेश का प्रकार चुनें
                </span>
                <div className="flex flex-wrap gap-2">
                  {INQUIRY_TYPES.map((t) => {
                    const Icon = t.icon;
                    const active = inquiryType === t.key;
                    return (
                      <button
                        key={t.key}
                        type="button"
                        onClick={() => setInquiryType(t.key)}
                        className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#D71920] text-white border-[#D71920]'
                            : 'bg-[#F7F8FA] dark:bg-[#0B1220] border-[#E2E6ED] dark:border-[#1F2D45] text-[#101A2C] dark:text-slate-300 hover:border-[#D71920]'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        {t.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-[#101A2C] dark:text-slate-200 mb-1.5">
                    आपका नाम *
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="अपना पूरा नाम लिखें"
                    className="w-full rounded-xl border border-[#E2E6ED] dark:border-[#1F2D45] bg-[#F7F8FA] dark:bg-[#0B1220] px-4 py-2.5 text-sm text-[#101A2C] dark:text-white focus:outline-none focus:border-[#D71920]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#101A2C] dark:text-slate-200 mb-1.5">
                    ईमेल पता *
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="w-full rounded-xl border border-[#E2E6ED] dark:border-[#1F2D45] bg-[#F7F8FA] dark:bg-[#0B1220] px-4 py-2.5 text-sm text-[#101A2C] dark:text-white focus:outline-none focus:border-[#D71920]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#101A2C] dark:text-slate-200 mb-1.5">
                  विषय (Subject)
                </label>
                <input
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder={selectedMeta.label}
                  className="w-full rounded-xl border border-[#E2E6ED] dark:border-[#1F2D45] bg-[#F7F8FA] dark:bg-[#0B1220] px-4 py-2.5 text-sm text-[#101A2C] dark:text-white focus:outline-none focus:border-[#D71920]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#101A2C] dark:text-slate-200 mb-1.5">
                  विवरण (Message) *
                </label>
                <textarea
                  rows={5}
                  required
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder={selectedMeta.placeholder}
                  className="w-full rounded-xl border border-[#E2E6ED] dark:border-[#1F2D45] bg-[#F7F8FA] dark:bg-[#0B1220] px-4 py-2.5 text-sm text-[#101A2C] dark:text-white focus:outline-none focus:border-[#D71920]"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="bg-[#D71920] text-white px-8 py-3 rounded-xl font-extrabold text-sm hover:bg-[#AE1218] transition-colors inline-flex items-center gap-2 disabled:opacity-55 cursor-pointer"
              >
                <Send className="w-4 h-4" />
                {loading ? 'भेजा जा रहा है...' : 'संदेश भेजें'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
