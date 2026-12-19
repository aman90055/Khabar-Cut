'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import QRCode from 'qrcode';
import {
  X,
  Printer,
  ShieldCheck,
  Download,
  Copy,
  Check,
  ExternalLink,
  RotateCw,
  SlidersHorizontal,
  BadgeCheck,
  Sun,
  Moon,
  AlertTriangle,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  barcodeTotalUnits,
  buildBarcodeBars,
  printPressCardSheet,
  renderPressCardPng,
  type PressCardData,
  type PressCardTheme,
} from '@/lib/press-card/render';

interface PressIdCardProps {
  user: {
    id: string;
    full_name: string;
    email: string;
    phone?: string | null;
    avatar_url?: string | null;
    is_active?: boolean;
    is_verified?: boolean;
    deleted_at?: string | null;
    role?: { name: string; slug: string } | null;
    created_at?: string;
  };
  onClose: () => void;
}

type ViewMode = 'front' | 'back' | 'both';

function formatIstFullDate(dateStr?: string | null): string {
  const d = dateStr ? new Date(dateStr) : new Date();
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(d);
}

function defaultValidUpto(dateStr?: string | null): string {
  const d = dateStr ? new Date(dateStr) : new Date();
  if (Number.isNaN(d.getTime())) return '—';
  const exp = new Date(d);
  exp.setFullYear(exp.getFullYear() + 1);
  return formatIstFullDate(exp.toISOString());
}

function FounderSignatureSvg({ color, accent }: { color: string; accent: string }) {
  return (
    <div className="text-right select-none">
      <div className="relative inline-flex flex-col items-end">
        <span
          className="text-[15px] italic font-bold leading-none tracking-tight"
          style={{ color, fontFamily: 'Georgia, "Times New Roman", serif' }}
        >
          Aman Vishwakarma
        </span>
        <svg
          width="136"
          height="10"
          viewBox="0 0 136 10"
          fill="none"
          aria-hidden="true"
          className="mt-0.5"
        >
          <path
            d="M2 5.5C38 2 92 8 134 3.5"
            stroke={accent}
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </svg>
      </div>
      <p
        className="text-[7px] font-black uppercase tracking-[0.06em] mt-0.5 leading-tight"
        style={{ color }}
      >
        Founder • Authorized Signatory
      </p>
    </div>
  );
}

function RoundSealSvg({ color }: { color: string }) {
  return (
    <svg
      width="50"
      height="50"
      viewBox="0 0 60 60"
      aria-hidden="true"
      className="opacity-25 pointer-events-none"
    >
      <circle cx="30" cy="30" r="27" stroke={color} strokeWidth="2" fill="none" />
      <circle cx="30" cy="30" r="22" stroke={color} strokeWidth="1" fill="none" />
      <text
        x="30"
        y="24"
        textAnchor="middle"
        fontSize="6"
        fontWeight="800"
        fill={color}
        fontFamily="Arial, sans-serif"
      >
        KHABAR CUT
      </text>
      <text
        x="30"
        y="32"
        textAnchor="middle"
        fontSize="5"
        fontWeight="700"
        fill={color}
        fontFamily="Arial, sans-serif"
      >
        ★ VERIFIED ★
      </text>
      <text
        x="30"
        y="40"
        textAnchor="middle"
        fontSize="5.2"
        fontWeight="800"
        fill={color}
        fontFamily="Arial, sans-serif"
      >
        FOUNDER SEAL
      </text>
    </svg>
  );
}

function BarcodeStrip({ value, color }: { value: string; color: string }) {
  const bars = useMemo(() => buildBarcodeBars(value), [value]);
  const total = barcodeTotalUnits(bars);
  return (
    <svg
      viewBox={`0 0 ${total} 28`}
      preserveAspectRatio="none"
      className="w-full h-7"
      role="img"
      aria-label={`Barcode ${value}`}
    >
      {bars.map((b, idx) => (
        <rect key={idx} x={b.x} y={0} width={b.w} height={28} fill={color} />
      ))}
    </svg>
  );
}

