import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Seat } from '../engine/core';
import { Pick, PICKS, rockPaperScissors as rps, RpsState, RpsView } from '../engine/games/rockPaperScissors';
import { Chunky } from '../components/Chunky';
import { colors, fonts, Player, playerSwatch, radii } from '../theme/tokens';
import { BoardFrame, BoardProps, Mark, tick } from './shared';

const label: Record<Pick, string> = { rock: 'Rock', paper: 'Paper', scissors: 'Scissors' };
const glyph: Record<Pick, string> = { rock: '✊', paper: '✋', scissors: '✌️' };

/**
 * Hidden picks on one shared phone: a cover screen sits between picks, so each player
 * only ever sees their own buttons. Face to face, the pad turns to face whoever is picking.
 * On two phones `state` is already this player's view, and each phone only shows its own pad.
 */
export function RpsPad({ state, outcome: o, me, playerOf, onMove, size, names, faceToFace }: BoardProps<RpsState | RpsView>) {
  const [uncovered, setUncovered] = useState(false);
  const seats: Seat[] = [1, 2];
  const mySeat = me === null ? null : seats.find((s) => playerOf(s) === me)!;
  const viewOf = (seat: Seat): RpsView => {
    if (mySeat === null) return rps.view(state as RpsState, seat);
    const v = state as RpsView;
    return seat === mySeat ? v : { mine: v.theirs, theirs: v.mine, rivalLockedIn: v.mine !== null };
  };

  if (o.status !== 'playing') {
    // Both picks are in, so both are visible now.
    return (
      <BoardFrame style={{ width: size, padding: 20, gap: 14 }}>
        {seats.map((seat) => {
          const p = playerOf(seat);
          const pick = viewOf(seat).mine as Pick;
          return (
            <View key={seat} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 12, borderRadius: 22, backgroundColor: p === 1 ? colors.blueTint : colors.orangeTint }}>
              <Text accessibilityElementsHidden importantForAccessibility="no" style={{ fontSize: 44 }}>{glyph[pick]}</Text>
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

  if (mySeat !== null && !o.toMove.includes(mySeat)) {
    const rival = names[(me === 1 ? 2 : 1) - 1];
    return (
      <BoardFrame style={{ width: size, padding: 20, gap: 12, alignItems: 'center' }}>
        <Text accessibilityElementsHidden importantForAccessibility="no" style={{ fontSize: 44 }}>{glyph[viewOf(mySeat).mine as Pick]}</Text>
        <Text style={{ fontFamily: fonts.display, fontSize: 26, color: colors.ink, textAlign: 'center' }}>Locked in!</Text>
        <Text style={{ fontFamily: fonts.bodyBold, fontSize: 15, color: colors.muted, textAlign: 'center' }}>Waiting for {rival} to pick…</Text>
      </BoardFrame>
    );
  }

  // Shared phone: Player 1 picks first, then Player 2, whichever seats they hold this round.
  const seat = mySeat ?? [...o.toMove].sort((a, b) => playerOf(a) - playerOf(b))[0];
  const player: Player = playerOf(seat);
  const name = names[player - 1];
  const flip = faceToFace && player === 2 ? [{ rotate: '180deg' }] : [];
  const rivalIn = viewOf(seat).rivalLockedIn;

  return (
    <BoardFrame style={{ width: size, padding: 20, gap: 14, transform: flip }}>
      {!uncovered && mySeat === null ? (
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
              contentStyle={{ minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 18 }}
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
