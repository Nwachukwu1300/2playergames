import { Text, View } from 'react-native';
import { Seat } from '../engine/core';
import { GOAL_W, H, HockeyState, MALLET_R, PUCK_R, W } from '../engine/games/airHockey';
import { colors, fonts, Player, playerSwatch, swatches } from '../theme/tokens';
import { BoardFrame, BoardProps, noBrowserGestures, useFrames, useTouches } from './shared';

const BORDER = 3;

/** Air Hockey rink, drawn like its logo. Drag anywhere on your half to move your mallet. */
export function HockeyBoard({ state: fromSnap, me, playerOf, size, faceToFace, rt }: BoardProps<HockeyState>) {
  const s = useFrames<HockeyState>(rt) ?? fromSnap;
  const inner = size - BORDER * 2;
  const k = inner / W;
  const height = H * k;
  // Your side (Player 1's on a shared phone) is at the bottom. Seat 1 defends the bottom goal, so turn the rink when you hold seat 2.
  const bottom: Player = me ?? 1;
  const bottomSeat: Seat = playerOf(1) === bottom ? 1 : 2;
  const flip = bottomSeat === 2;
  const sx = (x: number) => (flip ? W - x : x) * k;
  const sy = (y: number) => (flip ? H - y : y) * k;

  const touch = useTouches((_x, y) => me ?? (y > height / 2 ? bottom : bottom === 1 ? 2 : 1), {
    move: (p, x, y) => rt?.input(p, { x: (flip ? inner - x : x) / k, y: (flip ? height - y : y) / k }),
  });

  const mallet = (seat: Seat) => {
    const r = MALLET_R * k;
    const sw = playerSwatch(playerOf(seat));
    return (
      <View
        key={`mallet-${seat}`}
        style={{ position: 'absolute', left: sx(s.mallets[seat].x) - r, top: sy(s.mallets[seat].y) - r, width: r * 2, height: r * 2, borderRadius: r, borderWidth: 3, borderColor: colors.ink, backgroundColor: sw.fill, alignItems: 'center', justifyContent: 'center' }}
      >
        <View style={{ width: r * 0.9, height: r * 0.9, borderRadius: r, borderWidth: 2, borderColor: colors.ink, backgroundColor: sw.lip }} />
      </View>
    );
  };
  const score = (seat: Seat) => {
    const atBottom = seat === bottomSeat;
    return (
      <Text
        key={`score-${seat}`}
        allowFontScaling={false}
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          textAlign: 'center',
          top: atBottom ? height / 2 + 34 : height / 2 - 94,
          fontFamily: fonts.display,
          fontSize: 48,
          lineHeight: 60,
          color: colors.muted,
          transform: !atBottom && faceToFace ? [{ rotate: '180deg' }] : [],
        }}
      >
        {s.score[seat]}
      </Text>
    );
  };
  const pr = PUCK_R * k;
  const ring = 150 * k;
  const goal = GOAL_W * k;
  const pink = swatches.bubblegum.fill;

  return (
    <BoardFrame style={{ width: size }}>
      <View
        {...touch}
        accessible
        accessibilityLabel={`Air Hockey. ${s.score[bottomSeat]} to ${s.score[bottomSeat === 1 ? 2 : 1]}. Drag on your half to move your mallet.`}
        style={[{ width: inner, height }, noBrowserGestures]}
      >
        <View style={{ position: 'absolute', top: height / 2 - 1.5, left: 0, right: 0, height: 3, backgroundColor: pink }} />
        <View style={{ position: 'absolute', top: height / 2 - ring / 2, left: inner / 2 - ring / 2, width: ring, height: ring, borderRadius: ring / 2, borderWidth: 3, borderColor: pink }} />
        {[0, height - 10].map((top) => (
          <View key={top} style={{ position: 'absolute', top, left: inner / 2 - goal / 2, width: goal, height: 10, borderRadius: 4, backgroundColor: colors.ink }} />
        ))}
        {score(1)}
        {score(2)}
        {mallet(1)}
        {mallet(2)}
        <View style={{ position: 'absolute', left: sx(s.puck.x) - pr, top: sy(s.puck.y) - pr, width: pr * 2, height: pr * 2, borderRadius: pr, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ width: pr * 0.7, height: pr * 0.4, borderRadius: pr, backgroundColor: 'rgba(255,255,255,0.35)', marginTop: -pr * 0.4 }} />
        </View>
      </View>
    </BoardFrame>
  );
}
