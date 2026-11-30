import type { DarjeelingSupabaseClient } from '../supabase/client';

/** Known app_settings keys (staff-editable business settings). */
export const SETTING_KEYS = {
  supportPhone: 'support_phone',
} as const;

/** Fallback used when a setting has never been saved. */
export const SETTING_DEFAULTS: Record<string, string> = {
  [SETTING_KEYS.supportPhone]: '0278024729',
};

/** Read a single app setting; returns the stored value, or the default, or null. */
export async function getAppSetting(
  supabase: DarjeelingSupabaseClient,
  key: string,
): Promise<string | null> {
  const { data, error } = await supabase
    .from('app_settings')
    .select('value')
    .eq('key', key)
    .maybeSingle();
  if (error) throw error;
  return data?.value ?? SETTING_DEFAULTS[key] ?? null;
}

/** Upsert a single app setting. Staff-only (enforced by RLS). */
export async function setAppSetting(
  supabase: DarjeelingSupabaseClient,
  key: string,
  value: string,
): Promise<void> {
  const { error } = await supabase
    .from('app_settings')
    .upsert({ key, value, updated_at: new Date().toISOString() }, { onConflict: 'key' });
  if (error) throw error;
}
