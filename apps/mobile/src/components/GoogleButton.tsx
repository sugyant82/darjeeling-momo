import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { font, radii, useTheme } from '@/lib/theme';
import { haptics } from '@/lib/haptics';

/** Google's official "G" mark, drawn to their brand guidelines. */
function GoogleG({ size = 20 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48" accessibilityRole="image" aria-hidden>
      <Path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <Path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <Path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <Path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </Svg>
  );
}

/**
 * Sign-in button that follows Google's branding guidelines: neutral white
 * surface, the official coloured "G", and the required label. Mirrors the web
 * `gsi-material-button`.
 */
export function GoogleButton({
  title,
  onPress,
  loading,
  disabled,
}: {
  title: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
}) {
  const { colors: c, mode } = useTheme();
  const inactive = disabled || loading;
  // White surface + official "G" stay per Google's guidelines; the border and
  // radius follow the app theme so the button sits cohesively with the others.
  const dark = mode === 'dark';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: Boolean(inactive) }}
      disabled={inactive}
      onPress={() => {
        haptics.tap();
        onPress();
      }}
      android_ripple={{ color: 'rgba(60,64,67,0.12)' }}
      style={({ pressed }) => [
        s.button,
        { borderColor: dark ? 'rgba(255,255,255,0.22)' : c.border },
        pressed && !inactive && s.pressed,
        inactive && s.disabled,
      ]}
    >
      {loading ? <ActivityIndicator color="#1f1f1f" /> : <GoogleG size={20} />}
      <Text style={s.label}>{title}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    minHeight: 56,
    paddingHorizontal: 20,
    borderRadius: radii.pill,
    backgroundColor: '#ffffff',
    borderWidth: 1,
  },
  pressed: { backgroundColor: '#f2f2f2' },
  disabled: { opacity: 0.6 },
  label: {
    fontFamily: font.bold,
    fontSize: 17,
    color: '#1f1f1f',
    letterSpacing: 0.2,
  },
});
