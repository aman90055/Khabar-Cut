'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Camera,
  CheckCircle2,
  KeyRound,
  Loader2,
  Mail,
  Phone,
  ShieldCheck,
  User,
  Bookmark,
  LayoutDashboard,
  Film,
  LogOut,
  Newspaper,
  Trash2,
  CreditCard,
  ExternalLink,
  BadgeCheck,
  Eye,
  EyeOff,
  ChevronDown,
  ChevronUp,
  Twitter,
  Instagram,
  Facebook,
  Youtube,
  Linkedin,
  Share2,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { PressIdCardModal } from '@/components/admin/press-id-card';
import { changePassword, signOut } from '@/features/auth/actions';
import type { AuthenticatedStaffUser } from '@/middleware/rbac';

interface VisibilityPrefs {
  showBio: boolean;
  showSocials: boolean;
  showStats: boolean;
  showDesignation: boolean;
}

interface ProfileEditorProps {
  initialUser: AuthenticatedStaffUser & {
    customUserId?: string | null;
    authorSlug?: string | null;
    socialLinks?: Record<string, unknown> | null;
    createdAt?: string | null;
  };
  isAdminView?: boolean;
}

interface SavedBookmarkItem {
  id: string;
  title: string;
  href: string;
  categoryName?: string | null;
}

interface SavedReelPreview {
  id: string;
  slug: string;
  title: string;
  thumbnail_url?: string | null;
}

function readStr(obj: Record<string, unknown> | null | undefined, keys: string[]): string {
  if (!obj) return '';
  for (const k of keys) {
    const v = obj[k];
    if (typeof v === 'string' && v.trim()) return v.trim();
  }
  return '';
}

function readVisibility(obj: Record<string, unknown> | null | undefined): VisibilityPrefs {
  const vis =
    obj?.visibility && typeof obj.visibility === 'object'
      ? (obj.visibility as Record<string, unknown>)
      : {};
  return {
    showBio: vis.showBio !== false,
    showSocials: vis.showSocials !== false,
    showStats: vis.showStats !== false,
    showDesignation: vis.showDesignation !== false,
  };
}

