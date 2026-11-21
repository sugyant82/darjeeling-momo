import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, G, Path } from 'react-native-svg';
import { colors, useTheme } from '@/lib/theme';

/** A spinning momo for data-loading states: a top-down pleated dumpling that rotates, with steam. */
export function MomoLoader({ size = 72 }: { size?: number }) {
  const { colors: c } = useTheme();
  const spin = useSharedValue(0);

  useEffect(() => {
    spin.value = withRepeat(withTiming(1, { duration: 1600, easing: Easing.linear }), -1, false);
    return () => cancelAnimation(spin);
  }, [spin]);

  const spinStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${spin.value * 360}deg` }] }));

  const cx = 50;
  const cy = 54;
  const inner = 9;
  const outer = 33;
  const N = 11;
  const pleats = Array.from({ length: N })
    .map((_, i) => {
      const a = (i / N) * Math.PI * 2;
      const x1 = cx + inner * Math.cos(a);
      const y1 = cy + inner * Math.sin(a);
      const mx = cx + 21 * Math.cos(a + 0.28);
      const my = cy + 21 * Math.sin(a + 0.28);
      const x2 = cx + outer * Math.cos(a + 0.52);
      const y2 = cy + outer * Math.sin(a + 0.52);
      return `M${x1.toFixed(1)} ${y1.toFixed(1)} Q${mx.toFixed(1)} ${my.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`;
    })
    .join(' ');

  return (
    <View style={{ width: size, height: size }} accessibilityRole="progressbar" accessibilityLabel="Loading">
      <Svg width={size} height={size} viewBox="0 0 100 100" style={{ position: 'absolute' }}>
        <G fill="none" stroke={c.muted} strokeWidth={3} strokeLinecap="round" opacity={0.55}>
          <Path d="M40 16 C35 10 45 7 40 2" />
          <Path d="M52 14 C47 8 57 5 52 0" />
          <Path d="M63 17 C58 11 68 8 63 3" />
        </G>
      </Svg>
      <Animated.View style={[{ width: size, height: size }, spinStyle]}>
        <Svg width={size} height={size} viewBox="0 0 100 100">
          <Circle cx={cx} cy={cy} r={34} fill={colors.marigold} stroke={colors.indigo} strokeWidth={3} />
          <Path d={pleats} fill="none" stroke={colors.indigo} strokeWidth={2.4} strokeLinecap="round" />
          <Circle cx={cx} cy={cy} r={8} fill={colors.marigold} stroke={colors.indigo} strokeWidth={2.4} />
        </Svg>
      </Animated.View>
    </View>
  );
}
