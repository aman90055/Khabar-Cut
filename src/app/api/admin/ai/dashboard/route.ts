import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireStaff, handleApiAuthError } from '@/middleware/rbac';

export async function GET() {
  try {
    await requireStaff();
    const supabase = createAdminClient();

    // Fetch relevant settings from Supabase
    const { data: settings } = await supabase
      .from('settings')
      .select('key, value')
      .in('key', ['ai_credits_used', 'ai_usage_history', 'ai_prompt_templates']);

    const settingsMap = new Map(
      (settings || []).map((s: { key: string; value: unknown }) => [s.key, s.value])
    );

    const creditsUsed = Number(settingsMap.get('ai_credits_used')) || 0;
    const historyVal = settingsMap.get('ai_usage_history');
    const history = Array.isArray(historyVal) ? historyVal : [];

    const prompts = settingsMap.get('ai_prompt_templates') || {
      writer: 'You are an award-winning Indian news editor. Draft a structured report matching the style specifications.',
      seo: 'You are a Senior SEO Engineer. Generate meta tags, keyword densities, and canonical targets.',
      translator: 'You are an expert translator. Translate the text exactly preserving journalistic context.',
    };

    const modelStats = history.reduce<Record<string, number>>((acc, log: { model?: string }) => {
      const m = log?.model || 'unknown';
      acc[m] = (acc[m] || 0) + 1;
      return acc;
    }, {});

    return NextResponse.json({
      creditsUsed,
      creditsLimit: 5000,
      history,
      prompts,
      modelStats,
      modelHealth: {
        gemini: 'Active',
        openai: 'Active',
        claude: 'Active',
      },
    });
  } catch (err: unknown) {
    return handleApiAuthError(err, 'Server error');
  }
}

export async function POST(request: Request) {
  try {
    await requireStaff();
    const supabase = createAdminClient();
    const { prompts } = await request.json();

    if (!prompts) {
      return NextResponse.json({ error: 'Prompts data is required' }, { status: 400 });
    }

    const now = new Date().toISOString();
    const { data: existing } = await supabase
      .from('settings')
      .select('id')
      .eq('key', 'ai_prompt_templates')
      .maybeSingle();

    if (existing) {
      await supabase
        .from('settings')
        .update({
          value: prompts,
          updated_at: now,
        })
        .eq('key', 'ai_prompt_templates');
    } else {
      await supabase
        .from('settings')
        .insert({
          id: crypto.randomUUID(),
          key: 'ai_prompt_templates',
          value: prompts,
          group: 'ai',
          description: 'AI prompt template libraries',
          is_public: false,
          updated_at: now,
        });
    }

    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    return handleApiAuthError(err, 'Failed to save prompts');
  }
}
