import { Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Chunky } from './Chunky';
import { colors, fonts, Player, playerSwatch, radii } from '../theme/tokens';

/** Player avatar: circle for Player 1, rounded square for Player 2, with an ink lip and gloss. */
export function Avatar({ player, name, size = 56 }: { player: Player; name: string; size?: number }) {
  const s = playerSwatch(player);
  const radius = player === 1 ? size / 2 : Math.round(size * 0.29);
  const lip = Math.max(4, Math.round(size / 14));
  return (
    <View style={{ width: size, height: size + lip }}>
      <View style={{ position: 'absolute', left: 0, right: 0, top: lip, bottom: 0, borderRadius: radius, backgroundColor: colors.ink }} />
      <View
        style={{
          width: size,
          height: size,
          borderRadius: radius,
          borderWidth: size > 80 ? 5 : 3,
          borderColor: colors.ink,
          backgroundColor: s.fill,
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden',
        }}
      >
        <View style={{ position: 'absolute', top: 0, left: 0, right: 0, height: Math.round(size / 9), backgroundColor: 'rgba(255,255,255,0.3)' }} />
        <Text
          allowFontScaling={false}
          accessibilityElementsHidden
          importantForAccessibility="no"
          style={{
            fontFamily: fonts.display,
            fontSize: Math.round(size * 0.43),
            color: s.text,
            textShadowColor: colors.ink,
            textShadowOffset: { width: 0, height: size > 80 ? 4 : 2 },
            textShadowRadius: 0,
          }}
        >
          {name.charAt(0).toUpperCase()}
        </Text>
      </View>
    </View>
  );
}

function Crown() {
  return (
    <Svg width={30} height={20} viewBox="0 0 30 20" style={{ position: 'absolute', left: 13, top: -14, zIndex: 1 }}>
      <Path d="M3 18 L5 5 L11 11 L15 2 L19 11 L25 5 L27 18Z" fill="#FFD23F" stroke={colors.ink} strokeWidth={2.5} strokeLinejoin="round" />
    </Svg>
  );
}

export function RivalryCard({
  p1,
  p2,
  score,
  streak,
  onPress,
  disabled,
  forcePressed,
}: {
  p1: string;
  p2: string;
  score: [number, number];
  /** Who is on a run, and how long. */
  streak?: { player: Player; count: number };
  onPress?: () => void;
  disabled?: boolean;
  forcePressed?: boolean;
}) {
  const leader: Player | null = score[0] === score[1] ? null : score[0] > score[1] ? 1 : 2;
  const side = (p: Player) => (
    <View style={{ alignItems: 'center', gap: 4 }}>
      <View>
        {leader === p && <Crown />}
        <Avatar player={p} name={p === 1 ? p1 : p2} />
      </View>
      <Text style={{ fontFamily: fonts.bodyHeavy, fontSize: 14, color: colors.ink }}>{p === 1 ? p1 : p2}</Text>
    </View>
  );

  return (
    <Chunky
      fill={colors.white}
      radius={radii.card}
      gloss={false}
      onPress={onPress}
      disabled={disabled}
      forcePressed={forcePressed}
      accessibilityLabel={`Rivalry: ${p1} ${score[0]}, ${p2} ${score[1]}`}
    >
      <View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: '50%', backgroundColor: colors.blueTint }} />
      <View style={{ position: 'absolute', right: 0, top: 0, bottom: 0, width: '50%', backgroundColor: colors.orangeTint }} />
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 14, paddingHorizontal: 16 }}>
        {side(1)}
        <View style={{ alignItems: 'center', gap: 2 }}>
          <Text style={{ fontFamily: fonts.display, fontSize: 40, lineHeight: 44, color: colors.ink }}>
            {score[0]} : {score[1]}
          </Text>
          {streak && streak.count > 1 && (
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 4,
                paddingVertical: 3,
                paddingHorizontal: 10,
                borderRadius: radii.pill,
                backgroundColor: colors.ink,
              }}
            >
              <Svg width={12} height={14} viewBox="0 0 12 14">
                <Path d="M6 1 C8 4 11 6 11 9 a5 5 0 0 1 -10 0 C1 7 3 6 3 4 C4 5 5 5 5 5 C5 3 5 2 6 1Z" fill="#FF9F1C" />
              </Svg>
              <Text style={{ fontFamily: fonts.bodyHeavy, fontSize: 12, color: '#FFD23F' }}>
                {streak.player === 1 ? p1 : p2} {streak.count} in a row
              </Text>
            </View>
          )}
        </View>
        {side(2)}
      </View>
    </Chunky>
  );
}
