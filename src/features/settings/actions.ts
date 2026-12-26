'use server';

import { revalidatePath } from 'next/cache';
import crypto from 'crypto';
import { revalidateTag } from '@/lib/cache';
import { CACHE_TAGS, CACHE_PATHS } from '@/lib/constants';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireStaff } from '@/middleware/rbac';
import { updateSettingSchema, updateSettingsBatchSchema } from './schemas';
import type { UpdateSettingInput } from './types';

async function isStaffCaller(): Promise<boolean> {
  try {
    await requireStaff();
    return true;
  } catch {
    return false;
  }
}

export async function getSettingAction(key: string) {
  const staff = await isStaffCaller();
  const supabase = createAdminClient();

  let query = supabase
    .from('settings')
    .select('*')
    .eq('key', key)
    .is('deleted_at', null);

  if (!staff) {
    query = query.eq('is_public', true);
  }

  const { data: setting } = await query.maybeSingle();

  return { success: true, data: setting };
}

export async function getSettingsByGroupAction(group: string) {
  const staff = await isStaffCaller();
  const supabase = createAdminClient();

  let query = supabase
    .from('settings')
    .select('*')
    .eq('group', group)
    .is('deleted_at', null);

  if (!staff) {
    query = query.eq('is_public', true);
  }

  const { data: settings } = await query.order('key', { ascending: true });

  return { success: true, data: settings || [] };
}

export async function updateSettingAction(key: string, input: UpdateSettingInput) {
  await requireStaff();
  const validated = updateSettingSchema.parse({ ...input, key });
  const supabase = createAdminClient();

  const { data: existing } = await supabase
    .from('settings')
    .select('id')
    .eq('key', key)
    .maybeSingle();

  let setting;
  if (existing) {
    const { data, error } = await supabase
      .from('settings')
      .update({
        value: validated.value,
        group: validated.group || undefined,
        description: validated.description || undefined,
        is_public: validated.isPublic ?? false,
        updated_at: new Date().toISOString(),
      })
      .eq('id', existing.id)
      .select('*')
      .single();

    if (error) throw new Error(error.message);
    setting = data;
  } else {
    const { data, error } = await supabase
      .from('settings')
      .insert({
        id: crypto.randomUUID(),
        key,
        value: validated.value,
        group: validated.group || 'general',
        description: validated.description || null,
        is_public: validated.isPublic ?? false,
        updated_at: new Date().toISOString(),
      })
      .select('*')
      .single();

    if (error) throw new Error(error.message);
    setting = data;
  }

  revalidateTag(CACHE_TAGS.SETTINGS);
  revalidatePath(CACHE_PATHS.ADMIN_SETTINGS);

  return { success: true, data: setting };
}

export async function updateSettingsBatchAction(items: Array<{ key: string; value: unknown }>) {
  await requireStaff();
  const validated = updateSettingsBatchSchema.parse(items);
  const supabase = createAdminClient();

  const results = [];
  for (const item of validated) {
    const { data: existing } = await supabase
      .from('settings')
      .select('id')
      .eq('key', item.key)
      .maybeSingle();

    if (existing) {
      const { data } = await supabase
        .from('settings')
        .update({
          value: item.value,
          updated_at: new Date().toISOString(),
        })
        .eq('id', existing.id)
        .select('*')
        .single();
      results.push(data);
    } else {
      const { data } = await supabase
        .from('settings')
        .insert({
          id: crypto.randomUUID(),
          key: item.key,
          value: item.value,
          group: 'general',
          is_public: false,
          updated_at: new Date().toISOString(),
        })
        .select('*')
        .single();
      results.push(data);
    }
  }

  revalidateTag(CACHE_TAGS.SETTINGS);
  revalidatePath(CACHE_PATHS.ADMIN_SETTINGS);

  return { success: true, data: results };
}
