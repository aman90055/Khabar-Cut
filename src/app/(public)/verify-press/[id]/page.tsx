import type { Metadata } from 'next';
import Link from 'next/link';
import {
  BadgeCheck,
  Calendar,
  ChevronLeft,
  ShieldAlert,
  ShieldCheck,
  ShieldX,
  Building2,
  CreditCard,
  Globe,
} from 'lucide-react';
import { createAdminClient } from '@/lib/supabase/admin';
import { siteConfig } from '@/config/site';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'प्रेस आईडी सत्यापन (Press ID Verification)',
  description: 'Khabar Cut News आधिकारिक प्रेस पहचान पत्र ऑनलाइन सत्यापन।',
  robots: { index: false, follow: false },
};

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function formatIstFullDate(dateStr?: string | null): string {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(d);
}

function computeValidUpto(issueDateStr?: string | null): string {
  if (!issueDateStr) return '—';
  const d = new Date(issueDateStr);
  if (Number.isNaN(d.getTime())) return '—';
  const exp = new Date(d);
  exp.setFullYear(exp.getFullYear() + 1);
  return formatIstFullDate(exp.toISOString());
}

export default async function VerifyPressCardPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const normalizedId = id.trim();

  let record: {
    id: string;
    full_name: string;
    avatar_url: string | null;
    is_active: boolean;
    is_verified: boolean;
    deleted_at: string | null;
    created_at: string;
    role: { name: string; slug: string; level: number } | null;
    pressCard: {
      designation?: string;
      bureau?: string;
      coverageArea?: string;
      validUpto?: string;
    };
  } | null = null;

  if (UUID_REGEX.test(normalizedId)) {
    const supabase = createAdminClient();
    const [{ data }, { data: authorRow }] = await Promise.all([
      supabase
        .from('users')
        .select(
          'id, full_name, avatar_url, is_active, is_verified, deleted_at, created_at, role:role_id(name, slug, level)'
        )
        .eq('id', normalizedId)
        .maybeSingle(),
      supabase
        .from('authors')
        .select('social_links')
        .eq('user_id', normalizedId)
        .is('deleted_at', null)
        .maybeSingle(),
    ]);

    if (data) {
      const roleRel = Array.isArray(data.role) ? data.role[0] : data.role;
      const role = roleRel as { name: string; slug: string; level: number } | null;
      if (role && role.level <= 49) {
        const rawSocial =
          authorRow?.social_links && typeof authorRow.social_links === 'object'
            ? (authorRow.social_links as Record<string, unknown>)
            : null;
        const rawPc =
          rawSocial?.pressCard && typeof rawSocial.pressCard === 'object'
            ? (rawSocial.pressCard as Record<string, unknown>)
            : null;
        record = {
          id: data.id,
          full_name: data.full_name,
          avatar_url: data.avatar_url || null,
          is_active: Boolean(data.is_active),
          is_verified: Boolean(data.is_verified),
          deleted_at: data.deleted_at || null,
          created_at: data.created_at,
          role,
          pressCard: {
            designation: typeof rawPc?.designation === 'string' ? rawPc.designation : undefined,
            bureau: typeof rawPc?.bureau === 'string' ? rawPc.bureau : undefined,
            coverageArea: typeof rawPc?.coverageArea === 'string' ? rawPc.coverageArea : undefined,
            validUpto: typeof rawPc?.validUpto === 'string' ? rawPc.validUpto : undefined,
          },
        };
      }
    }
  }

  const isRevoked = Boolean(record?.deleted_at);
  const isSuspended = Boolean(record && !record.deleted_at && !record.is_active);
  const isValidActive = Boolean(record && !record.deleted_at && record.is_active);
  const pressId = record ? `KC-PRESS-${record.id.slice(0, 6).toUpperCase()}` : null;
  const checkedAt = formatIstFullDate(new Date().toISOString());

  return (
    <main className="min-h-[80vh] bg-[#F7F8FA] dark:bg-[#0B1220] py-10 px-4">
      <div className="mx-auto max-w-xl">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#727B89] hover:text-[#D71920] mb-6"
        >
          <ChevronLeft className="w-4 h-4" />
          होम पेज पर लौटें
        </Link>

        <div className="bg-white dark:bg-[#101A2C] border border-[#E2E6ED] dark:border-[#1F2D45] rounded-2xl shadow-lg overflow-hidden">
          {/* Top Brand Header */}
          <div className="bg-[#D71920] text-white px-6 py-5 border-b-4 border-[#D71920] flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/logo.png"
                alt="Khabar Cut"
                className="w-11 h-11 rounded-full bg-white object-contain p-0.5 border border-[#C8A45D]"
              />
              <div>
                <p className="text-base font-black tracking-tight leading-none">
                  KHABAR <span className="text-[#D71920]">CUT</span>
                </p>
                <p className="text-[10px] tracking-[0.22em] text-[#C8A45D] font-bold mt-1">
                  FAST • FACTUAL • FEARLESS
                </p>
              </div>
            </div>
            <span className="text-[10px] font-bold uppercase tracking-widest px-2.5 py-1 rounded bg-white/10 border border-white/20 text-white/90">
              ID Verify Desk
            </span>
          </div>

          <div className="p-6 sm:p-8">
            {!record ? (
              <div className="text-center py-8 space-y-3">
                <div className="w-16 h-16 rounded-2xl bg-red-50 dark:bg-red-950/40 text-[#D71920] flex items-center justify-center mx-auto border border-red-200 dark:border-red-900/60">
                  <ShieldX className="w-8 h-8" />
                </div>
                <h1 className="text-xl font-extrabold text-[#101A2C] dark:text-white">
                  प्रेस आईडी सत्यापित नहीं हुई
                </h1>
                <p className="text-sm text-[#727B89] dark:text-slate-400 max-w-sm mx-auto leading-relaxed">
                  यह पहचान संख्या हमारे सक्रिय प्रेस डेटाबेस में नहीं मिली। यदि किसी व्यक्ति ने यह कार्ड
                  दिखाया है, तो कृपया न्यूज़रूम से संपर्क कर पुष्टि करें।
                </p>
                <p className="text-xs font-mono text-[#727B89] pt-2">
                  Query: {normalizedId.slice(0, 40)}
                </p>
                <Link
                  href="/contact"
                  className="inline-flex items-center gap-2 mt-4 px-5 py-2.5 rounded-lg bg-[#D71920] text-white text-xs font-bold hover:bg-[#D71920] transition-colors"
                >
                  न्यूज़रूम से संपर्क करें
                </Link>
              </div>
            ) : (
              <div className="space-y-6">
                {/* Status Banner */}
                <div
                  className={`flex items-center gap-3 rounded-xl px-4 py-3 border ${
                    isValidActive
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800/60 text-emerald-800 dark:text-emerald-300'
                      : 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-800/60 text-red-800 dark:text-red-300'
                  }`}
                >
                  {isValidActive ? (
                    <ShieldCheck className="w-6 h-6 shrink-0" />
                  ) : (
                    <ShieldAlert className="w-6 h-6 shrink-0" />
                  )}
                  <div>
                    <p className="text-xs font-black uppercase tracking-wider">
                      {isValidActive
                        ? 'सत्यापित व सक्रिय प्रेस प्रतिनिधि (VERIFIED ACTIVE)'
                        : isRevoked
                          ? 'कार्ड निरस्त किया गया (REVOKED)'
                          : isSuspended
                            ? 'कार्ड अस्थायी रूप से निलंबित (SUSPENDED)'
                            : 'असत्यापित'}
                    </p>
                    <p className="text-[11px] opacity-85">
                      Online Verification Checked: {checkedAt} IST
                    </p>
                  </div>
                </div>

                {/* Holder Profile */}
                <div className="flex flex-col sm:flex-row items-center gap-5 bg-[#F7F8FA] dark:bg-[#0D1526] border border-[#E2E6ED] dark:border-[#1F2D45] rounded-2xl p-5">
                  <div className="relative shrink-0">
                    <div className="w-24 h-28 rounded-xl overflow-hidden border-2 border-[#C8A45D] bg-[#D71920] shadow-md">
                      {record.avatar_url ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={record.avatar_url}
                          alt={record.full_name}
                          className="w-full h-full object-cover object-top"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-3xl font-black text-white">
                          {record.full_name.charAt(0).toUpperCase()}
                        </div>
                      )}
                    </div>
                    {isValidActive && (
                      <div className="absolute -bottom-2 -right-2 w-7 h-7 rounded-full bg-emerald-600 text-white border-2 border-white dark:border-[#101A2C] flex items-center justify-center shadow">
                        <BadgeCheck className="w-4 h-4" />
                      </div>
                    )}
                  </div>

                  <div className="text-center sm:text-left space-y-1">
                    <h1 className="text-xl font-extrabold text-[#101A2C] dark:text-white">
                      {record.full_name}
                    </h1>
                    <p className="text-xs font-extrabold uppercase tracking-wider text-[#D71920]">
                      {record.pressCard.designation || record.role?.name || 'Press Representative'}
                    </p>
                    <p className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold px-2.5 py-1 rounded bg-[#D71920] text-[#DEC285] mt-1">
                      <CreditCard className="w-3.5 h-3.5" />
                      {pressId}
                    </p>
                  </div>
                </div>

                {/* Metadata Grid */}
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="rounded-xl border border-[#E2E6ED] dark:border-[#1F2D45] p-3">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#727B89] flex items-center gap-1">
                      <Calendar className="w-3 h-3" /> Issue Date
                    </span>
                    <p className="font-bold text-[#101A2C] dark:text-white mt-1">
                      {formatIstFullDate(record.created_at)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#E2E6ED] dark:border-[#1F2D45] p-3">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#727B89] flex items-center gap-1">
                      <Calendar className="w-3 h-3" /> Valid Upto
                    </span>
                    <p className="font-bold text-[#101A2C] dark:text-white mt-1">
                      {record.pressCard.validUpto || computeValidUpto(record.created_at)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#E2E6ED] dark:border-[#1F2D45] p-3">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#727B89] flex items-center gap-1">
                      <Building2 className="w-3 h-3" /> Issuing Desk
                    </span>
                    <p className="font-bold text-[#101A2C] dark:text-white mt-1">
                      {record.pressCard.bureau || 'Khabar Cut Headquarters'}
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#E2E6ED] dark:border-[#1F2D45] p-3">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#727B89] flex items-center gap-1">
                      <Globe className="w-3 h-3" /> Official Portal
                    </span>
                    <p className="font-bold text-[#D71920] mt-1">{siteConfig.url.replace(/^https?:\/\//, '')}</p>
                  </div>
                  {record.pressCard.coverageArea && (
                    <div className="col-span-2 rounded-xl border border-[#E2E6ED] dark:border-[#1F2D45] p-3">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#727B89]">
                        Coverage Area / Jurisdiction
                      </span>
                      <p className="font-bold text-[#101A2C] dark:text-white mt-1">
                        {record.pressCard.coverageArea}
                      </p>
                    </div>
                  )}
                </div>

                {/* Signatory Footer */}
                <div className="pt-4 border-t border-[#E2E6ED] dark:border-[#1F2D45] flex flex-wrap items-end justify-between gap-4">
                  <div className="text-[11px] text-[#727B89] max-w-[260px] leading-relaxed">
                    नोट: गोपनीयता सुरक्षा के कारण व्यक्तिगत फोन व ईमेल सार्वजनिक सत्यापन पृष्ठ पर प्रदर्शित
                    नहीं किए जाते।
                  </div>
                  <div className="text-right">
                    <p className="font-serif italic font-bold text-base text-[#101A2C] dark:text-[#DEC285] leading-none">
                      Aman Vishwakarma
                    </p>
                    <div className="h-[1.5px] bg-[#D71920] w-full my-1" />
                    <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#101A2C] dark:text-white">
                      Founder • Authorized Signatory
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
