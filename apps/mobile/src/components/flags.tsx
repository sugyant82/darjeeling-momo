import { useId } from 'react';
import Svg, { Circle, ClipPath, Defs, G, Line, Path, Polygon, Rect } from 'react-native-svg';

/** Round national-flag icons for the language picker (clipped to a circle). */

export function FlagIndia({ size = 22 }: { size?: number }) {
  const id = useId();
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Defs>
        <ClipPath id={id}>
          <Circle cx="12" cy="12" r="12" />
        </ClipPath>
      </Defs>
      <G clipPath={`url(#${id})`}>
        <Rect width="24" height="8" fill="#FF9933" />
        <Rect y="8" width="24" height="8" fill="#FFFFFF" />
        <Rect y="16" width="24" height="8" fill="#138808" />
        <Circle cx="12" cy="12" r="2.6" fill="none" stroke="#000080" strokeWidth="0.5" />
        <Circle cx="12" cy="12" r="0.5" fill="#000080" />
        {Array.from({ length: 12 }).map((_, i) => {
          const a = (i * Math.PI) / 6;
          return (
            <Line
              key={i}
              x1={12 + 0.5 * Math.cos(a)}
              y1={12 + 0.5 * Math.sin(a)}
              x2={12 + 2.6 * Math.cos(a)}
              y2={12 + 2.6 * Math.sin(a)}
              stroke="#000080"
              strokeWidth="0.3"
            />
          );
        })}
      </G>
      <Circle cx="12" cy="12" r="11.5" fill="none" stroke="rgba(0,0,0,0.12)" strokeWidth="1" />
    </Svg>
  );
}

export function FlagNepal({ size = 22 }: { size?: number }) {
  const id = useId();
  const CRIMSON = '#DC143C';
  const BLUE = '#003893';
  const rays = Array.from({ length: 12 }).map((_, i) => {
    const a = (i * Math.PI) / 6;
    const [cx, cy] = [12, 15];
    const inner = 1.9;
    const outer = 3.2;
    const w = 0.28;
    const tip = `${cx + outer * Math.cos(a)},${cy + outer * Math.sin(a)}`;
    const b1 = `${cx + inner * Math.cos(a - w)},${cy + inner * Math.sin(a - w)}`;
    const b2 = `${cx + inner * Math.cos(a + w)},${cy + inner * Math.sin(a + w)}`;
    return <Polygon key={i} points={`${tip} ${b1} ${b2}`} fill="#FFFFFF" />;
  });
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Defs>
        <ClipPath id={id}>
          <Circle cx="12" cy="12" r="12" />
        </ClipPath>
      </Defs>
      <G clipPath={`url(#${id})`}>
        <Rect width="24" height="24" fill={CRIMSON} />
        <Circle cx="12" cy="7.6" r="2.3" fill="#FFFFFF" />
        <Circle cx="12.7" cy="7" r="1.9" fill={CRIMSON} />
        {rays}
        <Circle cx="12" cy="15" r="1.9" fill="#FFFFFF" />
        <Circle cx="12" cy="15" r="1.2" fill={CRIMSON} />
      </G>
      <Circle cx="12" cy="12" r="11" fill="none" stroke={BLUE} strokeWidth="2.2" />
    </Svg>
  );
}

export function FlagNZ({ size = 22 }: { size?: number }) {
  const id = useId();
  const star = (cx: number, cy: number, s: number) => (
    <>
      <Circle cx={cx} cy={cy} r={s + 0.35} fill="#FFFFFF" />
      <Circle cx={cx} cy={cy} r={s} fill="#CC142B" />
    </>
  );
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Defs>
        <ClipPath id={id}>
          <Circle cx="12" cy="12" r="12" />
        </ClipPath>
      </Defs>
      <G clipPath={`url(#${id})`}>
        <Rect width="24" height="24" fill="#012169" />
        {/* Union Jack canton (simplified) top-left quadrant */}
        <G clipPath={`url(#${id})`}>
          <Path d="M0 0 L11 7 M11 0 L0 7" stroke="#FFFFFF" strokeWidth="1.6" />
          <Path d="M0 0 L11 7 M11 0 L0 7" stroke="#CC142B" strokeWidth="0.7" />
          <Rect x="4.4" y="0" width="2.2" height="7.5" fill="#FFFFFF" />
          <Rect x="0" y="2.6" width="11" height="2.2" fill="#FFFFFF" />
          <Rect x="4.9" y="0" width="1.2" height="7.5" fill="#CC142B" />
          <Rect x="0" y="3.1" width="11" height="1.2" fill="#CC142B" />
        </G>
        {star(17.5, 7, 0.85)}
        {star(20, 13, 0.75)}
        {star(15.5, 15.5, 0.7)}
        {star(18, 11, 0.6)}
      </G>
      <Circle cx="12" cy="12" r="11.5" fill="none" stroke="rgba(0,0,0,0.12)" strokeWidth="1" />
    </Svg>
  );
}
