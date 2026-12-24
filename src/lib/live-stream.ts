export interface LiveStreamConfig {
  enabled: boolean;
  title: string;
  youtubeUrl: string;
  videoId: string | null;
  description: string;
  updatedAt?: string;
}

export const DEFAULT_LIVE_STREAM: LiveStreamConfig = {
  enabled: false,
  title: '',
  youtubeUrl: '',
  videoId: null,
  description: '',
};

const YOUTUBE_ID_RE = /^[a-zA-Z0-9_-]{11}$/;

/**
 * Extracts a validated 11-character YouTube video ID from standard watch,
 * youtu.be, live, shorts, or embed URLs. Returns null for any non-YouTube input.
 */
export function extractYouTubeVideoId(raw: string): string | null {
  const input = raw.trim();
  if (!input) return null;
  if (YOUTUBE_ID_RE.test(input)) return input;

  let parsed: URL;
  try {
    parsed = new URL(/^https?:\/\//i.test(input) ? input : `https://${input}`);
  } catch {
    return null;
  }

  const host = parsed.hostname.replace(/^www\./i, '').toLowerCase();
  if (host === 'youtu.be') {
    const seg = parsed.pathname.split('/').filter(Boolean)[0] || '';
    return YOUTUBE_ID_RE.test(seg) ? seg : null;
  }

  if (
    host === 'youtube.com' ||
    host === 'm.youtube.com' ||
    host === 'youtube-nocookie.com'
  ) {
    const v = parsed.searchParams.get('v') || '';
    if (YOUTUBE_ID_RE.test(v)) return v;

    const parts = parsed.pathname.split('/').filter(Boolean);
    if (
      parts.length >= 2 &&
      ['live', 'embed', 'shorts', 'v'].includes(parts[0].toLowerCase()) &&
      YOUTUBE_ID_RE.test(parts[1])
    ) {
      return parts[1];
    }
  }

  return null;
}

export function normalizeLiveStreamConfig(raw: unknown): LiveStreamConfig {
  if (!raw) return DEFAULT_LIVE_STREAM;
  let obj: Record<string, unknown> | null = null;
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw) as unknown;
      if (parsed && typeof parsed === 'object') obj = parsed as Record<string, unknown>;
    } catch {
      return DEFAULT_LIVE_STREAM;
    }
  } else if (typeof raw === 'object') {
    obj = raw as Record<string, unknown>;
  }
  if (!obj) return DEFAULT_LIVE_STREAM;

  const youtubeUrl = typeof obj.youtubeUrl === 'string' ? obj.youtubeUrl.trim() : '';
  const videoId = extractYouTubeVideoId(youtubeUrl);
  return {
    enabled: Boolean(obj.enabled && videoId),
    title: typeof obj.title === 'string' ? obj.title.trim() : '',
    youtubeUrl,
    videoId,
    description: typeof obj.description === 'string' ? obj.description.trim() : '',
    updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : undefined,
  };
}
