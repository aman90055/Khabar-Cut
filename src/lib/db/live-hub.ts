import crypto from 'crypto';
import { createAdminClient } from '@/lib/supabase/admin';
import {
  LIVE_REACTION_KEYS,
  PRIMARY_STREAM_KEY,
  createEmptyLiveReactionCounts,
  type LiveChatMessageItem,
  type LiveHubState,
  type LivePollSnapshot,
  type LiveReactionCounts,
  type LiveReactionKey,
} from '@/lib/live-stream';

export function hashLiveVisitor(rawId: string): string {
  return crypto.createHash('sha256').update(`kc-live:${rawId}`).digest('hex').slice(0, 20);
}

export async function getLiveReactionCounts(
  streamKey = PRIMARY_STREAM_KEY
): Promise<LiveReactionCounts> {
  const counts = createEmptyLiveReactionCounts();
  try {
    const supabase = createAdminClient();
    const { data } = await supabase
      .from('live_reaction_counts')
      .select('reaction_key, count')
      .eq('stream_key', streamKey);

    for (const row of data || []) {
      const k = String(row.reaction_key) as LiveReactionKey;
      if ((LIVE_REACTION_KEYS as readonly string[]).includes(k)) {
        counts[k] = Math.max(0, Number(row.count ?? 0));
      }
    }
  } catch {
    // Graceful empty fallback if DB temporarily unavailable
  }
  return counts;
}

export async function getLiveChatMessages(
  streamKey = PRIMARY_STREAM_KEY,
  limit = 60
): Promise<LiveChatMessageItem[]> {
  try {
    const supabase = createAdminClient();
    const { data } = await supabase
      .from('live_chat_messages')
      .select('id, author_name, author_role, is_staff, body, is_pinned, created_at')
      .eq('stream_key', streamKey)
      .eq('is_deleted', false)
      .order('created_at', { ascending: false })
      .limit(Math.min(120, Math.max(10, limit)));

    return (data || [])
      .map((row) => ({
        id: String(row.id),
        authorName: String(row.author_name || 'दर्शक'),
        authorRole: row.author_role ? String(row.author_role) : null,
        isStaff: Boolean(row.is_staff),
        body: String(row.body || ''),
        isPinned: Boolean(row.is_pinned),
        createdAt: String(row.created_at),
      }))
      .reverse();
  } catch {
    return [];
  }
}

export async function getActiveLivePoll(
  streamKey = PRIMARY_STREAM_KEY,
  voterHash?: string | null
): Promise<LivePollSnapshot | null> {
  try {
    const supabase = createAdminClient();
    const { data: pollRow } = await supabase
      .from('live_polls')
      .select('id, question, options, is_active, created_at, ends_at')
      .eq('stream_key', streamKey)
      .eq('is_active', true)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!pollRow?.id) return null;

    const rawOpts = Array.isArray(pollRow.options) ? pollRow.options : [];
    const baseOpts = rawOpts
      .map((opt) => {
        if (!opt || typeof opt !== 'object') return null;
        const o = opt as { id?: unknown; label?: unknown };
        const id = typeof o.id === 'string' ? o.id : '';
        const label = typeof o.label === 'string' ? o.label.trim() : '';
        if (!id || !label) return null;
        return { id, label };
      })
      .filter((x): x is { id: string; label: string } => Boolean(x));

    if (baseOpts.length < 2) return null;

    const { data: votesRows } = await supabase
      .from('live_poll_votes')
      .select('option_id, voter_hash')
      .eq('poll_id', pollRow.id);

    const voteCounts: Record<string, number> = {};
    let userVotedOptionId: string | null = null;
    for (const v of votesRows || []) {
      const optId = String(v.option_id);
      voteCounts[optId] = (voteCounts[optId] || 0) + 1;
      if (voterHash && v.voter_hash === voterHash) {
        userVotedOptionId = optId;
      }
    }

    const options = baseOpts.map((opt) => ({
      id: opt.id,
      label: opt.label,
      votes: voteCounts[opt.id] || 0,
    }));
    const totalVotes = options.reduce((acc, o) => acc + o.votes, 0);

    return {
      id: String(pollRow.id),
      question: String(pollRow.question),
      isActive: Boolean(pollRow.is_active),
      options,
      totalVotes,
      userVotedOptionId,
      createdAt: String(pollRow.created_at),
      endsAt: pollRow.ends_at ? String(pollRow.ends_at) : null,
    };
  } catch {
    return null;
  }
}

export async function getLiveHubState(
  streamKey = PRIMARY_STREAM_KEY,
  voterHash?: string | null
): Promise<LiveHubState> {
  const [reactions, messages, activePoll] = await Promise.all([
    getLiveReactionCounts(streamKey),
    getLiveChatMessages(streamKey, 60),
    getActiveLivePoll(streamKey, voterHash),
  ]);
  return { reactions, messages, activePoll };
}
