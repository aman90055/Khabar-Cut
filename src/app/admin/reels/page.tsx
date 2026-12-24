import Link from 'next/link';
import {
  Plus,
  Film,
  Eye,
  Heart,
  Star,
  Edit2,
  Trash2,
  ExternalLink,
  CheckCircle2,
  Share2,
} from 'lucide-react';
import { createAdminClient } from '@/lib/supabase/admin';
import {
  deleteReel,
  publishReel,
  toggleReelFeatured,
} from '@/features/videos/actions';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { formatCompactCount, formatDuration } from '@/lib/reels-utils';
import { AdminPageHeader } from '@/components/admin/ui';

export const dynamic = 'force-dynamic';

interface AdminReelsPageProps {
  searchParams: Promise<{ status?: string }>;
}

export default async function AdminReelsPage({ searchParams }: AdminReelsPageProps) {
  const { status: statusFilter } = await searchParams;
  const supabase = createAdminClient();

  let query = supabase
    .from('videos')
    .select(
      `
      id, title, slug, thumbnail_url, video_url, duration, status,
      view_count, likes_count, shares_count, is_featured, aspect_ratio, sort_order, created_at,
      category:categories!category_id(name, slug),
      article:articles!article_id(id, title, slug)
    `
    )
    .is('deleted_at', null)
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: false })
    .limit(60);

  if (statusFilter && ['PUBLISHED', 'DRAFT', 'PROCESSING', 'ARCHIVED'].includes(statusFilter)) {
    query = query.eq('status', statusFilter);
  }

  const { data: rows } = await query;
  interface ReelRow {
    id: string;
    title: string;
    slug: string;
    thumbnail_url?: string | null;
    video_url?: string | null;
    duration?: number | null;
    status: string;
    view_count?: number | null;
    likes_count?: number | null;
    shares_count?: number | null;
    is_featured?: boolean | null;
    aspect_ratio?: string | null;
    sort_order?: number | null;
    created_at?: string | null;
    category?: { name?: string; slug?: string } | Array<{ name?: string; slug?: string }> | null;
    article?: { id?: string; title?: string; slug?: string } | Array<{ id?: string; title?: string; slug?: string }> | null;
  }
  const reels = (rows || []) as ReelRow[];

  const totalViews = reels.reduce((acc, r) => acc + Number(r.view_count || 0), 0);
  const totalLikes = reels.reduce((acc, r) => acc + Number(r.likes_count || 0), 0);
  const publishedCount = reels.filter((r) => r.status === 'PUBLISHED').length;
  const featuredCount = reels.filter((r) => r.is_featured).length;

  async function handlePublishAction(formData: FormData) {
    'use server';
    const id = formData.get('id') as string;
    if (id) await publishReel(id);
  }

  async function handleToggleFeaturedAction(formData: FormData) {
    'use server';
    const id = formData.get('id') as string;
    const nextVal = formData.get('next') === 'true';
    if (id) await toggleReelFeatured(id, nextVal);
  }

  async function handleDeleteAction(formData: FormData) {
    'use server';
    const id = formData.get('id') as string;
    if (id) await deleteReel(id);
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <AdminPageHeader
        kicker="Short Video Studio"
        title="Reels Studio (वर्टिकल न्यूज़ रील्स)"
        description="9:16 शॉर्ट न्यूज़ रील्स, डायरेक्ट MP4 अपलोड, लिंक्ड आर्टिकल CTA और पब्लिक फीड कंट्रोल।"
        badge={`${reels.length} Reels`}
        actions={
          <>
            <Link
              href="/reels"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl bg-white hover:border-[#D71920] hover:text-[#D71920] border border-slate-200 text-[#171A21] shadow-sm text-xs font-bold px-3.5 py-2.5 transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5 text-[#D71920]" /> पब्लिक रील्स देखें
            </Link>
            <Link
              href="/admin/reels/new"
              className="inline-flex items-center gap-2 rounded-xl bg-[#D71920] hover:bg-[#AE1218] text-white text-xs font-extrabold px-4 py-2.5 shadow-md transition-colors"
            >
              <Plus className="w-4 h-4" /> नई रील अपलोड करें
            </Link>
          </>
        }
      />

      {/* KPI Bar */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <Card className="border-zinc-200 dark:border-zinc-800">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold uppercase text-zinc-500">कुल रील्स</p>
              <p className="text-2xl font-black text-zinc-900 dark:text-white">{reels.length}</p>
              <p className="text-[11px] text-emerald-600 font-semibold">{publishedCount} लाइव</p>
            </div>
            <Film className="w-8 h-8 text-[#D90429]/80" />
          </CardContent>
        </Card>

        <Card className="border-zinc-200 dark:border-zinc-800">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold uppercase text-zinc-500">कुल व्यूज़</p>
              <p className="text-2xl font-black text-zinc-900 dark:text-white">
                {formatCompactCount(totalViews)}
              </p>
              <p className="text-[11px] text-zinc-500">लाइव प्लेबैक काउंट</p>
            </div>
            <Eye className="w-8 h-8 text-sky-500/80" />
          </CardContent>
        </Card>

        <Card className="border-zinc-200 dark:border-zinc-800">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold uppercase text-zinc-500">कुल लाइक्स</p>
              <p className="text-2xl font-black text-zinc-900 dark:text-white">
                {formatCompactCount(totalLikes)}
              </p>
              <p className="text-[11px] text-rose-500 font-semibold">ऑडियंस एंगेजमेंट</p>
            </div>
            <Heart className="w-8 h-8 text-rose-500/80" />
          </CardContent>
        </Card>

        <Card className="border-zinc-200 dark:border-zinc-800">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold uppercase text-zinc-500">होमपेज फ़ीचर्ड</p>
              <p className="text-2xl font-black text-zinc-900 dark:text-white">{featuredCount}</p>
              <p className="text-[11px] text-amber-600 font-semibold">टॉप शेल्फ में सक्रिय</p>
            </div>
            <Star className="w-8 h-8 text-amber-500/80" />
          </CardContent>
        </Card>
      </div>

      {/* Status Filter Pills */}
      <div className="flex flex-wrap items-center gap-2">
        {[
          { key: 'ALL', label: 'सभी (All)', href: '/admin/reels' },
          { key: 'PUBLISHED', label: 'लाइव (Published)', href: '/admin/reels?status=PUBLISHED' },
          { key: 'DRAFT', label: 'ड्राफ्ट (Draft)', href: '/admin/reels?status=DRAFT' },
          { key: 'ARCHIVED', label: 'आर्काइव्ड', href: '/admin/reels?status=ARCHIVED' },
        ].map((tab) => {
          const active = (!statusFilter && tab.key === 'ALL') || statusFilter === tab.key;
          return (
            <Link
              key={tab.key}
              href={tab.href}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors border ${
                active
                  ? 'bg-[#D90429] text-white border-[#D90429]'
                  : 'bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50'
              }`}
            >
              {tab.label}
            </Link>
          );
        })}
      </div>

      {/* Vertical 9:16 Admin Grid */}
      {reels.length === 0 ? (
        <Card className="border-dashed border-zinc-300 dark:border-zinc-800">
          <CardContent className="py-16 flex flex-col items-center justify-center text-center">
            <Film className="w-12 h-12 text-zinc-400 mb-3" />
            <h3 className="text-base font-bold text-zinc-800 dark:text-zinc-200">
              कोई रील नहीं मिली
            </h3>
            <p className="text-xs text-zinc-500 mt-1 mb-4">
              शुरुआत करने के लिए अपनी पहली 9:16 न्यूज़ रील अपलोड करें।
            </p>
            <Link href="/admin/reels/new">
              <Button size="sm" className="bg-[#D90429] hover:bg-red-700 text-white font-bold">
                + पहली रील जोड़ें
              </Button>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {reels.map((reel) => {
            const catName = Array.isArray(reel.category)
              ? reel.category[0]?.name
              : reel.category?.name;
            const linkedArt = Array.isArray(reel.article)
              ? reel.article[0]
              : reel.article;

            return (
              <Card
                key={reel.id}
                className="overflow-hidden border-zinc-200 dark:border-zinc-800 flex flex-col bg-white dark:bg-zinc-900"
              >
                <div className="relative aspect-[9/16] max-h-[340px] w-full bg-zinc-950 overflow-hidden group">
                  <img
                    src={
                      reel.thumbnail_url ||
                      'https://images.unsplash.com/photo-1585829365295-ab7cd400c167?auto=format&fit=crop&w=600&q=80'
                    }
                    alt={reel.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-black/40" />

                  <div className="absolute top-2.5 inset-x-2.5 flex items-center justify-between gap-1">
                    <Badge
                      className={`text-[10px] font-black border-0 ${
                        reel.status === 'PUBLISHED'
                          ? 'bg-emerald-600 text-white'
                          : 'bg-amber-500 text-white'
                      }`}
                    >
                      {reel.status}
                    </Badge>
                    <span className="px-2 py-0.5 rounded bg-black/70 text-[10px] font-bold text-white">
                      {formatDuration(reel.duration)} · {reel.aspect_ratio || '9:16'}
                    </span>
                  </div>

                  <div className="absolute bottom-3 inset-x-3 space-y-1.5">
                    {catName && (
                      <span className="inline-block px-2 py-0.5 rounded bg-[#D90429] text-white text-[10px] font-black">
                        {catName}
                      </span>
                    )}
                    <h3 className="text-sm font-extrabold text-white line-clamp-2 leading-snug">
                      {reel.title}
                    </h3>
                    <div className="flex items-center gap-3 text-[11px] text-slate-300 font-semibold">
                      <span className="flex items-center gap-1">
                        <Eye className="w-3 h-3" /> {formatCompactCount(reel.view_count)}
                      </span>
                      <span className="flex items-center gap-1">
                        <Heart className="w-3 h-3 text-rose-400" />{' '}
                        {formatCompactCount(reel.likes_count)}
                      </span>
                      <span className="flex items-center gap-1">
                        <Share2 className="w-3 h-3 text-sky-400" />{' '}
                        {formatCompactCount(reel.shares_count)}
                      </span>
                    </div>
                  </div>
                </div>

                <CardContent className="p-3.5 space-y-3 flex-1 flex flex-col justify-between">
                  {linkedArt?.title ? (
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400 line-clamp-1">
                      आर्टिकल: <span className="font-semibold text-zinc-700 dark:text-zinc-200">{linkedArt.title}</span>
                    </p>
                  ) : (
                    <p className="text-[11px] text-zinc-400">सीधा रील (कोई आर्टिकल लिंक नहीं)</p>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-zinc-100 dark:border-zinc-800">
                    <div className="flex items-center gap-1">
                      <Link href={`/admin/reels/edit/${reel.id}`}>
                        <Button size="sm" variant="outline" className="h-8 px-2.5 text-xs gap-1 font-bold">
                          <Edit2 className="w-3 h-3" /> Edit
                        </Button>
                      </Link>
                      <Link href={`/reels?reel=${encodeURIComponent(reel.slug)}`} target="_blank">
                        <Button size="sm" variant="ghost" className="h-8 w-8 p-0" title="View live reel">
                          <ExternalLink className="w-3.5 h-3.5" />
                        </Button>
                      </Link>
                    </div>

                    <div className="flex items-center gap-1">
                      <form action={handleToggleFeaturedAction}>
                        <input type="hidden" name="id" value={reel.id} />
                        <input type="hidden" name="next" value={reel.is_featured ? 'false' : 'true'} />
                        <Button
                          size="sm"
                          variant="ghost"
                          type="submit"
                          title={reel.is_featured ? 'Remove from homepage' : 'Feature on homepage'}
                          className={`h-8 w-8 p-0 ${
                            reel.is_featured ? 'text-amber-500' : 'text-zinc-400'
                          }`}
                        >
                          <Star className={`w-4 h-4 ${reel.is_featured ? 'fill-amber-500' : ''}`} />
                        </Button>
                      </form>

                      {reel.status !== 'PUBLISHED' && (
                        <form action={handlePublishAction}>
                          <input type="hidden" name="id" value={reel.id} />
                          <Button
                            size="sm"
                            variant="ghost"
                            type="submit"
                            title="Publish Reel"
                            className="h-8 w-8 p-0 text-emerald-600"
                          >
                            <CheckCircle2 className="w-4 h-4" />
                          </Button>
                        </form>
                      )}

                      <form action={handleDeleteAction}>
                        <input type="hidden" name="id" value={reel.id} />
                        <Button
                          size="sm"
                          variant="ghost"
                          type="submit"
                          title="Delete Reel"
                          className="h-8 w-8 p-0 text-zinc-400 hover:text-red-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </form>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
