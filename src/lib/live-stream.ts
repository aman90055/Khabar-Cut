export type LiveStreamSourceType = 'youtube' | 'mp4' | 'hls' | 'none';

export interface LiveStreamConfig {
  enabled: boolean;
  title: string;
  youtubeUrl: string;
  directStreamUrl: string;
  sourceType: LiveStreamSourceType;
  videoId: string | null;
  description: string;
  categoryLabel: string;
  hostName: string;
  pinnedAnnouncement: string;
  scheduledAt: string | null;
  chatEnabled: boolean;
  reactionsEnabled: boolean;
  updatedAt?: string;
}

export const DEFAULT_LIVE_STREAM: LiveStreamConfig = {
  enabled: false,
  title: '',
  youtubeUrl: '',
  directStreamUrl: '',
  sourceType: 'none',
  videoId: null,
  description: '',
  categoryLabel: 'लाइव न्यूज़',
  hostName: 'Khabar Cut न्यूज़ डेस्क',
  pinnedAnnouncement: '',
  scheduledAt: null,
  chatEnabled: true,
  reactionsEnabled: true,
};

export const LIVE_REACTION_KEYS = [
  'love',
  'fire',
  'clap',
  'wow',
  'sad',
  'support',
] as const;

export type LiveReactionKey = (typeof LIVE_REACTION_KEYS)[number];

export const LIVE_REACTIONS_META: Array<{
  key: LiveReactionKey;
  emoji: string;
  label: string;
  accent: string;
}> = [
  { key: 'love', emoji: '❤️', label: 'प्यार', accent: '#E11D48' },
  { key: 'fire', emoji: '🔥', label: 'दमदार', accent: '#EA580C' },
  { key: 'clap', emoji: '👏', label: 'शानदार', accent: '#D97706' },
  { key: 'wow', emoji: '😮', label: 'हैरान', accent: '#2563EB' },
  { key: 'sad', emoji: '😢', label: 'दुखद', accent: '#475569' },
  { key: 'support', emoji: '🙏', label: 'समर्थन', accent: '#D71920' },
];

export type LiveReactionCounts = Record<LiveReactionKey, number>;

export function createEmptyLiveReactionCounts(): LiveReactionCounts {
  return {
    love: 0,
    fire: 0,
    clap: 0,
    wow: 0,
    sad: 0,
    support: 0,
  };
}

export interface LiveChatMessageItem {
  id: string;
  authorName: string;
  authorRole: string | null;
  isStaff: boolean;
  body: string;
  isPinned: boolean;
  createdAt: string;
}

export interface LivePollOption {
  id: string;
  label: string;
  votes: number;
}

export interface LivePollSnapshot {
  id: string;
  question: string;
  isActive: boolean;
  options: LivePollOption[];
  totalVotes: number;
  userVotedOptionId: string | null;
  createdAt: string;
  endsAt: string | null;
}

export interface LiveHubState {
  reactions: LiveReactionCounts;
  messages: LiveChatMessageItem[];
  activePoll: LivePollSnapshot | null;
}

export const LIVE_REALTIME_CHANNEL = 'khabarcut-live-primary';
export const PRIMARY_STREAM_KEY = 'primary';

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

export function detectDirectStreamType(raw: string): 'mp4' | 'hls' | null {
  const input = raw.trim();
  if (!input) return null;
  let parsed: URL;
  try {
    parsed = new URL(input);
  } catch {
    return null;
  }
  if (!['https:', 'http:'].includes(parsed.protocol)) return null;
  const path = parsed.pathname.toLowerCase();
  if (path.endsWith('.m3u8')) return 'hls';
  if (path.endsWith('.mp4') || path.endsWith('.webm') || path.endsWith('.mov')) {
    return 'mp4';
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
  const directStreamUrl =
    typeof obj.directStreamUrl === 'string' ? obj.directStreamUrl.trim() : '';

  const videoId = extractYouTubeVideoId(youtubeUrl);
  const directType = detectDirectStreamType(directStreamUrl);

  let sourceType: LiveStreamSourceType = 'none';
  if (videoId) {
    sourceType = 'youtube';
  } else if (directType) {
    sourceType = directType;
  }

  const scheduledRaw = typeof obj.scheduledAt === 'string' ? obj.scheduledAt.trim() : '';
  const scheduledAt =
    scheduledRaw && Number.isFinite(Date.parse(scheduledRaw)) ? scheduledRaw : null;

  return {
    enabled: Boolean(obj.enabled && sourceType !== 'none'),
    title: typeof obj.title === 'string' ? obj.title.trim() : '',
    youtubeUrl,
    directStreamUrl,
    sourceType,
    videoId,
    description: typeof obj.description === 'string' ? obj.description.trim() : '',
    categoryLabel:
      typeof obj.categoryLabel === 'string' && obj.categoryLabel.trim()
        ? obj.categoryLabel.trim()
        : 'लाइव न्यूज़',
    hostName:
      typeof obj.hostName === 'string' && obj.hostName.trim()
        ? obj.hostName.trim()
        : 'Khabar Cut न्यूज़ डेस्क',
    pinnedAnnouncement:
      typeof obj.pinnedAnnouncement === 'string' ? obj.pinnedAnnouncement.trim() : '',
    scheduledAt,
    chatEnabled: obj.chatEnabled === undefined ? true : Boolean(obj.chatEnabled),
    reactionsEnabled:
      obj.reactionsEnabled === undefined ? true : Boolean(obj.reactionsEnabled),
    updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : undefined,
  };
}

export function formatLiveRelativeTime(iso: string): string {
  const ts = new Date(iso).getTime();
  if (!Number.isFinite(ts)) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 45) return 'अभी';
  const min = Math.floor(diffSec / 60);
  if (min < 60) return `${min} मि.`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr} घं.`;
  return new Date(ts).toLocaleDateString('hi-IN', { day: 'numeric', month: 'short' });
}
