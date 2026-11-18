import { Text, View } from 'react-native';
import { fonts, Player, playerSwatch, radii } from '../theme/tokens';

/** Circle for Player 1, square for Player 2, so shape backs up colour. */
export function PlayerToken({ player, size, color }: { player: Player; size: number; color: string }) {
  return (
    <View
      testID={player === 1 ? 'token-circle' : 'token-square'}
      style={{
        width: size,
        height: size,
        backgroundColor: color,
        borderRadius: player === 1 ? size / 2 : Math.round(size * 0.22),
      }}
    />
  );
}

export function PlayerBadge({
  player,
  name,
  disabled = false,
}: {
  player: Player;
  name: string;
  disabled?: boolean;
}) {
  const s = playerSwatch(player);
  return (
    <View
      accessibilityLabel={`Player ${player}, ${name}`}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        alignSelf: 'flex-start',
        gap: 8,
        paddingVertical: 8,
        paddingLeft: 8,
        paddingRight: 16,
        borderRadius: radii.pill,
        backgroundColor: s.fill,
        opacity: disabled ? 0.5 : 1,
      }}
    >
      <View
        style={{
          width: 28,
          height: 28,
          borderRadius: 14,
          backgroundColor: '#FFFFFF',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <PlayerToken player={player} size={14} color={s.fill} />
      </View>
      <Text style={{ fontFamily: fonts.bodyHeavy, fontSize: 16, color: s.text }}>{name}</Text>
    </View>
  );
}
