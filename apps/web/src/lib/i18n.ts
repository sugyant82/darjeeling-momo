'use client';

import { useCallback } from 'react';
import { DICTS, en, interpolate, type Lang, type MsgKey, type TFunc } from '@darjeeling/shared/i18n';
import { usePrefs } from '@/components/prefs-context';
import { useTodayLocations } from '@/hooks/queries';

// Re-export the message types so existing `@/lib/i18n` imports keep working.
export type { MsgKey, TFunc };

/** Translation function for the current language. */
export function useT(): { t: TFunc; lang: Lang } {
  const { lang } = usePrefs();
  const t = useCallback<TFunc>((key, vars) => interpolate(DICTS[lang][key] ?? en[key] ?? key, vars), [lang]);
  return { t, lang };
}

/**
 * The live pickup-venue word. Uses "truck" whenever a food truck is trading today,
 * otherwise "kitchen" (the home-kitchen phase). Returns localized nouns for {venue}.
 */
export function useVenue(): { type: 'kitchen' | 'truck'; noun: string; nounCap: string } {
  const { lang } = usePrefs();
  const { data: locations } = useTodayLocations();
  const hasTruck = (locations ?? []).some((l) => l.pickup_type === 'truck' && !l.is_closed);
  const type = hasTruck ? 'truck' : 'kitchen';
  const d = DICTS[lang];
  return {
    type,
    noun: type === 'truck' ? d['venue.truck'] : d['venue.kitchen'],
    nounCap: type === 'truck' ? d['venue.truckCap'] : d['venue.kitchenCap'],
  };
}
