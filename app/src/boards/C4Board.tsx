import { Pressable, View } from 'react-native';
import { COLS, connect4, C4State, ROWS, winningLine } from '../engine/games/connect4';
import { colors } from '../theme/tokens';
import { BoardFrame, BoardProps, Mark, tick } from './shared';

/** Navy frame from the Connect 4 logo, so both player colours stand out on it. */
const NAVY = '#2E2A6B';

export function C4Board({ state, playerOf, onMove, size }: BoardProps<C4State>) {
  const playing = connect4.outcome(state).status === 'playing';
  const line = winningLine(state.board) ?? [];
  const pad = 8;
  const col = (size - pad * 2 - 6) / COLS;
  const hole = Math.round(col * 0.78);
  return (
    <BoardFrame color={NAVY} style={{ width: size, padding: pad, flexDirection: 'row' }}>
      {Array.from({ length: COLS }, (_, c) => {
        const full = state.board[c].length >= ROWS;
        return (
          <Pressable
            key={c}
            disabled={full || !playing}
            onPress={() => {
              tick();
              onMove(state.turn, c);
            }}
            accessibilityRole="button"
            accessibilityLabel={`Column ${c + 1}${full ? ', full' : ''}`}
            style={({ pressed }) => ({ width: col, borderRadius: col / 2, backgroundColor: pressed ? 'rgba(255,255,255,0.12)' : 'transparent' })}
          >
            {/* Top row first; board[c] is stored bottom-up. */}
            {Array.from({ length: ROWS }, (_, i) => {
              const r = ROWS - 1 - i;
              const seat = state.board[c][r];
              const win = line.some(([x, y]) => x === c && y === r);
              return (
                <View key={r} style={{ height: col, alignItems: 'center', justifyContent: 'center' }}>
                  <View
                    style={{
                      width: hole + 6,
                      height: hole + 6,
                      borderRadius: (hole + 6) / 2,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: win ? '#FFD23F' : 'transparent',
                    }}
                  >
                    {seat ? <Mark player={playerOf(seat)} size={hole} /> : <View style={{ width: hole, height: hole, borderRadius: hole / 2, backgroundColor: colors.cream, opacity: 0.95 }} />}
                  </View>
                </View>
              );
            })}
          </Pressable>
        );
      })}
    </BoardFrame>
  );
}
