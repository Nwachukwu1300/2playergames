import { Pressable, Text, View } from 'react-native';
import { count, place, SIZE, territory, TerritoryState, TILES } from '../engine/games/territory';
import { colors, fonts, swatches } from '../theme/tokens';
import { BoardFrame, BoardProps, Mark, tick } from './shared';

export function TerritoryBoard({ state, outcome, playerOf, onMove, size, names }: BoardProps<TerritoryState>) {
  const playing = outcome.status === 'playing';
  const legal = new Set(territory.moves(state, state.turn));
  const pad = 12;
  const cell = Math.floor((size - pad * 2 - 6) / SIZE);
  const left = TILES * 2 - state.placed;

  return (
    <BoardFrame style={{ width: size, padding: pad, gap: 10, alignItems: 'center' }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        {([1, 2] as const).map((seat) => {
          const p = playerOf(seat);
          return (
            <View key={seat} accessible accessibilityLabel={`${names[p - 1]}: ${count(state.board, seat)} tiles`} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Mark player={p} size={18} />
              <Text style={{ fontFamily: fonts.display, fontSize: 20, color: colors.ink }}>{count(state.board, seat)}</Text>
            </View>
          );
        })}
        <Text style={{ fontFamily: fonts.bodyBold, fontSize: 13, color: colors.muted }}>{playing ? `${left} tiles left` : 'Final count'}</Text>
      </View>
      <View style={{ width: cell * SIZE, flexDirection: 'row', flexWrap: 'wrap' }}>
        {state.board.map((c, i) => {
          const who = c === 0 ? null : playerOf(c);
          const open = playing && legal.has(i);
          // A move that flips tiles gets a hint dot, so captures are easy to spot.
          const flips = open && count(place(state.board, state.turn, i).board, state.turn) > count(state.board, state.turn) + 1;
          return (
            <Pressable
              key={i}
              disabled={!open}
              onPress={() => {
                tick();
                onMove(state.turn, i);
              }}
              accessibilityRole="button"
              accessibilityLabel={`Row ${Math.floor(i / SIZE) + 1}, column ${(i % SIZE) + 1}: ${who ? names[who - 1] : open ? 'empty' : 'blocked'}`}
              style={{ width: cell, height: cell, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.line, backgroundColor: who ? (who === 1 ? colors.blueTint : colors.orangeTint) : 'transparent' }}
            >
              {who ? <Mark player={who} size={Math.round(cell * 0.62)} /> : flips && <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: swatches.sunny.fill, borderWidth: 2, borderColor: colors.ink }} />}
            </Pressable>
          );
        })}
      </View>
    </BoardFrame>
  );
}
