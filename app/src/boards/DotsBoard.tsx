import { Pressable, View } from 'react-native';
import { DotsState, dotsAndBoxes, H_EDGES, SIZE } from '../engine/games/dotsAndBoxes';
import { colors, playerSwatch } from '../theme/tokens';
import { BoardFrame, BoardProps, Mark, tick } from './shared';

const tint = { 1: colors.blueTint, 2: colors.orangeTint } as const;

export function DotsBoard({ state, playerOf, onMove, size, names }: BoardProps<DotsState>) {
  const playing = dotsAndBoxes.outcome(state).status === 'playing';
  const pad = 30;
  const inner = size - pad * 2 - 6;
  const sp = inner / SIZE;
  const hit = 36; // tap target thickness; the drawn line is thinner
  const dot = 14;

  const edges = state.edges.map((owner, id) => {
    const horiz = id < H_EDGES;
    const k = horiz ? id : id - H_EDGES;
    const row = horiz ? Math.floor(k / SIZE) : Math.floor(k / (SIZE + 1));
    const col = horiz ? k % SIZE : k % (SIZE + 1);
    const x = pad + col * sp;
    const y = pad + row * sp;
    const who = owner === null ? null : playerOf(owner);
    const box = horiz
      ? { left: x, top: y - hit / 2, width: sp, height: hit }
      : { left: x - hit / 2, top: y, width: hit, height: sp };
    const thick = who ? 8 : 4;
    return (
      <Pressable
        key={id}
        disabled={owner !== null || !playing}
        onPress={() => {
          tick();
          onMove(state.turn, id);
        }}
        accessibilityRole="button"
        accessibilityLabel={`${horiz ? 'Across' : 'Down'} line, row ${row + 1}, column ${col + 1}${who ? `, drawn by ${names[who - 1]}` : ''}`}
        style={[{ position: 'absolute', alignItems: 'center', justifyContent: 'center' }, box]}
      >
        <View
          style={{
            width: horiz ? sp : thick,
            height: horiz ? thick : sp,
            borderRadius: thick / 2,
            backgroundColor: who ? playerSwatch(who).fill : colors.line,
          }}
        />
      </Pressable>
    );
  });

  return (
    <BoardFrame style={{ width: size, height: size }}>
      {state.boxes.map((owner, i) => {
        if (owner === null) return null;
        const who = playerOf(owner);
        return (
          <View
            key={i}
            style={{
              position: 'absolute',
              left: pad + (i % SIZE) * sp,
              top: pad + Math.floor(i / SIZE) * sp,
              width: sp,
              height: sp,
              backgroundColor: tint[who],
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Mark player={who} size={Math.round(sp * 0.36)} />
          </View>
        );
      })}
      {edges}
      {Array.from({ length: (SIZE + 1) ** 2 }, (_, i) => (
        <View
          key={i}
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: pad + (i % (SIZE + 1)) * sp - dot / 2,
            top: pad + Math.floor(i / (SIZE + 1)) * sp - dot / 2,
            width: dot,
            height: dot,
            borderRadius: dot / 2,
            backgroundColor: colors.ink,
          }}
        />
      ))}
    </BoardFrame>
  );
}
