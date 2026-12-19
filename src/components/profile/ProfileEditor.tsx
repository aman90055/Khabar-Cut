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
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { PressIdCardModal } from '@/components/admin/press-id-card';
import { changePassword, signOut } from '@/features/auth/actions';
import type { AuthenticatedStaffUser } from '@/middleware/rbac';

interface ProfileEditorProps {
  initialUser: AuthenticatedStaffUser & {
    authorSlug?: string | null;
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

export function ProfileEditor({ initialUser, isAdminView = false }: ProfileEditorProps) {
  const router = useRouter();
  const [fullName, setFullName] = React.useState(initialUser.fullName || '');
  const [phone, setPhone] = React.useState(initialUser.phone || '');
  const [bio, setBio] = React.useState(initialUser.bio || '');
  const [avatarUrl, setAvatarUrl] = React.useState(initialUser.avatarUrl || '');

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

        if (dbItems.length > 0) {
          setSavedArticles(dbItems);
          return;
        }

        try {
          const localArticles = JSON.parse(
            localStorage.getItem('kc_saved_articles') || '{}'
          ) as Record<string, SavedBookmarkItem | undefined>;
          const list = Object.values(localArticles).filter(
            (v): v is SavedBookmarkItem => Boolean(v && v.id && v.title && v.href)
          );
          setSavedArticles(list);
        } catch {}
      })
      .catch(() => {});

