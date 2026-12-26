import crypto from 'crypto';
import { createAdminClient } from '@/lib/supabase/admin';
import {
  COMMENT_REACTION_KEYS,
  createEmptyReactionsCounts,
  createEmptyReactionsSnapshot,
  type CommentReactionKey,
  type CommentReactionsSnapshot,
} from '@/lib/comment-reactions';

export type CommentReactionScope = 'article' | 'reel';

const GROUP_BY_SCOPE: Record<CommentReactionScope, string> = {
  article: 'comment_reactions',
  reel: 'reel_comment_reactions',
};

const MAX_VOTERS_PER_REACTION = 1000;

interface StoredCommentReactionEntry {
  counts: Record<CommentReactionKey, number>;
  voters: Partial<Record<CommentReactionKey, string[]>>;
}

type StoredScopeMap = Record<string, StoredCommentReactionEntry>;

function hashVisitorToken(rawVisitorId: string): string {
  return crypto.createHash('sha256').update(rawVisitorId).digest('hex').slice(0, 12);
}

function normalizeEntry(raw: unknown): StoredCommentReactionEntry {
  const counts = createEmptyReactionsCounts();
  const voters: Partial<Record<CommentReactionKey, string[]>> = {};

  if (raw && typeof raw === 'object') {
    const obj = raw as {
      counts?: Record<string, unknown>;
      voters?: Record<string, unknown>;
    };
    for (const key of COMMENT_REACTION_KEYS) {
      const c = Number(obj.counts?.[key] ?? 0);
      counts[key] = Number.isFinite(c) && c > 0 ? Math.floor(c) : 0;
      const list = obj.voters?.[key];
      if (Array.isArray(list)) {
        voters[key] = list
          .filter((v): v is string => typeof v === 'string' && v.length > 0)
          .slice(-MAX_VOTERS_PER_REACTION);
      } else {
        voters[key] = [];
      }
    }
  } else {
    for (const key of COMMENT_REACTION_KEYS) {
      voters[key] = [];
    }
  }

  return { counts, voters };
}

function buildSnapshot(
  entry: StoredCommentReactionEntry | undefined,
  voterToken: string | null
): CommentReactionsSnapshot {
  if (!entry) return createEmptyReactionsSnapshot();
  const counts = createEmptyReactionsCounts();
  const userReactions: CommentReactionKey[] = [];
  let total = 0;

  for (const key of COMMENT_REACTION_KEYS) {
    const val = Math.max(0, Number(entry.counts[key] ?? 0));
    counts[key] = val;
    total += val;
    if (voterToken && entry.voters[key]?.includes(voterToken)) {
      userReactions.push(key);
    }
  }

  return { counts, userReactions, total };
}

async function loadScopeRow(scope: CommentReactionScope, parentId: string): Promise<{
  rowId: string | null;
  map: StoredScopeMap;
}> {
  const supabase = createAdminClient();
  const { data } = await supabase
    .from('settings')
    .select('id, value')
    .eq('group', GROUP_BY_SCOPE[scope])
    .eq('key', parentId)
    .maybeSingle();

  const rawItems = (data?.value as { comments?: unknown } | null)?.comments;
  const map: StoredScopeMap = {};
  if (rawItems && typeof rawItems === 'object' && !Array.isArray(rawItems)) {
    for (const [commentId, entry] of Object.entries(rawItems as Record<string, unknown>)) {
      map[commentId] = normalizeEntry(entry);
    }
  }

  return { rowId: data?.id ?? null, map };
}

/**
 * Loads reaction snapshots for ALL comments belonging to an article or reel in 1 query.
 */
export async function getCommentReactionsMap(
  scope: CommentReactionScope,
  parentId: string,
  rawVisitorId?: string | null
): Promise<Record<string, CommentReactionsSnapshot>> {
  const { map } = await loadScopeRow(scope, parentId);
  const token = rawVisitorId?.trim() ? hashVisitorToken(rawVisitorId.trim()) : null;
  const result: Record<string, CommentReactionsSnapshot> = {};
  for (const [commentId, entry] of Object.entries(map)) {
    result[commentId] = buildSnapshot(entry, token);
  }
  return result;
}

/**
 * Toggles a reaction for a comment and persists it in Supabase `settings` JSONB.
 */
export async function toggleCommentReaction(params: {
  scope: CommentReactionScope;
  parentId: string;
  commentId: string;
  reaction: CommentReactionKey;
  visitorId: string;
}): Promise<CommentReactionsSnapshot> {
  const { scope, parentId, commentId, reaction, visitorId } = params;
  const token = hashVisitorToken(visitorId.trim());
  const supabase = createAdminClient();
  const { rowId, map } = await loadScopeRow(scope, parentId);

  const entry = normalizeEntry(map[commentId]);
  const votersList = entry.voters[reaction] ? [...entry.voters[reaction]!] : [];
  const existingIdx = votersList.indexOf(token);

  if (existingIdx >= 0) {
    votersList.splice(existingIdx, 1);
    entry.counts[reaction] = Math.max(0, (entry.counts[reaction] ?? 0) - 1);
  } else {
    votersList.push(token);
    entry.counts[reaction] = (entry.counts[reaction] ?? 0) + 1;
  }
  entry.voters[reaction] = votersList.slice(-MAX_VOTERS_PER_REACTION);
  map[commentId] = entry;

  const now = new Date().toISOString();
  if (rowId) {
    const { error } = await supabase
      .from('settings')
      .update({ value: { comments: map }, updated_at: now })
      .eq('id', rowId);
    if (error) {
      throw new Error(error.message);
    }
  } else {
    const { error } = await supabase.from('settings').insert({
      group: GROUP_BY_SCOPE[scope],
      key: parentId,
      value: { comments: map },
      updated_at: now,
    });
    if (error) {
      throw new Error(error.message);
    }
  }

  return buildSnapshot(entry, token);
}
