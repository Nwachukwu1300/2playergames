import { Pressable } from 'react-native';
import { ticTacToe, TttState, winningLine } from '../engine/games/ticTacToe';
import { colors, swatches } from '../theme/tokens';
import { BoardFrame, BoardProps, Mark, tick } from './shared';

export function TttBoard({ state, playerOf, onMove, size, names }: BoardProps<TttState>) {
  const playing = ticTacToe.outcome(state).status === 'playing';
  const line = winningLine(state.board) ?? [];
  const pad = 12;
  const cell = (size - pad * 2 - 6) / 3;
  return (
    <BoardFrame style={{ width: size, padding: pad, flexDirection: 'row', flexWrap: 'wrap' }}>
      {state.board.map((c, i) => {
        const who = c === null ? null : playerOf(c);
        return (
          <Pressable
            key={i}
            disabled={c !== null || !playing}
            onPress={() => {
              tick();
              onMove(state.turn, i);
            }}
            accessibilityRole="button"
            accessibilityLabel={`Row ${Math.floor(i / 3) + 1}, column ${(i % 3) + 1}: ${who ? names[who - 1] : 'empty'}`}
            style={{
              width: cell,
              height: cell,
              alignItems: 'center',
              justifyContent: 'center',
              borderColor: colors.line,
              borderRightWidth: i % 3 < 2 ? 4 : 0,
              borderBottomWidth: i < 6 ? 4 : 0,
              backgroundColor: line.includes(i) ? swatches.sunny.fill : 'transparent',
            }}
          >
            {who && <Mark player={who} size={Math.round(cell * 0.56)} />}
          </Pressable>
        );
      })}
    </BoardFrame>
  );
}
