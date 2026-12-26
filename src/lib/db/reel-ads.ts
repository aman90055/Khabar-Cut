import { createAdminClient } from '@/lib/supabase/admin';

export type ReelAdsMode = 'direct' | 'network' | 'both';

export interface ReelAdItem {
  id: string;
  title: string;
  sponsor: string;
  description: string;
  mediaUrl: string;
  mediaType: 'image' | 'video';
  ctaLabel: string;
  targetUrl: string;
  isActive: boolean;
  impressions: number;
  clicks: number;
  createdAt: string;
}

export interface ReelAdsConfig {
  enabled: boolean;
  frequency: number;
  mode: ReelAdsMode;
  adsenseSlot: string;
  ads: ReelAdItem[];
  updatedAt?: string;
}

export const REEL_ADS_GROUP = 'reel_ads';
export const REEL_ADS_KEY = 'config';

export const DEFAULT_REEL_ADS_CONFIG: ReelAdsConfig = {
  enabled: false,
  frequency: 3,
  mode: 'both',
  adsenseSlot: '',
  ads: [],
};

function sanitizeUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith('/')) {
    return trimmed;
  }
  return '';
}

export function normalizeReelAdsConfig(value: unknown): ReelAdsConfig {
  if (!value || typeof value !== 'object') {
    return { ...DEFAULT_REEL_ADS_CONFIG, ads: [] };
  }
  const obj = value as Record<string, unknown>;
  const rawFreq = Number(obj.frequency ?? 3);
  const frequency = Number.isFinite(rawFreq)
    ? Math.max(2, Math.min(10, Math.round(rawFreq)))
    : 3;

  const rawMode = String(obj.mode ?? 'both');
  const mode: ReelAdsMode =
    rawMode === 'direct' || rawMode === 'network' || rawMode === 'both'
      ? rawMode
      : 'both';

  const rawAds = Array.isArray(obj.ads) ? obj.ads : [];
  const ads: ReelAdItem[] = rawAds
    .map((entry): ReelAdItem | null => {
      if (!entry || typeof entry !== 'object') return null;
      const a = entry as Record<string, unknown>;
      const id = String(a.id || '').trim();
      const title = String(a.title || '').trim();
      const targetUrl = sanitizeUrl(a.targetUrl);
      if (!id || !title || !targetUrl) return null;
      return {
        id,
        title,
        sponsor: String(a.sponsor || 'Sponsored').trim().slice(0, 60),
        description: String(a.description || '').trim().slice(0, 200),
        mediaUrl: sanitizeUrl(a.mediaUrl),
        mediaType: a.mediaType === 'video' ? 'video' : 'image',
        ctaLabel: String(a.ctaLabel || 'और जानें').trim().slice(0, 32),
        targetUrl,
        isActive: a.isActive !== false,
        impressions: Math.max(0, Number(a.impressions || 0)),
        clicks: Math.max(0, Number(a.clicks || 0)),
        createdAt: String(a.createdAt || new Date().toISOString()),
      };
    })
    .filter((x): x is ReelAdItem => x !== null);

  return {
    enabled: Boolean(obj.enabled),
    frequency,
    mode,
    adsenseSlot: typeof obj.adsenseSlot === 'string' ? obj.adsenseSlot.trim().slice(0, 64) : '',
    ads,
    updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : undefined,
  };
}

export async function getReelAdsConfig(): Promise<ReelAdsConfig> {
  try {
    const supabase = createAdminClient();
    const { data, error } = await supabase
      .from('settings')
      .select('value')
      .eq('group', REEL_ADS_GROUP)
      .eq('key', REEL_ADS_KEY)
      .maybeSingle();

    if (error || !data) {
      return { ...DEFAULT_REEL_ADS_CONFIG, ads: [] };
    }
    return normalizeReelAdsConfig(data.value);
  } catch {
    return { ...DEFAULT_REEL_ADS_CONFIG, ads: [] };
  }
}

export async function saveReelAdsConfig(next: ReelAdsConfig): Promise<ReelAdsConfig> {
  const supabase = createAdminClient();
  const payload: ReelAdsConfig = {
    ...next,
    frequency: Math.max(2, Math.min(10, Math.round(next.frequency))),
    updatedAt: new Date().toISOString(),
  };

  const { error } = await supabase.from('settings').upsert(
    {
      group: REEL_ADS_GROUP,
      key: REEL_ADS_KEY,
      value: payload,
      updated_at: payload.updatedAt,
    },
    { onConflict: 'group,key' }
  );

  if (error) {
    throw new Error(error.message);
  }
  return payload;
}
