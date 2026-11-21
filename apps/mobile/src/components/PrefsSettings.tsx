import { Pressable, Switch, Text, View } from 'react-native';
import { Check, Moon } from 'lucide-react-native';
import { colors, useTheme } from '@/lib/theme';
import { usePrefs, type Lang } from '@/state/prefs';
import { useT } from '@/lib/i18n';
import { FlagIndia, FlagNepal, FlagNZ } from './flags';

const LANGS: { code: Lang; Flag: typeof FlagNZ; labelKey: 'lang.en' | 'lang.hi' | 'lang.ne' }[] = [
  { code: 'en', Flag: FlagNZ, labelKey: 'lang.en' },
  { code: 'hi', Flag: FlagIndia, labelKey: 'lang.hi' },
  { code: 'ne', Flag: FlagNepal, labelKey: 'lang.ne' },
];

/** Dark-mode switch + language picker, shown in the account screen. */
export function PrefsSettings() {
  const { styles, type, colors: c, mode } = useTheme();
  const { lang, setLang, toggleMode } = usePrefs();
  const { t } = useT();

  return (
    <View style={[styles.card, { gap: 4, padding: 10 }]}>
      <Pressable
        accessibilityRole="switch"
        accessibilityState={{ checked: mode === 'dark' }}
        accessibilityLabel={t('theme.dark')}
        onPress={toggleMode}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingHorizontal: 8 }}
      >
        <Moon color={c.muted} size={20} />
        <Text style={[type.bodyBold, { flex: 1 }]}>{t('theme.dark')}</Text>
        <Switch
          value={mode === 'dark'}
          onValueChange={toggleMode}
          trackColor={{ false: c.border, true: colors.marigold }}
          thumbColor={colors.white}
        />
      </Pressable>

      <View style={{ height: 1, backgroundColor: c.border, marginHorizontal: 8 }} />

      {LANGS.map(({ code, Flag, labelKey }) => {
        const active = lang === code;
        return (
          <Pressable
            key={code}
            accessibilityRole="radio"
            accessibilityState={{ selected: active }}
            onPress={() => setLang(code)}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11, paddingHorizontal: 8 }}
          >
            <Flag size={24} />
            <Text style={[type.body, { flex: 1, color: active ? colors.marigold : c.text, fontFamily: 'Inter_600SemiBold' }]}>
              {t(labelKey)}
            </Text>
            {active ? <Check color={colors.tealeaf} size={18} /> : null}
          </Pressable>
        );
      })}
    </View>
  );
}
