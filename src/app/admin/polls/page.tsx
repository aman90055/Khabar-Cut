import * as React from 'react';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireStaff } from '@/middleware/rbac';
import { PollsClient, type PollAdminItem } from '@/components/admin/polls-client';

export const dynamic = 'force-dynamic';

export default async function PollsAdminPage() {
  await requireStaff();
  const supabase = createAdminClient();

  const { data: pollsSettings } = await supabase
    .from('settings')
    .select('id, key, description, value')
    .eq('group', 'polls')
    .is('deleted_at', null)
    .order('created_at', { ascending: false });

  const initialPolls: PollAdminItem[] = (pollsSettings || []).map((item) => {
    let parsed: Record<string, unknown> = {};
    try {
      parsed =
        typeof item.value === 'string'
          ? (JSON.parse(item.value) as Record<string, unknown>)
          : ((item.value || {}) as Record<string, unknown>);
    } catch {
      parsed = {};
    }
    const rawOpts = Array.isArray(parsed.options) ? parsed.options : [];
    const options = rawOpts.map((o) => {
      const obj = (o || {}) as { text?: string; votes?: number };
      return {
        text: String(obj.text || ''),
        votes: Number(obj.votes || 0),
      };
    });
    const totalVotes =
      typeof parsed.totalVotes === 'number'
        ? parsed.totalVotes
        : options.reduce((sum, o) => sum + o.votes, 0);

    return {
      id: String(item.id),
      key: String(item.key),
      question: String(parsed.question || item.description || 'Untitled Poll'),
      options,
      isActive: Boolean(parsed.isActive),
      totalVotes,
    };
  });

  return <PollsClient initialPolls={initialPolls} />;
}
