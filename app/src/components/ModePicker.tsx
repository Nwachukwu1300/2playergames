import { Platform, Text, View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { Chunky } from './Chunky';
import { colors, fonts, radii, shape, Swatch, swatches } from '../theme/tokens';

export type PlayMode = 'same' | 'local' | 'online';

const allModes: { id: PlayMode; label: string; hint: string; swatch: Swatch }[] = [
  { id: 'same', label: 'Same device', hint: 'Share one phone. No internet.', swatch: swatches.p1 },
  { id: 'local', label: 'Local', hint: 'Two phones nearby. No internet.', swatch: swatches.mint },
  { id: 'online', label: 'Online', hint: 'Play from anywhere.', swatch: swatches.p2 },
];
// Local play needs raw sockets and the camera, which a browser can't give, so the web app leaves it out.
const modes = Platform.OS === 'web' ? allModes.filter((m) => m.id !== 'local') : allModes;

function ModeIcon({ id, color }: { id: PlayMode; color: string }) {
  const p = { stroke: color, strokeWidth: 2.5, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, fill: 'none' };
  return (
    <Svg width={26} height={26} viewBox="0 0 24 24">
      {id === 'same' && (
        <>
          <Rect x={6} y={2} width={12} height={20} rx={3} {...p} />
          <Path d="M6 12h12" {...p} />
        </>
      )}
      {id === 'local' && (
        <>
          <Rect x={2} y={5} width={8} height={14} rx={2} {...p} />
          <Rect x={14} y={5} width={8} height={14} rx={2} {...p} />
          <Path d="M10 12h4" {...p} />
        </>
      )}
      {id === 'online' && (
        <>
          <Circle cx={12} cy={12} r={9} {...p} />
          <Path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" {...p} />
        </>
      )}
    </Svg>
  );
}

export function ModePicker({
  value,
  onChange,
  disabled = false,
  forcePressed,
  available,
}: {
  value: PlayMode;
  /** Modes that work yet; the rest show "Coming soon" and can't be picked. Default: all. */
  available?: PlayMode[];
  onChange?: (m: PlayMode) => void;
  disabled?: boolean;
  /** Showcase only: draws this option in its pressed state. */
  forcePressed?: PlayMode;
}) {
  return (
    <View accessibilityRole="radiogroup" style={{ gap: 12 }}>
      {modes.map((m) => {
        const on = m.id === value;
        const soon = available !== undefined && !available.includes(m.id);
        const text = on ? m.swatch.text : colors.ink;
        return (
          <Chunky
            key={m.id}
            fill={on ? m.swatch.fill : colors.white}
            radius={radii.picker}
            lip={on ? shape.lip : shape.lipSmall}
            gloss={on}
            disabled={disabled || soon}
            forcePressed={forcePressed === m.id}
            onPress={() => onChange?.(m.id)}
            accessibilityRole="radio"
            accessibilityLabel={`${m.label}. ${soon ? 'Coming soon' : m.hint}`}
            accessibilityState={{ selected: on, checked: on }}
            contentStyle={{ minHeight: 70, flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 13 }}
          >
            <View
              style={{
                width: 46,
                height: 46,
                borderRadius: 14,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: on ? 'rgba(255,255,255,0.3)' : colors.cream,
              }}
            >
              <ModeIcon id={m.id} color={text} />
            </View>
            <View style={{ gap: 2, flexShrink: 1 }}>
              <Text style={{ fontFamily: fonts.displaySemi, fontSize: 21, color: text }}>{m.label}</Text>
              <Text style={{ fontFamily: fonts.bodySemi, fontSize: 14, color: text }}>{soon ? 'Coming soon' : m.hint}</Text>
            </View>
          </Chunky>
        );
      })}
    </View>
  );
}
