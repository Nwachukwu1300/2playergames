import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, Path, Pattern, Rect } from 'react-native-svg';

/** Dotted ground from the moodboard: 2px dots on a 20px grid. Fills its parent. */
export function DotGround({ bg, dot }: { bg: string; dot: string }) {
  const id = `dots-${bg.replace(/[^a-z0-9]/gi, '')}`; // '#' would break the url(#id) reference
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
    <Svg width="100%" height="100%">
      <Defs>
        <Pattern id={id} width={20} height={20} patternUnits="userSpaceOnUse">
          <Circle cx={2} cy={2} r={2} fill={dot} />
        </Pattern>
      </Defs>
      <Rect width="100%" height="100%" fill={bg} />
      <Rect width="100%" height="100%" fill={`url(#${id})`} />
    </Svg>
    </View>
  );
}

/** Sunburst rays behind a hero, like the game page and result boards. Fills its parent. */
export function Sunburst({ color, rays = 'rgba(255,255,255,0.18)', cx = 50, cy = 50 }: { color: string; rays?: string; cx?: number; cy?: number }) {
  // 18 wedges of 10° every 20°, drawn in a 100x100 box stretched to the parent.
  const d = Array.from({ length: 18 }, (_, i) => {
    const a = (i * 20 * Math.PI) / 180;
    const b = ((i * 20 + 10) * Math.PI) / 180;
    const r = 200;
    return `M${cx} ${cy}L${cx + r * Math.cos(a)} ${cy + r * Math.sin(a)}L${cx + r * Math.cos(b)} ${cy + r * Math.sin(b)}Z`;
  }).join('');
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
    <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
      <Rect width={100} height={100} fill={color} />
      <Path d={d} fill={rays} />
    </Svg>
    </View>
  );
}