    return () => {
      mounted = false;
      clearTimeout(t);
    };
  }, []);

  const handleRemoveArticleBookmark = async (articleId: string) => {
    setSavedArticles((prev) => prev.filter((a) => a.id !== articleId));
    try {
      const localMap = JSON.parse(localStorage.getItem('kc_saved_articles') || '{}');
      delete localMap[articleId];
      localStorage.setItem('kc_saved_articles', JSON.stringify(localMap));
    } catch {}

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
          bio: bio.trim() || null,
          avatarUrl: avatarUrl.trim() || null,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'प्रोफ़ाइल सेव करने में त्रुटि आई');
      }
      toast.success('आपकी प्रोफ़ाइल सफलतापूर्वक अपडेट हो गई!');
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

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Top Hero Card */}
      <Card className="border-zinc-200 dark:border-zinc-800 overflow-hidden bg-white dark:bg-zinc-950">
        <div className="h-24 bg-gradient-to-r from-[#071330] via-[#132550] to-[#D90429]" />
        <CardContent className="px-6 pb-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 -mt-10">
            <div className="flex items-end gap-4">
              <div className="relative group">
                <div className="w-24 h-24 rounded-2xl border-4 border-white dark:border-zinc-950 bg-gradient-to-br from-[#D90429] to-rose-600 text-white flex items-center justify-center text-2xl font-black overflow-hidden shadow-lg">
                  {avatarUrl ? (
                    <img
                      src={avatarUrl}
                      alt={fullName}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    initials
                  )}
                </div>
                <label className="absolute -bottom-2 -right-2 w-8 h-8 rounded-full bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 flex items-center justify-center shadow-md cursor-pointer hover:scale-105 transition">
                  {uploadingAvatar ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Camera className="w-4 h-4" />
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

              <div className="pt-2 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-xl sm:text-2xl font-black text-zinc-900 dark:text-white">
                    {fullName || 'खबर कट उपयोगकर्ता'}
                  </h1>
                  {initialUser.isVerified && (
                    <CheckCircle2 className="w-5 h-5 text-sky-500 shrink-0" />
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-red-50 dark:bg-red-950/40 text-[#D90429] font-bold">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    {initialUser.role?.name || 'Reader'}
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 font-semibold uppercase text-[10px]">
                    {initialUser.authProvider}
                  </span>
                  <span className="text-zinc-500 flex items-center gap-1">
                    <Mail className="w-3.5 h-3.5" /> {initialUser.email}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {isTeamMember && (
                <Button
                  size="sm"
                  onClick={() => setShowPressCard(true)}
                  className="gap-1.5 font-bold bg-[#D71920] hover:bg-[#AE1218] text-white"
                >
                  <CreditCard className="w-3.5 h-3.5" /> मेरा प्रेस ID कार्ड
                </Button>
              )}
              {isStaff && !isAdminView && (
                <Link href="/admin">
                  <Button size="sm" className="gap-1.5 font-bold bg-[#071330] text-white">
                    <LayoutDashboard className="w-3.5 h-3.5" /> एडमिन पैनल
                  </Button>
                </Link>
              )}
              {initialUser.authorSlug && (
                <Link href={`/authors/${initialUser.authorSlug}`}>
                  <Button size="sm" variant="outline" className="gap-1.5 font-bold">
                    <User className="w-3.5 h-3.5" /> लेखक पेज देखें
                  </Button>
                </Link>
              )}
              <Button
                size="sm"
                variant="outline"
                onClick={handleLogout}
                className="gap-1.5 font-bold text-red-600 border-red-200 hover:bg-red-50 dark:border-red-900/50"
              >
                <LogOut className="w-3.5 h-3.5" /> लॉग आउट
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Official Press ID Card Showcase (Team Members Only) */}
      {isTeamMember && (
        <div className="relative overflow-hidden rounded-2xl border border-[#C8A45D]/40 bg-gradient-to-r from-[#09111F] via-[#101A2C] to-[#1A2B4A] text-white shadow-xl">
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#D71920] via-[#C8A45D] to-[#D71920]" />
          <div className="p-5 sm:p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-5">
            <div className="flex items-center gap-4 min-w-0">
              <div className="relative shrink-0">
                <div className="w-16 h-20 rounded-xl p-[2px] bg-gradient-to-br from-[#C8A45D] to-[#DEC285] shadow-md">
                  <div className="w-full h-full rounded-[10px] overflow-hidden bg-[#101A2C]">
                    {avatarUrl ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={avatarUrl}
                        alt={fullName}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover object-top"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-xl font-black text-white">
                        {initials}
                      </div>
                    )}
                  </div>
                </div>
                {initialUser.isActive && (
                  <span className="absolute -bottom-1.5 -right-1.5 w-6 h-6 rounded-full bg-emerald-600 border-2 border-[#101A2C] flex items-center justify-center">
                    <BadgeCheck className="w-3.5 h-3.5 text-white" />
                  </span>
                )}
              </div>

              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2 py-0.5 rounded bg-[#D71920] text-[9px] font-black uppercase tracking-[0.18em]">
                    Official Press Card
                  </span>
                  <span className="px-2 py-0.5 rounded bg-white/10 text-[#DEC285] font-mono text-[10px] font-bold border border-[#C8A45D]/40">
                    {pressId}
                  </span>
                  <span
                    className={`text-[10px] font-extrabold uppercase tracking-wider ${
                      initialUser.isActive ? 'text-emerald-400' : 'text-red-400'
                    }`}
                  >
                    ● {initialUser.isActive ? 'Verified Active' : 'Suspended'}
                  </span>
                </div>
                <h2 className="text-lg sm:text-xl font-black tracking-tight truncate">
                  {fullName || 'Khabar Cut Representative'}
                </h2>
                <p className="text-xs text-slate-300">
                  <span className="font-bold text-[#DEC285]">
                    {initialUser.role?.name || 'Press Representative'}
                  </span>
                  <span className="mx-2 text-slate-500">•</span>
                  <span>Authorized Signatory: Aman Vishwakarma (Founder)</span>
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0 w-full md:w-auto">
              <button
                type="button"
                onClick={() => setShowPressCard(true)}
                className="flex-1 md:flex-none inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#D71920] hover:bg-[#AE1218] text-white text-xs font-extrabold transition-colors shadow-md cursor-pointer"
              >
                <CreditCard className="w-4 h-4" />
                ID कार्ड देखें / Print / PNG
              </button>
              <Link
                href={`/verify-press/${initialUser.id}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white text-xs font-bold transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5 text-[#DEC285]" />
                Verify
              </Link>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Edit Profile Details */}
        <Card className="lg:col-span-7 border-zinc-200 dark:border-zinc-800">
          <CardHeader className="border-b border-zinc-100 dark:border-zinc-800/80 pb-4">
            <CardTitle className="text-base font-bold flex items-center gap-2">
              <User className="w-4 h-4 text-[#D90429]" />
              प्रोफ़ाइल जानकारी संपादित करें (Profile Details)
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-5">
            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-bold uppercase tracking-wider text-zinc-500">
                  पूरा नाम (Full Name) *
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full text-sm rounded-xl border border-zinc-200 dark:border-zinc-800 bg-transparent px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#D90429]/30"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold uppercase tracking-wider text-zinc-500">
                    फ़ोन नंबर (Phone)
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-zinc-400 absolute left-3.5 top-3" />
                    <input
                      type="text"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+91 98XXXXXXXX"
                      className="w-full text-sm rounded-xl border border-zinc-200 dark:border-zinc-800 bg-transparent pl-10 pr-4 py-2.5 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold uppercase tracking-wider text-zinc-500">
                    अवतार इमेज URL (Optional)
                  </label>
                  <input
                    type="url"
                    value={avatarUrl}
                    onChange={(e) => setAvatarUrl(e.target.value)}
                    placeholder="https://..."
                    className="w-full text-sm rounded-xl border border-zinc-200 dark:border-zinc-800 bg-transparent px-4 py-2.5 focus:outline-none"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold uppercase tracking-wider text-zinc-500">
                  परिचय / बायो (Bio)
                </label>
                <textarea
                  rows={3}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="अपने बारे में या पत्रकारिता क्षेत्र के बारे में लिखें..."
                  className="w-full text-sm rounded-xl border border-zinc-200 dark:border-zinc-800 bg-transparent px-4 py-2.5 focus:outline-none"
                />
              </div>

              <div className="flex justify-end pt-2">
                <Button
                  type="submit"
                  disabled={saving}
                  className="bg-[#D90429] hover:bg-red-700 text-white font-bold gap-2"
                >
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  प्रोफ़ाइल सेव करें
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        {/* Security & Saved Activity Column */}
        <div className="lg:col-span-5 space-y-6">
          <Card className="border-zinc-200 dark:border-zinc-800">
            <CardHeader className="border-b border-zinc-100 dark:border-zinc-800/80 pb-4">
              <CardTitle className="text-base font-bold flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-amber-500" />
                पासवर्ड बदलें / सेट करें (Security)
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-5">
              <form onSubmit={handleChangePassword} className="space-y-3.5">
                <div className="space-y-1">
                  <label className="block text-[11px] font-bold uppercase text-zinc-500">
                    नया पासवर्ड (कम से कम 8 अक्षर)
                  </label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full text-sm rounded-xl border border-zinc-200 dark:border-zinc-800 bg-transparent px-3.5 py-2 focus:outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[11px] font-bold uppercase text-zinc-500">
                    पासवर्ड दोबारा दर्ज करें
                  </label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full text-sm rounded-xl border border-zinc-200 dark:border-zinc-800 bg-transparent px-3.5 py-2 focus:outline-none"
                  />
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
          </Card>

          <Card className="border-zinc-200 dark:border-zinc-800">
            <CardHeader className="border-b border-zinc-100 dark:border-zinc-800/80 pb-3">
              <CardTitle className="text-sm font-bold flex items-center gap-2">
                <Newspaper className="w-4 h-4 text-[#0057FF]" />
                सेव की गई खबरें ({savedArticles.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-4 space-y-2.5">
              {savedArticles.length === 0 ? (
                <p className="text-xs text-zinc-500">
                  किसी भी खबर पर &ldquo;बुकमार्क&rdquo; दबाने पर वह यहाँ सुरक्षित दिखेगी।
                </p>
              ) : (
                <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                  {savedArticles.map((art) => (
                    <div
                      key={art.id}
                      className="flex items-start justify-between gap-2 p-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-100 dark:border-zinc-800"
                    >
                      <Link href={art.href} className="min-w-0 flex-1">
                        {art.categoryName && (
                          <span className="text-[10px] font-bold text-[#0057FF] uppercase">
                            {art.categoryName}
                          </span>
                        )}
                        <p className="text-xs font-bold text-zinc-800 dark:text-zinc-200 line-clamp-2 hover:text-[#D90429] transition-colors">
                          {art.title}
                        </p>
                      </Link>
                      <button
                        type="button"
                        onClick={() => void handleRemoveArticleBookmark(art.id)}
                        className="p-1 text-zinc-400 hover:text-red-600 shrink-0"
                        title="Remove bookmark"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="border-zinc-200 dark:border-zinc-800">
            <CardHeader className="border-b border-zinc-100 dark:border-zinc-800/80 pb-3">
              <CardTitle className="text-sm font-bold flex items-center gap-2">
                <Bookmark className="w-4 h-4 text-[#D90429]" />
                सेव की गई रील्स ({savedReelIds.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-4 space-y-3">
              {savedReels.length > 0 ? (
                <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                  {savedReels.map((reel) => (
                    <Link
                      key={reel.id}
                      href={`/reels?reel=${encodeURIComponent(reel.slug)}`}
                      className="flex items-center gap-2.5 p-2 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-100 dark:border-zinc-800 hover:border-[#D90429]/40 transition-colors"
                    >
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
                  {savedReelIds.length > 0
                    ? `आपने ${savedReelIds.length} रील्स बुकमार्क में सेव की हैं।`
                    : 'अभी आपने कोई रील सेव नहीं की है।'}
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                <Link href="/reels">
                  <Button size="sm" variant="outline" className="text-xs font-bold gap-1.5">
                    <Film className="w-3.5 h-3.5 text-[#D90429]" /> रील्स देखें
                  </Button>
                </Link>
                {savedReelIds[0] && (
                  <Link href={`/reels?reel=${encodeURIComponent(savedReelIds[0])}`}>
                    <Button size="sm" className="text-xs font-bold bg-[#D90429] text-white">
                      सेव रील खोलें
                    </Button>
                  </Link>
                )}
              </div>
            </CardContent>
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
