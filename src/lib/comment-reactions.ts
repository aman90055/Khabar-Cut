export type CommentReactionKey = 'like' | 'love' | 'fire' | 'clap' | 'wow' | 'sad';

export const COMMENT_REACTION_KEYS: CommentReactionKey[] = [
  'like',
  'love',
  'fire',
  'clap',
  'wow',
  'sad',
];

export const COMMENT_EMOJI_PICKER_META: Array<{
  key: Exclude<CommentReactionKey, 'like'>;
  emoji: string;
  label: string;
}> = [
  { key: 'love', emoji: '❤️', label: 'पसंद' },
  { key: 'fire', emoji: '🔥', label: 'ज़बरदस्त' },
  { key: 'clap', emoji: '👏', label: 'सराहनीय' },
  { key: 'wow', emoji: '😮', label: 'हैरान' },
  { key: 'sad', emoji: '😢', label: 'दुखद' },
];

export const COMMENT_REACTION_EMOJI_MAP: Record<CommentReactionKey, string> = {
  like: '👍',
  love: '❤️',
  fire: '🔥',
  clap: '👏',
  wow: '😮',
  sad: '😢',
};

export const COMMENT_REACTION_LABEL_MAP: Record<CommentReactionKey, string> = {
  like: 'लाइक',
  love: 'पसंद',
  fire: 'ज़बरदस्त',
  clap: 'सराहनीय',
  wow: 'हैरान',
  sad: 'दुखद',
};

export interface CommentReactionsSnapshot {
  counts: Record<CommentReactionKey, number>;
  userReactions: CommentReactionKey[];
  total: number;
}

export function createEmptyReactionsCounts(): Record<CommentReactionKey, number> {
  return {
    like: 0,
    love: 0,
    fire: 0,
    clap: 0,
    wow: 0,
    sad: 0,
  };
}

export function createEmptyReactionsSnapshot(): CommentReactionsSnapshot {
  return {
    counts: createEmptyReactionsCounts(),
    userReactions: [],
    total: 0,
  };
}

export function isValidCommentReactionKey(value: unknown): value is CommentReactionKey {
  return typeof value === 'string' && (COMMENT_REACTION_KEYS as string[]).includes(value);
}

/**
 * Optimistically toggles a single reaction on a CommentReactionsSnapshot.
 * Keeps counts real (never below 0) and updates total accurately.
 */
export function toggleReactionSnapshot(
  current: CommentReactionsSnapshot | undefined,
  reaction: CommentReactionKey
): CommentReactionsSnapshot {
  const base = current ?? createEmptyReactionsSnapshot();
  const nextCounts: Record<CommentReactionKey, number> = {
    like: Number(base.counts?.like ?? 0),
    love: Number(base.counts?.love ?? 0),
    fire: Number(base.counts?.fire ?? 0),
    clap: Number(base.counts?.clap ?? 0),
    wow: Number(base.counts?.wow ?? 0),
    sad: Number(base.counts?.sad ?? 0),
  };
  const already = base.userReactions.includes(reaction);
  const nextUserReactions = already
    ? base.userReactions.filter((r) => r !== reaction)
    : [...base.userReactions, reaction];

  nextCounts[reaction] = Math.max(0, nextCounts[reaction] + (already ? -1 : 1));

  const total = COMMENT_REACTION_KEYS.reduce((sum, key) => sum + nextCounts[key], 0);
  return {
    counts: nextCounts,
    userReactions: nextUserReactions,
    total,
  };
}

/**
 * Returns the persistent anonymous visitor session ID shared across Khabar Cut.
 */
export function getOrCreateCommentVisitorId(): string {
  if (typeof window === 'undefined') return '';
  try {
    let sid =
      localStorage.getItem('kc_visitor_sid') ||
      sessionStorage.getItem('kc_session_id') ||
      '';
    if (!sid) {
      sid = `kc_${Math.random().toString(36).slice(2, 10)}_${Date.now().toString(36)}`;
    }
    localStorage.setItem('kc_visitor_sid', sid);
    return sid;
  } catch {
    return '';
  }
}
