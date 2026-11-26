import { useCallback } from 'react';
import { DICTS, en, interpolate, type Lang, type MsgKey, type TFunc } from '@darjeeling/shared/i18n';
import { usePrefs } from '@/state/prefs';
import { useTodaySchedule } from '@/hooks/queries';

export type { MsgKey, TFunc };

/** Translation function for the current language. */
export function useT(): { t: TFunc; lang: Lang } {
  const { lang } = usePrefs();
  const t = useCallback<TFunc>((key, vars) => interpolate(DICTS[lang][key] ?? en[key] ?? key, vars), [lang]);
  return { t, lang };
}

/**
 * The live pickup-venue word. fetchTodaySchedule returns today's primary OPEN location,
 * truck-first - so if it's a truck, a truck is trading and the word is "truck", otherwise
 * "kitchen" (the home-kitchen phase). Returns localized nouns for {venue}.
 */
export function useVenue(): { type: 'kitchen' | 'truck'; noun: string; nounCap: string } {
  const { lang } = usePrefs();
  const { data: today } = useTodaySchedule();
  const type = today?.pickup_type === 'truck' ? 'truck' : 'kitchen';
  const d = DICTS[lang];
  return {
    type,
    noun: type === 'truck' ? d['venue.truck'] : d['venue.kitchen'],
    nounCap: type === 'truck' ? d['venue.truckCap'] : d['venue.kitchenCap'],
  };
}
