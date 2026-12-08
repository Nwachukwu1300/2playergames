import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { checkers, CheckersState, isKing, ownerOf, squareAt } from '../engine/games/checkers';
import { colors, playerSwatch, swatches } from '../theme/tokens';
import { BoardFrame, BoardProps, tick } from './shared';

export function CheckersBoard({ state, outcome, me, playerOf, onMove, size, names }: BoardProps<CheckersState>) {
  const [picked, setPicked] = useState<number | null>(null);
  // Your pieces at the bottom on two phones; Player 1's on a shared phone.
  const flip = playerOf(1) !== (me ?? 1);
  const myTurn = outcome.status === 'playing' && (me === null || playerOf(state.turn) === me);
  const moves = myTurn ? checkers.moves(state, state.turn) : [];
  const from = state.chain ?? picked;
  const targets = new Set(moves.filter((m) => m.from === from).map((m) => m.to));
  const movable = new Set(moves.map((m) => m.from));
  const pad = 10;
  const cell = Math.floor((size - pad * 2 - 6) / 8);

  const squares = [];
  for (let vr = 0; vr < 8; vr++)
    for (let vc = 0; vc < 8; vc++) {
      const r = flip ? 7 - vr : vr;
      const c = flip ? 7 - vc : vc;
      const sq = squareAt(r, c);
      if (sq === -1) {
        squares.push(<View key={`${vr}-${vc}`} style={{ width: cell, height: cell, backgroundColor: colors.white }} />);
        continue;
      }
      const piece = state.board[sq];
      const owner = ownerOf(piece);
      const who = owner === 0 ? null : playerOf(owner);
      const target = targets.has(sq);
      const label = who ? `${names[who - 1]}${isKing(piece) ? ' king' : ''}` : target ? 'move here' : 'empty';
      squares.push(
        <Pressable
          key={sq}
          disabled={!target && !movable.has(sq)}
          onPress={() => {
            tick();
            if (target && from !== null) {
              setPicked(null);
              onMove(state.turn, { from, to: sq });
            } else setPicked(sq);
          }}
          accessibilityRole="button"
          accessibilityState={{ selected: from === sq }}
          accessibilityLabel={`Row ${vr + 1}, column ${vc + 1}: ${label}`}
          style={{
            width: cell,
            height: cell,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: from === sq ? colors.sunnyTint : movable.has(sq) ? colors.mintTint : colors.line,
            borderWidth: from === sq ? 3 : 0,
            borderColor: colors.ink,
          }}
        >
          {who && (
            <View
              style={{
                width: cell * 0.74,
                height: cell * 0.74,
                borderRadius: cell,
                backgroundColor: playerSwatch(who).fill,
                borderWidth: 3,
                borderBottomWidth: 6,
                borderColor: colors.ink,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {isKing(piece) && <View style={{ width: cell * 0.3, height: cell * 0.3, borderRadius: cell, backgroundColor: swatches.sunny.fill, borderWidth: 2.5, borderColor: colors.ink }} />}
            </View>
          )}
          {target && <View style={{ width: cell * 0.3, height: cell * 0.3, borderRadius: cell, backgroundColor: colors.ink, opacity: 0.35 }} />}
        </Pressable>,
      );
    }

  return (
    <BoardFrame style={{ width: size, padding: pad, alignItems: 'center' }}>
      <View style={{ width: cell * 8, flexDirection: 'row', flexWrap: 'wrap', borderRadius: 12, overflow: 'hidden' }}>{squares}</View>
    </BoardFrame>
  );
}
