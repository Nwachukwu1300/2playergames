import { ReactNode } from 'react';
import { View, ViewStyle } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Outcome, Seat } from '../engine/core';
import { colors, Player, playerSwatch } from '../theme/tokens';

/** What the match screen hands every board. */
export type BoardProps<S> = {
  /** What this phone may see: the whole state on a shared phone, this player's view on two phones. */
  state: S;
  /** From the referee, since a view can hide what decides it (Rock Paper Scissors). */
  outcome: Outcome;
  /** The player on this phone, or null when both share it. */
  me: Player | null;
  /** Which player (colour and shape) holds an engine seat this round. */
  playerOf: (seat: Seat) => Player;
  onMove: (seat: Seat, move: unknown) => void;
  /** Board width in px. */
  size: number;
  names: [string, string];
  faceToFace: boolean;
};

export const tick = () => {
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
};

/** A player's piece: circle for Player 1, rounded square for Player 2, so shape backs up colour. */
export function Mark({ player, size }: { player: Player; size: number }) {
  return (
    <View
      testID={player === 1 ? 'mark-circle' : 'mark-square'}
      style={{
        width: size,
        height: size,
        borderRadius: player === 1 ? size / 2 : Math.round(size * 0.28),
        backgroundColor: playerSwatch(player).fill,
        borderWidth: 3,
        borderColor: colors.ink,
      }}
    />
  );
}

/** White board card with ink outline and a solid ink lip. */
export function BoardFrame({ children, style, color = colors.white }: { children: ReactNode; style?: ViewStyle; color?: string }) {
  return (
    <View style={[{ backgroundColor: color, borderRadius: 34, borderWidth: 3, borderBottomWidth: 9, borderColor: colors.ink, overflow: 'hidden' }, style]}>
      {children}
    </View>
  );
}
