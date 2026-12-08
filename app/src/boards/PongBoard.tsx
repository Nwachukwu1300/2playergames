import { Text, View } from 'react-native';
import { Seat } from '../engine/core';
import { BALL_R, H, PADDLE_GAP, PADDLE_H, PADDLE_W, PongState, W } from '../engine/games/pong';
import { colors, fonts, Player, playerSwatch, swatches } from '../theme/tokens';
import { BoardFrame, BoardProps, noBrowserGestures, useFrames, useTouches } from './shared';

const BORDER = 3;

/** Pong field. Slide anywhere on your half to move your paddle. */
export function PongBoard({ state: fromSnap, me, playerOf, size, faceToFace, rt }: BoardProps<PongState>) {
  const s = useFrames<PongState>(rt) ?? fromSnap;
  const inner = size - BORDER * 2;
  const k = inner / W;
  const height = H * k;
  // Your side (Player 1's on a shared phone) is at the bottom. Seat 1 defends the bottom of the field, so turn it when you hold seat 2.
  const bottom: Player = me ?? 1;
  const bottomSeat: Seat = playerOf(1) === bottom ? 1 : 2;
  const flip = bottomSeat === 2;
  const sx = (x: number) => (flip ? W - x : x) * k;
  const sy = (y: number) => (flip ? H - y : y) * k;

  const touch = useTouches((_x, y) => me ?? (y > height / 2 ? bottom : bottom === 1 ? 2 : 1), {
    move: (p, x) => rt?.input(p, (flip ? inner - x : x) / k),
  });

  const paddle = (seat: Seat) => {
    const w = PADDLE_W * k;
    const h = PADDLE_H * k;
    const y = seat === 1 ? H - PADDLE_GAP : PADDLE_GAP;
    return (
      <View
        key={`paddle-${seat}`}
        style={{ position: 'absolute', left: sx(s.paddles[seat]) - w / 2, top: sy(y) - h / 2, width: w, height: h, borderRadius: h / 2, borderWidth: 3, borderColor: colors.ink, backgroundColor: playerSwatch(playerOf(seat)).fill }}
      />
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
          top: atBottom ? height / 2 + 10 : height / 2 - 70,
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
  const r = BALL_R * k;

  return (
    <BoardFrame style={{ width: size }}>
      <View
        {...touch}
        accessible
        accessibilityLabel={`Pong. ${s.score[bottomSeat]} to ${s.score[bottomSeat === 1 ? 2 : 1]}. Slide on your half to move your paddle.`}
        style={[{ width: inner, height }, noBrowserGestures]}
      >
        <View style={{ position: 'absolute', top: height / 2 - 2, left: 0, right: 0, flexDirection: 'row', justifyContent: 'space-evenly' }}>
          {Array.from({ length: 12 }, (_, i) => (
            <View key={i} style={{ width: inner / 30, height: 4, borderRadius: 2, backgroundColor: colors.line }} />
          ))}
        </View>
        {score(1)}
        {score(2)}
        {paddle(1)}
        {paddle(2)}
        <View style={{ position: 'absolute', left: sx(s.ball.x) - r, top: sy(s.ball.y) - r, width: r * 2, height: r * 2, borderRadius: r, borderWidth: 3, borderColor: colors.ink, backgroundColor: swatches.sunny.fill }} />
      </View>
    </BoardFrame>
  );
}
