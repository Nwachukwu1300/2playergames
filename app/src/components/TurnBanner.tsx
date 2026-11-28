import { Text } from 'react-native';
import { Chunky } from './Chunky';
import { PlayerToken } from './PlayerBadge';
import { colors, fonts, Player, playerSwatch, radii } from '../theme/tokens';

export function TurnBanner({
  player,
  name,
  disabled,
  forcePressed,
  onPress,
}: {
  player: Player;
  name: string;
  disabled?: boolean;
  forcePressed?: boolean;
  onPress?: () => void;
}) {
  const s = playerSwatch(player);
  const onDark = s.text === '#FFFFFF';
  return (
    <Chunky
      fill={s.fill}
      radius={radii.button}
      lip={5}
      disabled={disabled}
      forcePressed={forcePressed}
      onPress={onPress}
      accessibilityLabel={`${name}'s turn`}
      contentStyle={{ height: 50, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 }}
    >
      <PlayerToken player={player} size={16} color={onDark ? '#FFFFFF' : colors.ink} />
      <Text
        style={{
          fontFamily: fonts.displaySemi,
          fontSize: 22,
          color: s.text,
          ...(onDark && { textShadowColor: colors.ink, textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 0 }),
        }}
      >
        {name}’s turn
      </Text>
    </Chunky>
  );
}