export function PressIdCardModal({ user, onClose }: PressIdCardProps) {
  const [viewMode, setViewMode] = useState<ViewMode>('both');
  const [theme, setTheme] = useState<PressCardTheme>('classic');
  const [showEditor, setShowEditor] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const [exporting, setExporting] = useState<null | 'front' | 'back' | 'print'>(null);

  const [designation, setDesignation] = useState(user.role?.name || 'Press Correspondent');
  const [bureau, setBureau] = useState('Headquarters • India');
  const [bloodGroup, setBloodGroup] = useState('');
  const [phone, setPhone] = useState(user.phone || '');
  const [emergencyContact, setEmergencyContact] = useState('');
  const [coverageArea, setCoverageArea] = useState('All India • Digital & Print');
  const [validUpto, setValidUpto] = useState(() => defaultValidUpto(user.created_at));

  const pressId = `KC-PRESS-${user.id.slice(0, 6).toUpperCase()}`;
  const issueDate = formatIstFullDate(user.created_at);
  const isRevoked = Boolean(user.deleted_at);
  const isSuspended = !isRevoked && user.is_active === false;
  const isActive = !isRevoked && !isSuspended;
  const statusLabel: PressCardData['statusLabel'] = isRevoked
    ? 'REVOKED'
    : isSuspended
      ? 'SUSPENDED'
      : 'VERIFIED ACTIVE';

  const verifyUrl = `https://khabarcut.in/verify-press/${user.id}`;
  const shortVerifyPath = `khabarcut.in/verify-press/${user.id.slice(0, 8)}…`;

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(verifyUrl, {
      width: 280,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: '#101A2C', light: '#FFFFFF' },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [verifyUrl]);

  const cardData: PressCardData = useMemo(
    () => ({
      userId: user.id,
      pressId,
      fullName: user.full_name,
      designation: designation.trim() || user.role?.name || 'Press Representative',
      email: user.email,
      avatarUrl: user.avatar_url || null,
      bureau: bureau.trim() || 'Headquarters • India',
      issueDate,
      validUpto: validUpto.trim() || defaultValidUpto(user.created_at),
      bloodGroup,
      phone,
      emergencyContact,
      coverageArea: coverageArea.trim() || 'All India • Digital & Print',
      statusLabel,
      isActive,
      verifyUrl,
      shortVerifyPath,
    }),
    [
      user.id,
      user.full_name,
      user.email,
      user.avatar_url,
      user.role?.name,
      user.created_at,
      pressId,
      designation,
      bureau,
      issueDate,
      validUpto,
      bloodGroup,
      phone,
      emergencyContact,
      coverageArea,
      statusLabel,
      isActive,
      verifyUrl,
      shortVerifyPath,
    ]
  );

  const ensureQr = async (): Promise<string> => {
    if (qrDataUrl) return qrDataUrl;
    return QRCode.toDataURL(verifyUrl, {
      width: 280,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: '#101A2C', light: '#FFFFFF' },
    });
  };

  const handleDownload = async (side: 'front' | 'back') => {
    try {
      setExporting(side);
      const qr = await ensureQr();
      const pngUrl = await renderPressCardPng(side, cardData, qr, theme);
      const a = document.createElement('a');
      a.href = pngUrl;
      a.download = `${pressId}-${side}.png`;
      a.click();
      toast.success(`${side === 'front' ? 'Front' : 'Back'} ID Card PNG डाउनलोड हो गया!`);
    } catch {
      toast.error('PNG डाउनलोड में समस्या आई — कृपया Print / Save PDF उपयोग करें।');
    } finally {
      setExporting(null);
    }
  };

  const handlePrint = async () => {
    try {
      setExporting('print');
      const qr = await ensureQr();
      const [frontPng, backPng] = await Promise.all([
        renderPressCardPng('front', cardData, qr, theme),
        renderPressCardPng('back', cardData, qr, theme),
      ]);
      printPressCardSheet(frontPng, backPng, user.full_name);
    } catch {
      window.print();
    } finally {
      setExporting(null);
    }
  };

  const handleCopyVerify = async () => {
    try {
      await navigator.clipboard.writeText(verifyUrl);
      setCopied(true);
      toast.success('Verification लिंक कॉपी हो गया!');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('लिंक कॉपी नहीं हो सका');
    }
  };

  const isDark = theme === 'executive';
  const cardBg = isDark ? 'bg-[#0B1322] text-slate-100' : 'bg-white text-[#101A2C]';
  const cardBorder = isDark ? 'border-[#C8A45D]/40' : 'border-[#101A2C]/15';
  const surfaceBg = isDark
    ? 'bg-[#121E33] border-[#24344F]'
    : 'bg-[#F4F6FA] border-[#DCE2EC]';
  const mutedTxt = isDark ? 'text-slate-400' : 'text-[#5B6678]';
  const mainTxt = isDark ? 'text-slate-100' : 'text-[#101A2C]';
  const sigColor = isDark ? '#DEC285' : '#101A2C';

  const frontRows: Array<{ label: string; value: string; accent?: string }> = [
    { label: 'Bureau / Desk', value: cardData.bureau },
    ...(cardData.bloodGroup.trim()
      ? [{ label: 'Blood Group', value: cardData.bloodGroup.trim().toUpperCase(), accent: 'text-[#D71920]' }]
      : []),
    { label: 'Issued On', value: cardData.issueDate },
    { label: 'Valid Upto', value: cardData.validUpto },
    ...(cardData.phone.trim() ? [{ label: 'Contact', value: cardData.phone.trim() }] : []),
    {
      label: 'Status',
      value: cardData.statusLabel,
      accent: isActive ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400',
    },
  ];

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose]);

  const renderFrontCard = () => (
    <div
      className={`w-[320px] sm:w-[340px] min-h-[580px] h-full rounded-[22px] border shadow-2xl overflow-hidden relative flex flex-col justify-between select-none ${cardBg} ${cardBorder}`}
      style={{
        backgroundImage: isDark
          ? 'repeating-linear-gradient(135deg, rgba(200,164,93,0.03) 0px, rgba(200,164,93,0.03) 1px, transparent 1px, transparent 14px)'
          : 'repeating-linear-gradient(135deg, rgba(16,26,44,0.02) 0px, rgba(16,26,44,0.02) 1px, transparent 1px, transparent 14px)',
      }}
    >
      {/* Top Navy Authority Header */}
      <div className="bg-gradient-to-br from-[#09111F] via-[#101A2C] to-[#1A2B4A] pt-3 pb-3 px-4 relative border-b-[2px] border-[#C8A45D]">
        {/* Lanyard slot */}
        <div
          className={`w-12 h-2 rounded-full mx-auto mb-2.5 border ${
            isDark
              ? 'bg-[#050A13] border-white/20'
              : 'bg-slate-200 border-white/30'
          }`}
        />
        <div className="flex items-center justify-center gap-2.5">
          <div className="w-11 h-11 rounded-full bg-white p-0.5 border border-[#C8A45D] shrink-0 overflow-hidden shadow">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.png" alt="Khabar Cut" className="w-full h-full object-contain rounded-full" />
          </div>
          <div className="text-left leading-tight">
            <div className="text-[20px] font-black tracking-tight text-white">
              KHABAR <span className="text-[#D71920]">CUT</span>
            </div>
            <div className="text-[7px] font-extrabold tracking-[0.24em] text-[#DEC285] mt-0.5">
              FAST • FACTUAL • FEARLESS
            </div>
            <div className="text-[6.5px] font-semibold tracking-[0.1em] text-white/65 uppercase">
              Digital Media &amp; National Newsroom
            </div>
          </div>
        </div>
      </div>

      {/* Red PRESS Ribbon */}
      <div className="bg-[#D71920] text-white text-center py-1.5 text-[11px] font-black tracking-[0.22em] uppercase shadow-sm">
        PRESS • OFFICIAL MEDIA ID
      </div>

      {/* Body */}
      <div className="flex-1 flex flex-col items-center justify-between gap-3 px-4 pt-3 pb-3">
        {/* Photo & Identity */}
        <div className="flex flex-col items-center">
          <div className="relative">
            <div className="w-[104px] h-[118px] rounded-xl p-[3px] bg-gradient-to-br from-[#C8A45D] via-[#DEC285] to-[#A67E32] shadow-md">
              <div className={`w-full h-full rounded-[9px] overflow-hidden ${isDark ? 'bg-[#121E33]' : 'bg-slate-100'}`}>
                {user.avatar_url ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={user.avatar_url}
                    alt={user.full_name}
                    className="w-full h-full object-cover object-top"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-3xl font-black bg-[#101A2C] text-white">
                    {user.full_name.charAt(0).toUpperCase()}
                  </div>
                )}
              </div>
            </div>
            {isActive ? (
              <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[7.5px] font-black uppercase tracking-wider shadow border-2 border-white">
                <BadgeCheck className="w-2.5 h-2.5" /> Verified
              </div>
            ) : (
              <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-red-600 text-white text-[7.5px] font-black uppercase tracking-wider shadow border-2 border-white">
                <AlertTriangle className="w-2.5 h-2.5" /> {isRevoked ? 'Revoked' : 'Suspended'}
              </div>
            )}
          </div>

          <div className="text-center mt-3.5 space-y-0.5">
            <h3 className={`text-[16px] font-black leading-tight tracking-tight ${mainTxt}`}>
              {user.full_name}
            </h3>
            <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#D71920]">
              {cardData.designation}
            </p>
            <div className="inline-block mt-1 px-2.5 py-0.5 rounded bg-[#101A2C] text-[#DEC285] font-mono text-[9.5px] font-bold tracking-wider border border-[#C8A45D]/40">
              {pressId}
            </div>
          </div>
        </div>

        {/* Structured Details Box */}
        <div className={`w-full rounded-xl border px-3 py-2 space-y-1 text-[9.5px] ${surfaceBg}`}>
          {frontRows.map((row, idx) => (
            <div
              key={row.label}
              className={`flex items-center justify-between gap-2 ${
                idx > 0
                  ? isDark
                    ? 'pt-1 border-t border-[#24344F]'
                    : 'pt-1 border-t border-[#DCE2EC]'
                  : ''
              }`}
            >
              <span className={`font-bold uppercase tracking-wider text-[8px] shrink-0 ${mutedTxt}`}>
                {row.label}
              </span>
              <span className={`font-extrabold text-right truncate ${row.accent || mainTxt}`}>
                {row.value}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Micro-text Security Divider */}
      <div
        className={`shrink-0 text-[5.5px] font-mono font-bold tracking-[0.16em] text-center py-1 truncate px-2 uppercase ${
          isDark ? 'bg-[#C8A45D]/15 text-[#DEC285]/80' : 'bg-[#101A2C]/[0.06] text-[#101A2C]/65'
        }`}
      >
        KHABAR CUT VERIFIED PRESS • KHABARCUT.IN • AUTHORIZED CREDENTIAL • KHABAR CUT
      </div>

      {/* Authority Footer: Real QR + Round Seal + Aman Vishwakarma Founder Signature */}
      <div className="shrink-0 px-3.5 py-3 flex items-end justify-between gap-2 relative">
        <a
          href={verifyUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex flex-col items-center group shrink-0"
          title="Open live verification page"
        >
          <div className="w-[56px] h-[56px] rounded-lg bg-white p-1 border border-slate-300 shadow-sm group-hover:border-[#D71920] transition-colors">
            {qrDataUrl ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img src={qrDataUrl} alt="Scan to verify Press ID" className="w-full h-full object-contain" />
            ) : (
              <div className="w-full h-full bg-slate-100 rounded animate-pulse" />
            )}
          </div>
          <span className={`text-[6.5px] font-extrabold uppercase tracking-wider mt-0.5 ${mutedTxt}`}>
            Scan to Verify
          </span>
        </a>

        <div className="absolute right-12 bottom-4 pointer-events-none">
          <RoundSealSvg color="#D71920" />
        </div>

        <div className="relative z-10 pb-0.5">
          <FounderSignatureSvg color={sigColor} accent="#D71920" />
        </div>
      </div>

      {/* Bottom Brand Accent Bar */}
      <div className="h-1.5 w-full bg-[#101A2C] flex">
        <div className="h-full w-1/3 bg-[#D71920]" />
      </div>
    </div>
  );

  const renderBackCard = () => (
    <div
      className={`w-[320px] sm:w-[340px] min-h-[580px] h-full rounded-[22px] border shadow-2xl overflow-hidden relative flex flex-col justify-between select-none ${cardBg} ${cardBorder}`}
      style={{
        backgroundImage: isDark
          ? 'repeating-linear-gradient(135deg, rgba(200,164,93,0.03) 0px, rgba(200,164,93,0.03) 1px, transparent 1px, transparent 14px)'
          : 'repeating-linear-gradient(135deg, rgba(16,26,44,0.02) 0px, rgba(16,26,44,0.02) 1px, transparent 1px, transparent 14px)',
      }}
    >
      {/* Top Band */}
      <div className="bg-[#101A2C] px-4 py-3 text-center border-b-[3px] border-[#D71920]">
        <p className="text-[13px] font-black tracking-[0.14em] text-white">KHABAR CUT NEWS</p>
        <p className="text-[7px] font-extrabold tracking-[0.18em] text-[#DEC285] uppercase mt-0.5">
          Official Terms, Authority &amp; Verification
        </p>
      </div>

      <div className="flex-1 px-4 py-3 flex flex-col justify-between gap-2.5 text-[9px]">
        {/* Declaration */}
        <div className={`rounded-xl border border-[#C8A45D]/70 p-2.5 ${surfaceBg}`}>
          <p className="text-[7.5px] font-black uppercase tracking-widest text-[#D71920] mb-1">
            Official Press Declaration
          </p>
          <p className={`text-[8.5px] leading-snug font-medium ${mainTxt}`}>
            This card certifies that the bearer is an authorized press representative of{' '}
            <strong>Khabar Cut News (khabarcut.in)</strong> and is authorized to gather news,
            conduct interviews, and cover public events.
          </p>
          <p className={`text-[8px] leading-snug mt-1 ${mutedTxt}`}>
            यह पहचान पत्र प्रमाणित करता है कि धारक खबर कट न्यूज़ का अधिकृत प्रेस प्रतिनिधि है।
          </p>
        </div>

        {/* Holder & Desk Contact */}
        <div className={`rounded-xl border p-2.5 space-y-1 ${surfaceBg}`}>
          {[
            ['Official Email', cardData.email],
            ['Contact No.', cardData.phone || 'Newsroom Desk'],
            ['Emergency', cardData.emergencyContact || 'khabarcutnews@gmail.com'],
            ['Coverage', cardData.coverageArea],
            ...(cardData.bloodGroup.trim() ? [['Blood Group', cardData.bloodGroup.trim().toUpperCase()]] : []),
          ].map(([label, val], idx) => (
            <div
              key={label}
              className={`flex items-center justify-between gap-2 ${
                idx > 0
                  ? isDark
                    ? 'pt-1 border-t border-[#24344F]'
                    : 'pt-1 border-t border-[#DCE2EC]'
                  : ''
              }`}
            >
              <span className={`text-[7.5px] font-bold uppercase tracking-wider shrink-0 ${mutedTxt}`}>
                {label}
              </span>
              <span className={`font-bold text-right truncate text-[8.5px] ${mainTxt}`}>{val}</span>
            </div>
          ))}
        </div>

        {/* Terms */}
        <div className="space-y-1">
          <p className="text-[7.5px] font-black uppercase tracking-widest text-[#D71920]">
            Terms &amp; Conditions
          </p>
          <ul className={`space-y-0.5 text-[7.8px] leading-snug font-medium ${mutedTxt}`}>
            <li>• Non-transferable; strictly for official editorial duty.</li>
            <li>• Property of Khabar Cut News; return upon exit from role.</li>
            <li>• Valid only when live QR verification displays ACTIVE.</li>
            <li>• Misuse or tampering is strictly punishable under law.</li>
          </ul>
        </div>

        {/* Return Box */}
        <div className="rounded-xl bg-[#101A2C] text-white text-center px-3 py-2">
          <p className="text-[6.8px] font-extrabold uppercase tracking-[0.16em] text-[#DEC285]">
            If Found, Please Return To
          </p>
          <p className="text-[9px] font-bold mt-0.5">Khabar Cut Newsroom • https://khabarcut.in</p>
          <p className="text-[7.5px] text-slate-300">khabarcutnews@gmail.com</p>
        </div>

        {/* Barcode */}
        <div className="bg-white rounded-lg border border-slate-300 px-3 py-1.5 text-center">
          <BarcodeStrip value={pressId} color="#0F172A" />
          <p className="text-[8px] font-mono font-bold text-[#0F172A] tracking-widest mt-0.5">
            {pressId}
          </p>
        </div>
      </div>

      {/* Footer */}
      <div className="px-4 pb-2.5 text-center space-y-0.5">
        <p className={`text-[7px] font-semibold ${mutedTxt}`}>
          Verify: {shortVerifyPath}
        </p>
        <p className={`text-[7.5px] font-extrabold ${mainTxt}`}>
          Issued by: Aman Vishwakarma • Founder &amp; Authorized Signatory
        </p>
      </div>
      <div className="h-1.5 w-full bg-[#D71920]" />
    </div>
  );

  const modalContent = (
    <div
      className="fixed inset-0 z-[9900] bg-black/85 backdrop-blur-sm flex items-start justify-center p-3 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Official Press ID Studio"
      onClick={onClose}
    >
      <div
        className="bg-[#0E1525] border border-slate-700/70 rounded-3xl p-4 sm:p-6 max-w-4xl w-full space-y-5 shadow-2xl relative my-4 sm:my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-white flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-[#D71920]" />
              Official Press ID Studio
            </h2>
            <p className="text-xs text-slate-400">
              {user.full_name} • {pressId} • CR80 PVC Standard (54 × 85.6 mm)
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setTheme((t) => (t === 'classic' ? 'executive' : 'classic'))}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold transition-colors border border-slate-700"
              title="Switch Card Theme"
            >
              {theme === 'classic' ? <Moon className="w-3.5 h-3.5 text-[#DEC285]" /> : <Sun className="w-3.5 h-3.5 text-amber-400" />}
              {theme === 'classic' ? 'Executive Dark' : 'Classic White'}
            </button>
            <button
              onClick={() => setShowEditor((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-colors border ${
                showEditor
                  ? 'bg-[#C8A45D] text-[#101A2C] border-[#C8A45D]'
                  : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              Edit Fields
            </button>
            <button
              onClick={handlePrint}
              disabled={exporting !== null}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#D71920] hover:bg-red-700 disabled:opacity-60 text-white text-xs font-bold transition-all shadow-md"
            >
              <Printer className="w-3.5 h-3.5" />
              {exporting === 'print' ? 'Preparing…' : 'Print Front + Back'}
            </button>
            <button
              onClick={onClose}
              aria-label="Close"
              className="p-1.5 rounded-xl bg-slate-800 text-slate-400 hover:text-white transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Optional Editable Card Fields */}
        {showEditor && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 bg-slate-900/90 border border-slate-700/80 rounded-2xl p-4 text-xs">
            <label className="space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Designation</span>
              <input
                value={designation}
                onChange={(e) => setDesignation(e.target.value)}
                className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-1.5 text-white focus:border-[#C8A45D] outline-none"
                placeholder="e.g., Chief Executive Officer (CEO)"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Bureau / Desk</span>
              <input
                value={bureau}
                onChange={(e) => setBureau(e.target.value)}
                className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-1.5 text-white focus:border-[#C8A45D] outline-none"
                placeholder="Headquarters • India"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Blood Group (Optional)</span>
              <input
                value={bloodGroup}
                onChange={(e) => setBloodGroup(e.target.value)}
                className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-1.5 text-white focus:border-[#C8A45D] outline-none"
                placeholder="e.g., O+, B+, A+"
                maxLength={8}
              />
            </label>
            <label className="space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Contact Phone</span>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-1.5 text-white focus:border-[#C8A45D] outline-none"
                placeholder="+91 XXXXX XXXXX"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Emergency Contact</span>
              <input
                value={emergencyContact}
                onChange={(e) => setEmergencyContact(e.target.value)}
                className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-1.5 text-white focus:border-[#C8A45D] outline-none"
                placeholder="Family / Desk phone"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Valid Upto</span>
              <input
                value={validUpto}
                onChange={(e) => setValidUpto(e.target.value)}
                className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-1.5 text-white focus:border-[#C8A45D] outline-none"
                placeholder="16 Dec 2027"
              />
            </label>
            <label className="space-y-1 sm:col-span-2 lg:col-span-3">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Coverage Area / Jurisdiction</span>
              <input
                value={coverageArea}
                onChange={(e) => setCoverageArea(e.target.value)}
                className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-1.5 text-white focus:border-[#C8A45D] outline-none"
                placeholder="All India • Digital & Print"
              />
            </label>
          </div>
        )}

        {/* View Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-xl bg-slate-900 p-1 border border-slate-800">
            {(['both', 'front', 'back'] as ViewMode[]).map((m) => (
              <button
                key={m}
                onClick={() => setViewMode(m)}
                className={`px-3 py-1 rounded-lg text-xs font-bold capitalize transition-colors ${
                  viewMode === m ? 'bg-[#D71920] text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                {m === 'both' ? 'Front + Back' : m}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => handleDownload('front')}
              disabled={exporting !== null}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-60 text-slate-200 text-xs font-bold border border-slate-700"
            >
              <Download className="w-3.5 h-3.5 text-[#DEC285]" />
              {exporting === 'front' ? 'Exporting…' : 'Front PNG'}
            </button>
            <button
              onClick={() => handleDownload('back')}
              disabled={exporting !== null}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-60 text-slate-200 text-xs font-bold border border-slate-700"
            >
              <Download className="w-3.5 h-3.5 text-[#DEC285]" />
              {exporting === 'back' ? 'Exporting…' : 'Back PNG'}
            </button>
            <button
              onClick={handleCopyVerify}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold border border-slate-700"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied' : 'Copy Verify Link'}
            </button>
            <a
              href={verifyUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 text-xs font-bold border border-emerald-500/30"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Test Verify Page
            </a>
          </div>
        </div>

        {/* Cards Preview Stage */}
        <div className="flex flex-col lg:flex-row items-center lg:items-stretch justify-center gap-6 py-2">
          {(viewMode === 'both' || viewMode === 'front') && (
            <div className="flex flex-col items-center gap-2">
              <div className="flex-1 flex">{renderFrontCard()}</div>
              <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400 inline-flex items-center gap-1">
                Front Side {viewMode === 'front' && <RotateCw className="w-3 h-3 cursor-pointer" onClick={() => setViewMode('back')} />}
              </span>
            </div>
          )}
          {(viewMode === 'both' || viewMode === 'back') && (
            <div className="flex flex-col items-center gap-2">
              <div className="flex-1 flex">{renderBackCard()}</div>
              <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">
                Back Side
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  if (typeof document === 'undefined') return null;
  return createPortal(modalContent, document.body);
}
