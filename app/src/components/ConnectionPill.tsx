import { Text, View } from 'react-native';
import { colors, fonts, radii, swatches } from '../theme/tokens';

const states = {
  local: { label: 'Local · no internet', bg: colors.mintTint, dot: swatches.mint.lip, square: false },
  online: { label: 'Online', bg: colors.blueTint, dot: swatches.p1.fill, square: false },
  // Square dot so "reconnecting" differs by shape, not only colour.
  reconnecting: { label: 'Reconnecting…', bg: colors.sunnyTint, dot: swatches.sunny.lip, square: true },
} as const;

export type ConnectionState = keyof typeof states;

export function ConnectionPill({ state, disabled = false }: { state: ConnectionState; disabled?: boolean }) {
  const s = states[state];
  return (
    <View
      accessibilityRole="text"
      accessibilityLabel={`Connection: ${s.label}`}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        alignSelf: 'flex-start',
        gap: 8,
        paddingVertical: 8,
        paddingHorizontal: 14,
        borderRadius: radii.pill,
        backgroundColor: s.bg,
        opacity: disabled ? 0.5 : 1,
      }}
    >
      <View style={{ width: 10, height: 10, borderRadius: s.square ? 3 : 5, backgroundColor: s.dot }} />
      <Text style={{ fontFamily: fonts.bodyHeavy, fontSize: 14, color: colors.ink }}>{s.label}</Text>
    </View>
  );
}
