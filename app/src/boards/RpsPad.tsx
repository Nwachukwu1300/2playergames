import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Seat } from '../engine/core';
import { Pick, PICKS, rockPaperScissors as rps, RpsState } from '../engine/games/rockPaperScissors';
import { Chunky } from '../components/Chunky';
import { colors, fonts, Player, playerSwatch, radii } from '../theme/tokens';
import { BoardFrame, BoardProps, Mark, tick } from './shared';

const label: Record<Pick, string> = { rock: 'Rock', paper: 'Paper', scissors: 'Scissors' };
const glyph: Record<Pick, string> = { rock: '✊', paper: '✋', scissors: '✌️' };

/**
 * Hidden picks on one shared phone: a cover screen sits between picks, so each player
 * only ever sees their own buttons. Face to face, the pad turns to face whoever is picking.
 */
export function RpsPad({ state, playerOf, onMove, size, names, faceToFace }: BoardProps<RpsState>) {
  const [uncovered, setUncovered] = useState(false);
  const o = rps.outcome(state);

  if (o.status !== 'playing') {
    // Both picks are in, so either seat's view shows both.
    const seats: Seat[] = [1, 2];
    return (
      <BoardFrame style={{ width: size, padding: 20, gap: 14 }}>
        {seats.map((seat) => {
          const p = playerOf(seat);
          const pick = rps.view(state, seat).mine as Pick;
          return (
            <View key={seat} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 12, borderRadius: 22, backgroundColor: p === 1 ? colors.blueTint : colors.orangeTint }}>
              <Text style={{ fontSize: 44 }}>{glyph[pick]}</Text>
              <View>
                <Text style={{ fontFamily: fonts.displaySemi, fontSize: 22, color: colors.ink }}>{label[pick]}</Text>
                <Text style={{ fontFamily: fonts.bodyBold, fontSize: 14, color: colors.muted }}>{names[p - 1]}</Text>
              </View>
            </View>
          );
        })}
      </BoardFrame>
    );
  }

  // Player 1 picks first, then Player 2, whichever seats they hold this round.
  const seat = [...o.toMove].sort((a, b) => playerOf(a) - playerOf(b))[0];
  const player: Player = playerOf(seat);
  const name = names[player - 1];
  const flip = faceToFace && player === 2 ? [{ rotate: '180deg' }] : [];
  const rivalIn = rps.view(state, seat).rivalLockedIn;

  return (
    <BoardFrame style={{ width: size, padding: 20, gap: 14, transform: flip }}>
      {!uncovered ? (
        <Pressable
          onPress={() => {
            tick();
            setUncovered(true);
          }}
          accessibilityRole="button"
          accessibilityLabel={`${name}, your pick. Tap when only you can see the screen.`}
          style={{ alignItems: 'center', gap: 12, paddingVertical: 24 }}
        >
          <Mark player={player} size={44} />
          <Text style={{ fontFamily: fonts.display, fontSize: 28, color: colors.ink, textAlign: 'center' }}>{name}, your pick</Text>
          <Text style={{ fontFamily: fonts.bodyBold, fontSize: 15, color: colors.muted, textAlign: 'center' }}>
            {rivalIn ? 'Your rival is locked in. ' : ''}Tap when only you can see.
          </Text>
        </Pressable>
      ) : (
        <>
          <Text style={{ fontFamily: fonts.displaySemi, fontSize: 20, color: colors.ink, textAlign: 'center' }}>Pick in secret, {name}</Text>
          {PICKS.map((p) => (
            <Chunky
              key={p}
              fill={playerSwatch(player).fill}
              radius={radii.picker}
              accessibilityLabel={label[p]}
              onPress={() => {
                setUncovered(false);
                onMove(seat, p);
              }}
              contentStyle={{ height: 60, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 18 }}
            >
              <Text style={{ fontSize: 28 }}>{glyph[p]}</Text>
              <Text style={{ fontFamily: fonts.display, fontSize: 22, color: playerSwatch(player).text }}>{label[p]}</Text>
            </Chunky>
          ))}
        </>
      )}
    </BoardFrame>
  );
}
