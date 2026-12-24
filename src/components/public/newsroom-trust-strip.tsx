import Link from 'next/link';
import { ShieldCheck, Scale, FileCheck2, MessageSquarePlus, ArrowUpRight } from 'lucide-react';

const STANDARDS = [
  {
    icon: ShieldCheck,
    title: 'संपादकीय स्वतंत्रता',
    desc: 'निष्पक्ष और तथ्य-आधारित पत्रकारिता मानक',
    href: '/editorial-policy',
  },
  {
    icon: FileCheck2,
    title: 'संशोधन व सुधार नीति',
    desc: 'त्रुटि सामने आने पर पारदर्शी अपडेट',
    href: '/correction-policy',
  },
  {
    icon: Scale,
    title: 'शिकायत निवारण डेस्क',
    desc: 'पाठक शिकायत व आधिकारिक प्रतिक्रिया तंत्र',
    href: '/grievance',
  },
  {
    icon: MessageSquarePlus,
    title: 'समाचार / सूचना भेजें',
    desc: 'अपने क्षेत्र की प्रमाणित खबर सीधे डेस्क तक पहुंचाएं',
    href: '/contact',
  },
];

export function NewsroomTrustStrip() {
  return (
    <section
      aria-label="Newsroom Editorial Standards"
      className="rounded-2xl bg-white text-[#171A21] border border-slate-200/90 border-t-2 border-t-[#D71920] shadow-sm p-5 sm:p-7 space-y-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-slate-200/80 pb-4">
        <div>
          <span className="block text-[10px] font-black uppercase tracking-[0.18em] text-[#D71920]">
            FAST • FACTUAL • FEARLESS
          </span>
          <h2 className="text-lg sm:text-xl font-extrabold tracking-tight mt-0.5 text-[#171A21]">
            खबर कट न्यूज़ रूम मानक एवं पारदर्शिता
          </h2>
        </div>
        <Link
          href="/about"
          prefetch={false}
          className="text-xs font-bold text-[#D71920] hover:underline inline-flex items-center gap-1 shrink-0 transition-colors"
        >
          हमारे नेतृत्व को जानें <ArrowUpRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {STANDARDS.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              prefetch={false}
              className="group rounded-xl bg-slate-50/70 hover:bg-white border border-slate-200/70 hover:border-[#D71920]/40 hover:shadow-sm p-4 transition-all space-y-2"
            >
              <Icon className="w-5 h-5 text-[#D71920]" />
              <div>
                <p className="text-sm font-bold text-[#171A21] group-hover:text-[#D71920] transition-colors">
                  {item.title}
                </p>
                <p className="text-[11.5px] text-slate-600 leading-relaxed mt-0.5">
                  {item.desc}
                </p>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
