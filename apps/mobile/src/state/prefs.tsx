import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

export type ThemeMode = 'light' | 'dark';
export type Lang = 'en' | 'hi' | 'ne';

const THEME_KEY = 'dm_theme';
const LANG_KEY = 'dm_lang';

interface Prefs {
  /** Resolved colour mode. First launch is always light (we ignore the OS setting). */
  mode: ThemeMode;
  lang: Lang;
  /** True once the persisted values have loaded (defaults shown before then). */
  loaded: boolean;
  setMode: (m: ThemeMode) => void;
  setLang: (l: Lang) => void;
  toggleMode: () => void;
}

const PrefsContext = createContext<Prefs | null>(null);

export function PrefsProvider({ children }: { children: React.ReactNode }) {
  const [mode, setModeState] = useState<ThemeMode>('light');
  const [lang, setLangState] = useState<Lang>('en');
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [t, l] = await AsyncStorage.multiGet([THEME_KEY, LANG_KEY]);
        if (!active) return;
        const storedTheme = t?.[1];
        const storedLang = l?.[1];
        if (storedTheme === 'light' || storedTheme === 'dark') setModeState(storedTheme);
        if (storedLang === 'en' || storedLang === 'hi' || storedLang === 'ne') setLangState(storedLang);
      } catch {
        /* defaults stand */
      } finally {
        if (active) setLoaded(true);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const setMode = useCallback((m: ThemeMode) => {
    setModeState(m);
    AsyncStorage.setItem(THEME_KEY, m).catch(() => {});
  }, []);

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    AsyncStorage.setItem(LANG_KEY, l).catch(() => {});
  }, []);

  const value = useMemo<Prefs>(
    () => ({
      mode,
      lang,
      loaded,
      setMode,
      setLang,
      toggleMode: () => setMode(mode === 'dark' ? 'light' : 'dark'),
    }),
    [mode, lang, loaded, setMode, setLang],
  );

  return <PrefsContext.Provider value={value}>{children}</PrefsContext.Provider>;
}

export function usePrefs(): Prefs {
  const ctx = useContext(PrefsContext);
  if (!ctx) throw new Error('usePrefs must be used within PrefsProvider');
  return ctx;
}
