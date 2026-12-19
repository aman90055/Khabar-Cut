import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { z } from 'zod';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireSuperAdmin, handleApiAuthError } from '@/middleware/rbac';

const SECRET_MASK = '••••••••';
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const SETTING_KEY_REGEX = /^[a-z0-9_.-]{2,80}$/i;

const settingEntrySchema = z.object({
  value: z.unknown(),
  group: z.string().trim().max(50).optional(),
  description: z.string().trim().max(300).optional(),
  isPublic: z.boolean().optional(),
});

function isSecretKey(key: string): boolean {
  return /(api_?key|secret|token|password|smtp_pass)/i.test(key);
}

export async function GET() {
  try {
    await requireSuperAdmin();
    const supabase = createAdminClient();

    const { data: settings, error } = await supabase
      .from('settings')
      .select('*')
      .is('deleted_at', null)
      .order('group', { ascending: true });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // Mask secret values so API keys/passwords are never leaked in plaintext to browser state
    const formatted = (settings || []).map((s: Record<string, unknown>) => {
      const key = String(s.key || '');
      const hasValue = Boolean(s.value && String(s.value).trim().length > 0);
      return {
        ...s,
        value: isSecretKey(key) && hasValue ? SECRET_MASK : s.value,
        hasValue,
        isSecret: isSecretKey(key),
        isPublic: Boolean(s.is_public),
      };
    });

    return NextResponse.json({ data: formatted });
  } catch (err: unknown) {
    return handleApiAuthError(err, 'Failed to fetch settings');
  }
}

export async function PUT(request: Request) {
  try {
    await requireSuperAdmin();
    const supabase = createAdminClient();
    const body = await request.json().catch(() => null); // Expected: Record<string, { value: any, group?: string, description?: string, isPublic?: boolean }>

    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ error: 'Invalid settings payload' }, { status: 400 });
    }

    const entries = Object.entries(body as Record<string, unknown>);
    if (entries.length > 50) {
      return NextResponse.json({ error: 'Too many settings keys in one request' }, { status: 400 });
    }

    const now = new Date().toISOString();
    for (const [key, rawData] of entries) {
      if (FORBIDDEN_KEYS.has(key) || !SETTING_KEY_REGEX.test(key)) {
        return NextResponse.json({ error: `Invalid setting key: ${key}` }, { status: 400 });
      }
      const parsedEntry = settingEntrySchema.safeParse(rawData);
      if (!parsedEntry.success) {
        return NextResponse.json({ error: `Invalid value for setting: ${key}` }, { status: 400 });
      }
      const data = parsedEntry.data;
      const serialized = JSON.stringify(data.value ?? null);
      if (serialized.length > 10000) {
        return NextResponse.json({ error: `Setting value too large: ${key}` }, { status: 400 });
      }

      // Never overwrite stored secrets with the UI mask placeholder
      if (isSecretKey(key) && (data.value === SECRET_MASK || data.value === '')) {
        continue;
      }

      const { data: existing } = await supabase
        .from('settings')
        .select('id')
        .eq('key', key)
        .maybeSingle();

      if (existing) {
        await supabase
          .from('settings')
          .update({
            value: data.value,
            updated_at: now,
          })
          .eq('key', key);
      } else {
        await supabase
          .from('settings')
          .insert({
            id: crypto.randomUUID(),
            key,
            value: data.value,
            group: data.group || 'general',
            description: data.description || null,
            is_public: data.isPublic ?? false,
            updated_at: now,
          });
      }
    }

    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    return handleApiAuthError(err, 'Failed to save settings');
  }
}
