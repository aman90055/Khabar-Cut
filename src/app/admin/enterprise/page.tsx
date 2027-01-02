import * as React from 'react';
import Link from 'next/link';
import {
  Building2,
  Database,
  ShieldCheck,
  Users,
  FileText,
  Activity,
  Settings,
  CheckCircle2,
  AlertCircle,
  MapPin,
  Mail,
  Image as ImageIcon,
  Zap,
} from 'lucide-react';
import { requireSuperAdmin } from '@/middleware/rbac';
import { createAdminClient } from '@/lib/supabase/admin';
import { getConfiguredEmailProvider } from '@/lib/email/resend';
import { AdminPageHeader, AdminKpiGrid } from '@/components/admin/ui';

export const dynamic = 'force-dynamic';

export default async function EnterprisePortal() {
  await requireSuperAdmin();
  const supabase = createAdminClient();

  const [
    articlesRes,
    categoriesRes,
    statesRes,
    districtsRes,
    usersRes,
    mediaRes,
    subscribersRes,
    auditLogsRes,
    breakingRes,
  ] = await Promise.all([
    supabase.from('articles').select('id', { count: 'exact', head: true }).is('deleted_at', null),
    supabase.from('categories').select('id', { count: 'exact', head: true }).is('deleted_at', null),
    supabase.from('states').select('id', { count: 'exact', head: true }),
    supabase.from('districts').select('id', { count: 'exact', head: true }),
    supabase.from('users').select('id', { count: 'exact', head: true }).is('deleted_at', null),
    supabase.from('media').select('id', { count: 'exact', head: true }).is('deleted_at', null),
    supabase.from('subscribers').select('id', { count: 'exact', head: true }).is('deleted_at', null),
    supabase.from('audit_logs').select('id', { count: 'exact', head: true }),
    supabase.from('breaking_news').select('id', { count: 'exact', head: true }).eq('is_active', true),
  ]);

  const emailProvider = getConfiguredEmailProvider();
  const integrations = [
    { label: 'Supabase Database', active: Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY) },
    { label: 'Gemini AI API', active: Boolean(process.env.GEMINI_API_KEY?.trim()) },
    { label: 'Email Delivery', active: emailProvider !== 'none', detail: emailProvider !== 'none' ? emailProvider.toUpperCase() : 'Not configured' },
    { label: 'Web Push (VAPID)', active: Boolean(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY) },
    { label: 'Google AdSense', active: true, detail: 'ca-pub-4830449684268109' },
    {
      label: 'Adsterra Network',
      active:
        process.env.NEXT_PUBLIC_ENABLE_ADSTERRA === 'true' &&
        process.env.NEXT_PUBLIC_DISABLE_ADSTERRA !== 'true',
    },
  ];

  return (
    <div className="space-y-6 pb-10">
      <AdminPageHeader
        kicker="System Operations & Governance"
        title="Enterprise System Overview"
        description="असली Supabase रिकॉर्ड गणना और सर्वर इंटीग्रेशन स्थिति। कोई भी simulated EKS node या fake backup लॉग नहीं दिखाया जाता।"
        badge="Live DB"
        actions={
          <Link
            href="/api/health"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl bg-white hover:border-[#D71920] hover:text-[#D71920] border border-slate-200 text-[#171A21] shadow-sm text-xs font-bold px-3.5 py-2.5"
          >
            <Activity className="w-3.5 h-3.5 text-[#D71920]" /> /api/health
          </Link>
        }
      />

      <AdminKpiGrid
        items={[
          { label: 'Active Articles', value: articlesRes.count ?? 0, tone: 'navy', icon: FileText, href: '/admin/articles' },
          { label: 'Team & Users', value: usersRes.count ?? 0, tone: 'emerald', icon: Users, href: '/admin/users' },
          { label: 'Media Assets', value: mediaRes.count ?? 0, tone: 'gold', icon: ImageIcon, href: '/admin/media' },
          { label: 'Subscribers', value: subscribersRes.count ?? 0, tone: 'red', icon: Mail, href: '/admin/newsletters' },
        ]}
      />

      <AdminKpiGrid
        items={[
          { label: 'Categories', value: categoriesRes.count ?? 0, tone: 'navy', icon: Building2, href: '/admin/categories' },
          { label: 'States / UTs', value: statesRes.count ?? 0, tone: 'gold', icon: MapPin, href: '/admin/states' },
          { label: 'Districts', value: districtsRes.count ?? 0, tone: 'slate', icon: Database, href: '/admin/districts' },
          { label: 'Audit Logs', value: auditLogsRes.count ?? 0, tone: 'emerald', icon: ShieldCheck, href: '/admin/audit-logs' },
        ]}
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Integration Status */}
        <section className="rounded-2xl border border-slate-200/80 dark:border-[#1F2D45] bg-white dark:bg-[#0D1526] p-5 shadow-xs space-y-4">
          <h2 className="text-xs font-black uppercase tracking-wider text-[#101A2C] dark:text-white flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#C8A45D]" /> Runtime Integrations Status
          </h2>
          <ul className="divide-y divide-slate-100 dark:divide-[#1F2D45]">
            {integrations.map((item) => (
              <li key={item.label} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                <div>
                  <p className="font-bold text-[#101A2C] dark:text-white">{item.label}</p>
                  {item.detail && <p className="text-[10.5px] text-slate-400">{item.detail}</p>}
                </div>
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase ${
                    item.active
                      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                      : 'bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300'
                  }`}
                >
                  {item.active ? <CheckCircle2 className="w-3 h-3" /> : <AlertCircle className="w-3 h-3" />}
                  {item.active ? 'Connected' : 'Pending'}
                </span>
              </li>
            ))}
          </ul>
        </section>

        {/* Governance Shortcuts */}
        <section className="rounded-2xl border border-slate-200/80 dark:border-[#1F2D45] bg-white dark:bg-[#0D1526] p-5 shadow-xs space-y-4">
          <h2 className="text-xs font-black uppercase tracking-wider text-[#101A2C] dark:text-white flex items-center gap-2">
            <Settings className="w-4 h-4 text-[#D71920]" /> SuperAdmin Governance Controls
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {[
              { href: '/admin/users', title: 'Team & RBAC', desc: 'Members, roles & Press IDs', icon: Users },
              { href: '/admin/audit-logs', title: 'Audit Logs', desc: `${auditLogsRes.count ?? 0} tracked actions`, icon: ShieldCheck },
              { href: '/admin/settings', title: 'System Settings', desc: 'Brand, ads & SEO config', icon: Settings },
              { href: '/admin/breaking-news', title: 'Live Tickers', desc: `${breakingRes.count ?? 0} active alerts`, icon: Zap },
            ].map((card) => {
              const Icon = card.icon;
              return (
                <Link
                  key={card.href}
                  href={card.href}
                  className="rounded-xl border border-slate-200 dark:border-[#24344F] bg-slate-50/70 dark:bg-[#0B1220] p-4 hover:border-[#C8A45D] transition-colors space-y-1.5"
                >
                  <Icon className="w-4 h-4 text-[#D71920]" />
                  <p className="text-xs font-extrabold text-[#101A2C] dark:text-white">{card.title}</p>
                  <p className="text-[11px] text-slate-500">{card.desc}</p>
                </Link>
              );
            })}
          </div>
          <p className="text-[11px] text-slate-400 leading-relaxed pt-2 border-t border-slate-100 dark:border-[#1F2D45]">
            नोट: डेटाबेस बैकअप Supabase Dashboard से सीधे लिया जाता है; इस पेज से कोई fake cloud backup नहीं चलाया जाता।
          </p>
        </section>
      </div>
    </div>
  );
}
