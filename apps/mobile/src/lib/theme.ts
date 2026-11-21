import { createContext, createElement, useContext, useMemo, type ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import { colors, radii as baseRadii, spacing, fonts } from '@darjeeling/tokens';
import { usePrefs, type ThemeMode } from '@/state/prefs';

export { colors, spacing, fonts };

/** Corner radii. Cards 20, large surfaces 28, buttons fully rounded. */
export const radii = { ...baseRadii, xl: 28 } as const;

/** Loaded font family names (see app/_layout.tsx). */
export const font = {
  display: 'Baloo2_800ExtraBold',
  heading: 'Baloo2_700Bold',
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
} as const;

/** Light tints used for surfaces and text on the indigo brand colour (unchanged by theme). */
export const tint = {
  creamMuted: 'rgba(251, 246, 236, 0.78)',
  creamFaint: 'rgba(251, 246, 236, 0.12)',
  indigoFaint: 'rgba(31, 42, 68, 0.06)',
  indigoLine: 'rgba(31, 42, 68, 0.1)',
  openGreen: '#8FD4A0',
  closedRed: '#F2A493',
  selected: '#FFF8EC',
  pageEdge: '#F7EFDD',
} as const;

/** Soft layered shadows (React Native's cross-platform boxShadow). */
export const shadows = {
  card: { boxShadow: '0px 1px 2px rgba(31, 42, 68, 0.05), 0px 10px 24px -14px rgba(31, 42, 68, 0.3)' },
  lift: { boxShadow: '0px 2px 6px rgba(31, 42, 68, 0.06), 0px 18px 36px -18px rgba(31, 42, 68, 0.45)' },
  action: { boxShadow: '0px 10px 20px -10px rgba(232, 163, 61, 0.9)' },
  bar: { boxShadow: '0px -8px 24px -12px rgba(31, 42, 68, 0.35)' },
  float: { boxShadow: '0px 12px 28px -10px rgba(31, 42, 68, 0.5)' },
} as const;

export const flagColors = [colors.indigo, colors.cream, colors.achar, colors.tealeaf, colors.marigold];

/** Content never stretches wider than this on tablets / large phones in landscape. */
export const MAX_CONTENT_WIDTH = 640;

/**
 * Theme-aware palette. Brand colours (indigo, marigold, achar, tealeaf, cream, white) are fixed;
 * the surface/text tokens flip for dark mode. `bg` is the page, `text` the primary text colour,
 * `card`/`border`/`muted` override the brand defaults.
 */
export interface ThemeColors {
  indigo: string;
  marigold: string;
  achar: string;
  tealeaf: string;
  cream: string;
  white: string;
  bg: string;
  text: string;
  card: string;
  border: string;
  muted: string;
  disabled: string;
  inputBg: string;
}

export type BannerTone = { bg: string; fg: string };

export interface Theme {
  mode: ThemeMode;
  colors: ThemeColors;
  type: ReturnType<typeof makeType>;
  styles: ReturnType<typeof makeStyles>;
  banner: Record<'info' | 'warn' | 'error' | 'success', BannerTone>;
}

function makeType(c: ThemeColors) {
  return {
    display: { fontFamily: font.display, fontSize: 34, lineHeight: 40, color: c.text },
    h1: { fontFamily: font.display, fontSize: 28, lineHeight: 34, color: c.text },
    h2: { fontFamily: font.display, fontSize: 22, lineHeight: 28, color: c.text },
    h3: { fontFamily: font.heading, fontSize: 18, lineHeight: 24, color: c.text },
    body: { fontFamily: font.regular, fontSize: 16, lineHeight: 22, color: c.text },
    bodyBold: { fontFamily: font.bold, fontSize: 16, lineHeight: 22, color: c.text },
    label: { fontFamily: font.semibold, fontSize: 14, lineHeight: 19, color: c.muted },
    caption: { fontFamily: font.regular, fontSize: 13, lineHeight: 18, color: c.muted },
    kicker: {
      fontFamily: font.bold,
      fontSize: 12,
      lineHeight: 16,
      letterSpacing: 1.4,
      textTransform: 'uppercase' as const,
      color: c.tealeaf,
    },
    price: { fontFamily: font.bold, fontSize: 16, lineHeight: 22, color: c.text },
  };
}

function makeStyles(c: ThemeColors) {
  return StyleSheet.create({
    screen: { flex: 1, backgroundColor: c.bg },
    container: { padding: spacing.lg, gap: spacing.lg },
    card: {
      backgroundColor: c.card,
      borderRadius: radii.lg,
      borderWidth: 1,
      borderColor: c.border,
      padding: spacing.lg,
      gap: spacing.sm,
      ...shadows.card,
    },
    row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
    rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    input: {
      minHeight: 50,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: radii.md,
      paddingHorizontal: spacing.lg,
      backgroundColor: c.inputBg,
      color: c.text,
      fontFamily: font.regular,
      fontSize: 16,
    },
    tag: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: radii.pill },
    tagText: { fontFamily: font.bold, fontSize: 11, letterSpacing: 0.4, textTransform: 'uppercase' },
    banner: { borderRadius: radii.md, padding: spacing.md },
  });
}

export function makeTheme(mode: ThemeMode): Theme {
  const dark = mode === 'dark';
  const c: ThemeColors = {
    indigo: colors.indigo,
    marigold: colors.marigold,
    achar: colors.achar,
    tealeaf: colors.tealeaf,
    cream: colors.cream,
    white: colors.white,
    bg: dark ? '#11151F' : colors.cream,
    text: dark ? '#ECE5D5' : colors.indigo,
    card: dark ? '#1B2233' : colors.card,
    border: dark ? '#313C5A' : colors.border,
    muted: dark ? '#A7AEC6' : colors.muted,
    disabled: dark ? '#4A5168' : colors.disabled,
    inputBg: dark ? '#1B2233' : colors.card,
  };
  const banner = dark
    ? {
        info: { bg: '#1E2740', fg: c.text },
        warn: { bg: '#3A3115', fg: '#F3D79A' },
        error: { bg: '#3A241F', fg: '#F0A99A' },
        success: { bg: '#1D2E24', fg: '#9FD4AE' },
      }
    : {
        info: { bg: '#EEF1F6', fg: colors.indigo },
        warn: { bg: '#FCEFD6', fg: colors.indigo },
        error: { bg: '#F7E0DC', fg: colors.achar },
        success: { bg: '#E2EFE6', fg: colors.tealeaf },
      };
  return { mode, colors: c, type: makeType(c), styles: makeStyles(c), banner };
}

const LIGHT = makeTheme('light');
const ThemeContext = createContext<Theme>(LIGHT);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const { mode } = usePrefs();
  const theme = useMemo(() => makeTheme(mode), [mode]);
  return createElement(ThemeContext.Provider, { value: theme }, children);
}

export function useTheme(): Theme {
  return useContext(ThemeContext);
}

// --- Backwards-compatible static (light) exports -----------------------------
// Files that only use brand colours (marigold/indigo/achar/tealeaf) or geometry can keep
// importing these; anything that must respond to dark mode uses useTheme() instead.
export const type = LIGHT.type;
export const styles = LIGHT.styles;