function ToggleRow({
  label,
  hint,
  checked,
  onToggle,
}: {
  label: string;
  hint: string;
  checked: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      role="switch"
      aria-checked={checked}
      className="w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-[#1F2D45] bg-zinc-50/70 dark:bg-[#0B1220] hover:border-[#D71920]/60 transition-colors text-left cursor-pointer"
    >
      <div className="min-w-0">
        <span className="text-xs font-bold text-zinc-900 dark:text-slate-100 block">
          {label}
        </span>
        <span className="text-[10.5px] text-zinc-500 dark:text-slate-400 block">
          {hint}
        </span>
      </div>
      <span
        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-extrabold shrink-0 transition-colors ${
          checked
            ? 'bg-emerald-600/15 text-emerald-700 dark:text-emerald-300 border border-emerald-600/30'
            : 'bg-zinc-200/80 text-zinc-600 dark:bg-white/10 dark:text-slate-400 border border-zinc-300 dark:border-white/15'
        }`}
      >
        {checked ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
        {checked ? 'Show' : 'Hide'}
      </span>
    </button>
  );
}

export function ProfileEditor({ initialUser, isAdminView = false }: ProfileEditorProps) {
  const router = useRouter();
  const initialSocial = initialUser.socialLinks || null;

  const [fullName, setFullName] = React.useState(initialUser.fullName || '');
  const [phone, setPhone] = React.useState(initialUser.phone || '');
  const [customUserId, setCustomUserId] = React.useState(initialUser.customUserId || '');
  const [bio, setBio] = React.useState(initialUser.bio || '');
  const [avatarUrl, setAvatarUrl] = React.useState(initialUser.avatarUrl || '');
  const [authorSlug, setAuthorSlug] = React.useState<string | null>(initialUser.authorSlug || null);

  // Social Media IDs & Designation (saved inside existing authors.social_links)
  const [designation, setDesignation] = React.useState(() => readStr(initialSocial, ['designation']));
  const [twitter, setTwitter] = React.useState(() => readStr(initialSocial, ['twitter', 'x', 'twitter_url']));
  const [instagram, setInstagram] = React.useState(() => readStr(initialSocial, ['instagram', 'instagram_url']));
  const [facebook, setFacebook] = React.useState(() => readStr(initialSocial, ['facebook', 'facebook_url']));
  const [youtube, setYoutube] = React.useState(() => readStr(initialSocial, ['youtube', 'youtube_url']));
  const [linkedin, setLinkedin] = React.useState(() => readStr(initialSocial, ['linkedin', 'linkedin_url']));
  const [visibility, setVisibility] = React.useState<VisibilityPrefs>(() => readVisibility(initialSocial));

  // Hide / Show section toggles
  const [showSocialSection, setShowSocialSection] = React.useState(true);
  const [showPrivacySection, setShowPrivacySection] = React.useState(false);
  const [showSecuritySection, setShowSecuritySection] = React.useState(false);
  const [showSavedSection, setShowSavedSection] = React.useState(false);
  const [showNewPw, setShowNewPw] = React.useState(false);
  const [showConfirmPw, setShowConfirmPw] = React.useState(false);

  const [saving, setSaving] = React.useState(false);
  const [uploadingAvatar, setUploadingAvatar] = React.useState(false);

  const [newPassword, setNewPassword] = React.useState('');
  const [confirmPassword, setConfirmPassword] = React.useState('');
  const [updatingPassword, setUpdatingPassword] = React.useState(false);

  const [savedReelIds, setSavedReelIds] = React.useState<string[]>([]);
  const [savedReels, setSavedReels] = React.useState<SavedReelPreview[]>([]);
  const [savedArticles, setSavedArticles] = React.useState<SavedBookmarkItem[]>([]);
  const [showPressCard, setShowPressCard] = React.useState(false);

  React.useEffect(() => {
    let mounted = true;

    const t = setTimeout(() => {
      try {
        const savedMap = JSON.parse(localStorage.getItem('kc_saved_reels') || '{}') as Record<
          string,
          boolean
        >;
        const reelIds =
          savedMap && typeof savedMap === 'object'
            ? Object.keys(savedMap).filter((k) => Boolean(savedMap[k]))
            : [];
        if (mounted) setSavedReelIds(reelIds);

        if (reelIds.length > 0) {
          fetch('/api/reels?limit=40')
            .then((r) => (r.ok ? r.json() : null))
            .then((json) => {
              if (!mounted || !Array.isArray(json?.data)) return;
              const idSet = new Set(reelIds);
              const matched = (json.data as SavedReelPreview[]).filter(
                (r) => idSet.has(r.id) || idSet.has(r.slug)
              );
              setSavedReels(matched);
            })
            .catch(() => {});
        }
      } catch {}
    }, 0);

    fetch('/api/public/bookmarks')
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (!mounted) return;
        const dbItems: SavedBookmarkItem[] = [];
        if (Array.isArray(json?.data)) {
          for (const row of json.data as Array<{
            article?: {
              id: string;
              title: string;
              slug: string;
              category?: { name?: string; slug?: string } | null;
            } | null;
          }>) {
            if (row?.article?.id) {
              const catSlug = row.article.category?.slug || 'national';
              dbItems.push({
                id: row.article.id,
                title: row.article.title,
                href: `/${catSlug}/${row.article.slug}`,
                categoryName: row.article.category?.name || null,
              });
            }
          }
        }
        setSavedArticles(dbItems);
      })
      .catch(() => {});

    return () => {
      mounted = false;
      clearTimeout(t);
    };
  }, []);

  const handleRemoveArticleBookmark = async (articleId: string) => {
    setSavedArticles((prev) => prev.filter((a) => a.id !== articleId));
    await fetch('/api/public/bookmarks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ articleId }),
    }).catch(() => {});
    toast.success('बुकमार्क हटा दिया गया');
  };

  const handleAvatarUpload = async (file: File) => {
    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'];
    if (!allowed.includes(file.type)) {
      toast.error('कृपया केवल JPG, PNG, WebP या AVIF इमेज चुनें');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error('फ़ोटो अधिकतम 5MB की हो सकती है');
      return;
    }

    setUploadingAvatar(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch('/api/users/me/avatar', {
        method: 'POST',
        body: formData,
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Avatar upload failed');
      }
      setAvatarUrl(json.avatarUrl);
      toast.success('प्रोफ़ाइल फ़ोटो अपडेट हो गई!');
      router.refresh();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'फ़ोटो अपलोड करने में समस्या आई');
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/users/me', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: fullName.trim(),
          phone: phone.trim() || null,
          customUserId: customUserId.trim().replace(/^@+/, '').toLowerCase() || null,
          bio: bio.trim() || null,
          avatarUrl: avatarUrl.trim() || null,
          socialLinks: {
            designation: designation.trim() || null,
            twitter: twitter.trim() || null,
            instagram: instagram.trim() || null,
            facebook: facebook.trim() || null,
            youtube: youtube.trim() || null,
            linkedin: linkedin.trim() || null,
            visibility,
          },
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'प्रोफ़ाइल सेव करने में त्रुटि आई');
      }
      if (json.data?.authorSlug) setAuthorSlug(json.data.authorSlug);
      if (json.data && 'customUserId' in json.data) {
        setCustomUserId(typeof json.data.customUserId === 'string' ? json.data.customUserId : '');
      }
      if (json.data?.socialLinks) {
        const s = json.data.socialLinks as Record<string, unknown>;
        setTwitter(readStr(s, ['twitter']));
        setInstagram(readStr(s, ['instagram']));
        setFacebook(readStr(s, ['facebook']));
        setYoutube(readStr(s, ['youtube']));
        setLinkedin(readStr(s, ['linkedin']));
      }
      toast.success('प्रोफ़ाइल, सोशल मीडिया ID और गोपनीयता सेटिंग्स सेव हो गईं!');
      router.refresh();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'प्रोफ़ाइल सेव नहीं हो सकी');
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 8) {
      toast.error('नया पासवर्ड कम से कम 8 अक्षरों का होना चाहिए');
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error('दोनों नए पासवर्ड मेल नहीं खा रहे');
      return;
    }
    setUpdatingPassword(true);
    try {
      await changePassword({
        currentPassword: 'supabase-session-update',
        newPassword,
        confirmPassword,
      });
      toast.success('पासवर्ड बदल दिया गया!');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'पासवर्ड अपडेट करने में त्रुटि आई');
    } finally {
      setUpdatingPassword(false);
    }
  };

  const handleLogout = async () => {
    await signOut();
    router.push('/login');
    router.refresh();
  };

  const isStaff = initialUser.role?.slug !== 'reader' && initialUser.role?.slug !== 'guest';
  const isTeamMember = isStaff && (initialUser.role?.level ?? 100) <= 49;
  const pressId = `KC-PRESS-${initialUser.id.slice(0, 6).toUpperCase()}`;
  const initials = (fullName || initialUser.email || 'U')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  // Simple, clean 4-field profile for common readers (no staff/press-card clutter)
  if (!isStaff && !isAdminView) {
    return (
      <div className="max-w-xl mx-auto">
        <div className="rounded-2xl border border-slate-200/90 border-t-2 border-t-[#D71920] bg-white shadow-sm overflow-hidden">
          <div className="px-6 py-5 border-b border-slate-200/80 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-12 h-12 rounded-full bg-[#D71920]/10 text-[#D71920] flex items-center justify-center font-black text-base shrink-0 border border-[#D71920]/20">
                {initials}
              </div>
              <div className="min-w-0">
                <h1 className="text-lg font-black text-[#171A21] truncate">
                  {fullName || 'मेरी प्रोफ़ाइल'}
                </h1>
                <p className="text-xs text-slate-500 truncate">
                  {customUserId ? `@${customUserId}` : initialUser.email}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-slate-200 bg-white hover:border-[#D71920] hover:text-[#D71920] text-xs font-bold text-slate-700 cursor-pointer shrink-0 transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              लॉगआउट
            </button>
          </div>

          <form onSubmit={handleSaveProfile} className="p-6 space-y-4">
            <div className="space-y-1.5">
              <label className="block text-[11px] font-black uppercase tracking-wider text-slate-500">
                नाम (Name) *
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="अपना पूरा नाम लिखें"
                  className="w-full text-sm rounded-xl border border-slate-200 bg-white pl-10 pr-3.5 py-2.5 text-[#171A21] focus:outline-none focus:border-[#D71920] focus:ring-2 focus:ring-[#D71920]/15 transition-all"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-[11px] font-black uppercase tracking-wider text-slate-500">
                ईमेल ID (Email ID)
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="email"
                  value={initialUser.email}
                  readOnly
                  disabled
                  className="w-full text-sm rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-3.5 py-2.5 text-slate-500 cursor-not-allowed"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-[11px] font-black uppercase tracking-wider text-slate-500">
                मोबाइल नंबर (Mobile Number)
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98XXXXXXXX"
                  className="w-full text-sm rounded-xl border border-slate-200 bg-white pl-10 pr-3.5 py-2.5 text-[#171A21] focus:outline-none focus:border-[#D71920] focus:ring-2 focus:ring-[#D71920]/15 transition-all"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-[11px] font-black uppercase tracking-wider text-slate-500">
                कस्टम यूज़र ID (Custom User ID)
              </label>
              <div className="flex items-center rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 focus-within:border-[#D71920] focus-within:ring-2 focus-within:ring-[#D71920]/15 transition-all">
                <span className="text-sm font-bold text-[#D71920] mr-1">@</span>
                <input
                  type="text"
                  maxLength={30}
                  value={customUserId}
                  onChange={(e) =>
                    setCustomUserId(e.target.value.replace(/^@+/, '').toLowerCase())
                  }
                  placeholder="aman_reader"
                  className="w-full text-sm bg-transparent text-[#171A21] focus:outline-none"
                />
              </div>
              <p className="text-[11px] text-slate-400">
                छोटे अक्षर (a-z), अंक (0-9), `_`, `.`, `-` (3–30 अक्षर)।
              </p>
            </div>

            <div className="pt-2">
              <Button
                type="submit"
                disabled={saving}
                className="w-full rounded-full bg-[#D71920] hover:bg-[#AE1218] text-white font-extrabold text-sm py-2.5 h-auto cursor-pointer shadow-sm"
              >
                {saving && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
                Save Profile
              </Button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* ── SINGLE UNIFIED PROFILE & PRESS ID BAR (Clean White + Red Liquid UI) ── */}
      <div className="relative overflow-hidden rounded-2xl border border-slate-200 border-t-[3px] border-t-[#D71920] bg-white text-[#171A21] shadow-sm">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_92%_18%,rgba(215,25,32,0.06),transparent_55%)]"
        />

        <div className="relative p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          {/* Left: Avatar + Identity */}
          <div className="flex items-center gap-4 min-w-0">
            <div className="relative shrink-0">
              <div className="w-20 h-20 sm:w-[88px] sm:h-[88px] rounded-2xl p-[2px] bg-gradient-to-br from-[#D71920]/40 to-red-100 shadow-xs">
                <div className="w-full h-full rounded-[14px] overflow-hidden bg-red-50 text-[#D71920] flex items-center justify-center text-2xl font-black">
                  {avatarUrl ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={avatarUrl}
                      alt={fullName}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover object-top"
                    />
                  ) : (
                    initials
                  )}
                </div>
              </div>
              <label
                title="प्रोफ़ाइल फ़ोटो बदलें"
                className="absolute -bottom-1.5 -right-1.5 w-7 h-7 rounded-full bg-white text-[#171A21] flex items-center justify-center shadow-md cursor-pointer hover:bg-[#D71920] hover:text-white transition-colors border border-slate-200"
              >
                {uploadingAvatar ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Camera className="w-3.5 h-3.5" />
                )}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/avif"
                  className="hidden"
                  disabled={uploadingAvatar}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void handleAvatarUpload(file);
                    e.target.value = '';
                  }}
                />
              </label>
            </div>

            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-black tracking-tight text-[#171A21] truncate">
                  {fullName || 'खबर कट उपयोगकर्ता'}
                </h1>
                {initialUser.isVerified && (
                  <CheckCircle2 className="w-5 h-5 text-blue-600 shrink-0" aria-label="Verified" />
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 text-[11px]">
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#D71920] text-white font-bold shadow-xs">
                  <ShieldCheck className="w-3 h-3" />
                  {initialUser.role?.name || 'Reader'}
                </span>
                {isTeamMember && (
                  <>
                    <span className="px-2 py-0.5 rounded-md bg-red-50 text-[#D71920] font-mono text-[10px] font-bold border border-red-200">
                      {pressId}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider border ${
                        initialUser.isActive
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-red-50 text-[#D71920] border-red-200'
                      }`}
                    >
                      <BadgeCheck className="w-3 h-3" />
                      {initialUser.isActive ? 'Verified Active' : 'Suspended'}
                    </span>
                  </>
                )}
              </div>

              <p className="text-xs text-slate-600 flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="inline-flex items-center gap-1 break-all">
                  <Mail className="w-3.5 h-3.5 text-[#D71920] shrink-0" />
                  {initialUser.email}
                </span>
                {isTeamMember && (
                  <span className="text-[11px] text-slate-500">
                    Authorized Signatory: Aman Vishwakarma (Founder)
                  </span>
                )}
              </p>
            </div>
          </div>

          {/* Right: Clean Single-Row Action Group */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {isTeamMember && (
              <>
                <button
                  type="button"
                  onClick={() => setShowPressCard(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#D71920] hover:bg-[#AE1218] text-white text-xs font-extrabold transition-colors shadow-sm cursor-pointer"
                >
                  <CreditCard className="w-3.5 h-3.5" />
                  ID कार्ड / PNG
                </button>
                <Link
                  href={`/verify-press/${initialUser.id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-white hover:bg-red-50 hover:border-[#D71920]/40 hover:text-[#D71920] border border-slate-200 text-[#171A21] text-xs font-bold transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5 text-[#D71920]" />
                  Verify
                </Link>
              </>
            )}
            {isStaff && !isAdminView && (
              <Link
                href="/admin"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-red-50 hover:border-[#D71920]/40 hover:text-[#D71920] border border-slate-200 text-[#171A21] text-xs font-bold transition-colors"
              >
                <LayoutDashboard className="w-3.5 h-3.5 text-[#D71920]" /> एडमिन पैनल
              </Link>
            )}
            {authorSlug && (
              <Link
                href={`/authors/${encodeURIComponent(authorSlug)}`}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-red-50 hover:border-[#D71920]/40 hover:text-[#D71920] border border-slate-200 text-[#171A21] text-xs font-bold transition-colors"
              >
                <User className="w-3.5 h-3.5 text-[#D71920]" /> लेखक पेज
              </Link>
            )}
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-red-200 text-[#D71920] hover:bg-[#D71920] hover:text-white hover:border-[#D71920] text-xs font-bold transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" /> लॉग आउट
            </button>
          </div>
        </div>
      </div>

      {/* ── Main Grid: Edit Profile + Social Media + Hide/Show Privacy ── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <Card className="lg:col-span-7 border-zinc-200 dark:border-[#1F2D45] bg-white dark:bg-[#101A2C]">
          <CardHeader className="border-b border-zinc-100 dark:border-[#1F2D45] pb-4">
            <CardTitle className="text-base font-extrabold flex items-center gap-2">
              <User className="w-4 h-4 text-[#D71920]" />
              प्रोफ़ाइल जानकारी, सोशल मीडिया व गोपनीयता
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-5">
            <form onSubmit={handleSaveProfile} className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                    पूरा नाम (Full Name) *
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full text-sm rounded-xl border border-zinc-200 dark:border-[#24344F] bg-transparent px-3.5 py-2.5 focus:outline-none focus:border-[#D71920]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                    पद / Designation
                  </label>
                  <input
                    type="text"
                    value={designation}
                    onChange={(e) => setDesignation(e.target.value)}
                    placeholder="जैसे: Founder & Editor-in-Chief, CEO"
                    className="w-full text-sm rounded-xl border border-zinc-200 dark:border-[#24344F] bg-transparent px-3.5 py-2.5 focus:outline-none focus:border-[#D71920]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                    फ़ोन नंबर (Private)
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-zinc-400 absolute left-3.5 top-3" />
                    <input
                      type="text"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+91 98XXXXXXXX"
                      className="w-full text-sm rounded-xl border border-zinc-200 dark:border-[#24344F] bg-transparent pl-10 pr-3.5 py-2.5 focus:outline-none focus:border-[#D71920]"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                    अवतार इमेज URL (Optional)
                  </label>
                  <input
                    type="url"
                    value={avatarUrl}
                    onChange={(e) => setAvatarUrl(e.target.value)}
                    placeholder="https://..."
                    className="w-full text-sm rounded-xl border border-zinc-200 dark:border-[#24344F] bg-transparent px-3.5 py-2.5 focus:outline-none focus:border-[#D71920]"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                  परिचय / बायो (Bio)
                </label>
                <textarea
                  rows={3}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="अपने बारे में या पत्रकारिता क्षेत्र के बारे में लिखें..."
                  className="w-full text-sm rounded-xl border border-zinc-200 dark:border-[#24344F] bg-transparent px-3.5 py-2.5 focus:outline-none focus:border-[#D71920]"
                />
              </div>

              {/* Social Media IDs (Collapsible Show / Hide) */}
              <div className="rounded-2xl border border-zinc-200 dark:border-[#1F2D45] overflow-hidden">
                <button
                  type="button"
                  onClick={() => setShowSocialSection((v) => !v)}
                  className="w-full flex items-center justify-between px-4 py-3 bg-zinc-50 dark:bg-[#0B1220] text-xs font-extrabold text-zinc-900 dark:text-white cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2">
                    <Share2 className="w-4 h-4 text-[#C8A45D]" />
                    सोशल मीडिया ID जोड़ें (X, Instagram, Facebook, YouTube, LinkedIn)
                  </span>
                  {showSocialSection ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </button>
                {showSocialSection && (
                  <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-3.5 bg-white dark:bg-[#101A2C]">
                    <div className="relative">
                      <Twitter className="w-4 h-4 text-zinc-400 absolute left-3 top-3" />
                      <input
                        type="text"
                        value={twitter}
                        onChange={(e) => setTwitter(e.target.value)}
                        placeholder="@username या https://x.com/..."
                        aria-label="X / Twitter ID"
                        className="w-full text-xs rounded-xl border border-zinc-200 dark:border-[#24344F] bg-transparent pl-9 pr-3 py-2.5 focus:outline-none focus:border-[#D71920]"
                      />
                    </div>
                    <div className="relative">
                      <Instagram className="w-4 h-4 text-zinc-400 absolute left-3 top-3" />
                      <input
                        type="text"
                        value={instagram}
                        onChange={(e) => setInstagram(e.target.value)}
                        placeholder="@username या instagram.com/..."
                        aria-label="Instagram ID"
                        className="w-full text-xs rounded-xl border border-zinc-200 dark:border-[#24344F] bg-transparent pl-9 pr-3 py-2.5 focus:outline-none focus:border-[#D71920]"
                      />
                    </div>
                    <div className="relative">
                      <Facebook className="w-4 h-4 text-zinc-400 absolute left-3 top-3" />
                      <input
                        type="text"
                        value={facebook}
                        onChange={(e) => setFacebook(e.target.value)}
                        placeholder="username या facebook.com/..."
                        aria-label="Facebook ID"
                        className="w-full text-xs rounded-xl border border-zinc-200 dark:border-[#24344F] bg-transparent pl-9 pr-3 py-2.5 focus:outline-none focus:border-[#D71920]"
                      />
                    </div>
                    <div className="relative">
                      <Youtube className="w-4 h-4 text-zinc-400 absolute left-3 top-3" />
                      <input
                        type="text"
                        value={youtube}
                        onChange={(e) => setYoutube(e.target.value)}
                        placeholder="@channel या youtube.com/..."
                        aria-label="YouTube ID"
                        className="w-full text-xs rounded-xl border border-zinc-200 dark:border-[#24344F] bg-transparent pl-9 pr-3 py-2.5 focus:outline-none focus:border-[#D71920]"
                      />
                    </div>
                    <div className="relative sm:col-span-2">
                      <Linkedin className="w-4 h-4 text-zinc-400 absolute left-3 top-3" />
                      <input
                        type="text"
                        value={linkedin}
                        onChange={(e) => setLinkedin(e.target.value)}
                        placeholder="profile slug या https://linkedin.com/in/..."
                        aria-label="LinkedIn ID"
                        className="w-full text-xs rounded-xl border border-zinc-200 dark:border-[#24344F] bg-transparent pl-9 pr-3 py-2.5 focus:outline-none focus:border-[#D71920]"
                      />
                    </div>
                    <p className="sm:col-span-2 text-[10.5px] text-zinc-500 dark:text-slate-400">
                      सीधे <code className="font-mono">@handle</code> या पूरा <code className="font-mono">https://</code> लिंक डालें — अपने आप सही लिंक बन जाएगा।
                    </p>
                  </div>
                )}
              </div>

              {/* Public Author Page Hide / Show Controls */}
              <div className="rounded-2xl border border-zinc-200 dark:border-[#1F2D45] overflow-hidden">
                <button
                  type="button"
                  onClick={() => setShowPrivacySection((v) => !v)}
                  className="w-full flex items-center justify-between px-4 py-3 bg-zinc-50 dark:bg-[#0B1220] text-xs font-extrabold text-zinc-900 dark:text-white cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2">
                    <Eye className="w-4 h-4 text-emerald-600" />
                    Hide / Show गोपनीयता विकल्प (Public Author Page)
                  </span>
                  {showPrivacySection ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </button>
                {showPrivacySection && (
                  <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5 bg-white dark:bg-[#101A2C]">
                    <ToggleRow
                      label="परिचय / बायो"
                      hint="पब्लिक लेखक पेज पर Bio"
                      checked={visibility.showBio}
                      onToggle={() => setVisibility((p) => ({ ...p, showBio: !p.showBio }))}
                    />
                    <ToggleRow
                      label="सोशल मीडिया लिंक्स"
                      hint="X, Instagram, FB, YT, LinkedIn"
                      checked={visibility.showSocials}
                      onToggle={() => setVisibility((p) => ({ ...p, showSocials: !p.showSocials }))}
                    />
                    <ToggleRow
                      label="कुल रिपोर्ट्स व व्यूज़"
                      hint="Author पेज के स्टैट्स बॉक्स"
                      checked={visibility.showStats}
                      onToggle={() => setVisibility((p) => ({ ...p, showStats: !p.showStats }))}
                    />
                    <ToggleRow
                      label="पद / Designation"
                      hint="नाम के पास Role/पद बैज"
                      checked={visibility.showDesignation}
                      onToggle={() =>
                        setVisibility((p) => ({ ...p, showDesignation: !p.showDesignation }))
                      }
                    />
                  </div>
                )}
              </div>

              <div className="flex justify-end pt-1">
                <Button
                  type="submit"
                  disabled={saving}
                  className="bg-[#D71920] hover:bg-[#AE1218] text-white font-bold gap-2 px-6"
                >
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  प्रोफ़ाइल सेव करें
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        {/* Right Column: Collapsible Security & Saved Activity */}
        <div className="lg:col-span-5 space-y-5">
          {/* Security (Show/Hide toggle + Password visibility eye buttons) */}
          <Card className="border-zinc-200 dark:border-[#1F2D45] bg-white dark:bg-[#101A2C]">
            <button
              type="button"
              onClick={() => setShowSecuritySection((v) => !v)}
              className="w-full px-5 py-4 flex items-center justify-between text-left cursor-pointer"
            >
              <span className="text-sm font-extrabold text-zinc-900 dark:text-white flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-[#C8A45D]" />
                पासवर्ड बदलें / सुरक्षा (Security)
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-zinc-500">
                {showSecuritySection ? 'Hide' : 'Show'}
                {showSecuritySection ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </span>
            </button>
            {showSecuritySection && (
              <CardContent className="pt-0 pb-5 border-t border-zinc-100 dark:border-[#1F2D45]">
                <form onSubmit={handleChangePassword} className="space-y-3.5 pt-4">
                  <div className="space-y-1">
                    <label className="block text-[11px] font-bold uppercase text-zinc-500">
                      नया पासवर्ड (कम से कम 8 अक्षर)
                    </label>
                    <div className="relative">
                      <input
                        type={showNewPw ? 'text' : 'password'}
                        required
                        minLength={8}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full text-sm rounded-xl border border-zinc-200 dark:border-[#24344F] bg-transparent pl-3.5 pr-10 py-2 focus:outline-none focus:border-[#D71920]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPw((v) => !v)}
                        aria-label={showNewPw ? 'Hide password' : 'Show password'}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700 cursor-pointer"
                      >
                        {showNewPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="block text-[11px] font-bold uppercase text-zinc-500">
                      पासवर्ड दोबारा दर्ज करें
                    </label>
                    <div className="relative">
                      <input
                        type={showConfirmPw ? 'text' : 'password'}
                        required
                        minLength={8}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full text-sm rounded-xl border border-zinc-200 dark:border-[#24344F] bg-transparent pl-3.5 pr-10 py-2 focus:outline-none focus:border-[#D71920]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPw((v) => !v)}
                        aria-label={showConfirmPw ? 'Hide password' : 'Show password'}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700 cursor-pointer"
                      >
                        {showConfirmPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                  <Button
                    type="submit"
                    variant="outline"
                    disabled={updatingPassword}
                    className="w-full font-bold gap-2"
                  >
                    {updatingPassword && <Loader2 className="w-4 h-4 animate-spin" />}
                    पासवर्ड अपडेट करें
                  </Button>
                </form>
              </CardContent>
            )}
          </Card>

          {/* Saved Articles & Reels (Collapsible Show/Hide) */}
          <Card className="border-zinc-200 dark:border-[#1F2D45] bg-white dark:bg-[#101A2C]">
            <button
              type="button"
              onClick={() => setShowSavedSection((v) => !v)}
              className="w-full px-5 py-4 flex items-center justify-between text-left cursor-pointer"
            >
              <span className="text-sm font-extrabold text-zinc-900 dark:text-white flex items-center gap-2">
                <Bookmark className="w-4 h-4 text-[#D71920]" />
                अकाउंट बुकमार्क ({savedArticles.length} खबरें · {savedReelIds.length} रील्स)
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-zinc-500">
                {showSavedSection ? 'Hide' : 'Show'}
                {showSavedSection ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </span>
            </button>
            {showSavedSection && (
              <CardContent className="pt-4 pb-5 border-t border-zinc-100 dark:border-[#1F2D45] space-y-4">
                <div className="space-y-2">
                  <p className="text-[11px] font-black uppercase tracking-wider text-zinc-500 flex items-center gap-1.5">
                    <Newspaper className="w-3.5 h-3.5 text-[#0057FF]" />
                    सेव की गई खबरें ({savedArticles.length})
                  </p>
                  {savedArticles.length === 0 ? (
                    <p className="text-xs text-zinc-500">
                      किसी भी खबर पर बुकमार्क दबाने पर वह यहाँ दिखेगी।
                    </p>
                  ) : (
                    <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                      {savedArticles.map((art) => (
                        <div
                          key={art.id}
                          className="flex items-start justify-between gap-2 p-2.5 rounded-xl bg-zinc-50 dark:bg-[#0B1220] border border-zinc-100 dark:border-[#1F2D45]"
                        >
                          <Link href={art.href} className="min-w-0 flex-1">
                            {art.categoryName && (
                              <span className="text-[10px] font-bold text-[#0057FF] uppercase">
                                {art.categoryName}
                              </span>
                            )}
                            <p className="text-xs font-bold text-zinc-800 dark:text-zinc-200 line-clamp-2 hover:text-[#D71920] transition-colors">
                              {art.title}
                            </p>
                          </Link>
                          <button
                            type="button"
                            onClick={() => void handleRemoveArticleBookmark(art.id)}
                            className="p-1 text-zinc-400 hover:text-red-600 shrink-0 cursor-pointer"
                            title="Remove bookmark"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="space-y-2 pt-3 border-t border-zinc-100 dark:border-[#1F2D45]">
                  <p className="text-[11px] font-black uppercase tracking-wider text-zinc-500 flex items-center gap-1.5">
                    <Film className="w-3.5 h-3.5 text-[#D71920]" />
                    सेव की गई रील्स ({savedReelIds.length})
                  </p>
                  {savedReels.length > 0 ? (
                    <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                      {savedReels.map((reel) => (
                        <Link
                          key={reel.id}
                          href={`/reels?reel=${encodeURIComponent(reel.slug)}`}
                          className="flex items-center gap-2.5 p-2 rounded-xl bg-zinc-50 dark:bg-[#0B1220] border border-zinc-100 dark:border-[#1F2D45] hover:border-[#D71920]/40 transition-colors"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={
                              reel.thumbnail_url ||
                              'https://images.unsplash.com/photo-1585829365295-ab7cd400c167?auto=format&fit=crop&w=160&q=80'
                            }
                            alt={reel.title}
                            className="w-9 h-12 rounded-lg object-cover shrink-0 bg-zinc-800"
                          />
                          <p className="text-xs font-bold text-zinc-800 dark:text-zinc-200 line-clamp-2 flex-1">
                            {reel.title}
                          </p>
                        </Link>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-zinc-500">
                      अभी कोई रील सेव नहीं है।
                    </p>
                  )}
                  <Link href="/reels">
                    <Button size="sm" variant="outline" className="text-xs font-bold gap-1.5 mt-1">
                      <Film className="w-3.5 h-3.5 text-[#D71920]" /> रील्स देखें
                    </Button>
                  </Link>
                </div>
              </CardContent>
            )}
          </Card>
        </div>
      </div>

      {/* Team Member Personal Press ID Card Studio */}
      {isTeamMember && showPressCard && (
        <PressIdCardModal
          user={{
            id: initialUser.id,
            full_name: fullName || initialUser.fullName,
            email: initialUser.email,
            phone: phone || initialUser.phone,
            avatar_url: avatarUrl || initialUser.avatarUrl,
            is_active: initialUser.isActive,
            is_verified: initialUser.isVerified,
            role: initialUser.role
              ? { name: initialUser.role.name, slug: initialUser.role.slug }
              : null,
            created_at: initialUser.createdAt || undefined,
          }}
          onClose={() => setShowPressCard(false)}
        />
      )}
    </div>
  );
}
