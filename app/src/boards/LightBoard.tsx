import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Svg, { G, Line, Path, Polyline, Rect } from 'react-native-svg';
import { Seat } from '../engine/core';
import { CRYSTAL, LAMP, LightState, Mirror, N, trace } from '../engine/games/lightVsShadow';
import { Chunky } from '../components/Chunky';
import { colors, fonts, playerSwatch, swatches } from '../theme/tokens';
import { BoardFrame, BoardProps, tick } from './shared';

const NIGHT = '#2E2A6B';
const other = (m: Mirror): Mirror => (m === '/' ? '\\' : '/');

export function LightBoard({ state, outcome, me, playerOf, onMove, size }: BoardProps<LightState>) {
  const [pick, setPick] = useState<Mirror>('/');
  const myTurn = outcome.status === 'playing' && (me === null || playerOf(state.turn) === me);
  // Player 1's lamp sits at the bottom; turn the board so this phone's player does.
  const flip = playerOf(1) !== (me ?? 1);
  // One ring of cells round the grid holds the lamps and crystals.
  const u = size / (N + 2);
  const px = (r: number, c: number) => `${(c + 1.5) * u},${(r + 1.5) * u}`;
  const seats: Seat[] = [1, 2];
  const winner = outcome.status === 'win' ? outcome.winner : null;

  return (
    <View style={{ alignItems: 'center', gap: 14 }}>
      <BoardFrame color={NIGHT} style={{ width: size, height: size, transform: flip ? [{ rotate: '180deg' }] : [] }}>
        <Svg width={size} height={size} style={{ position: 'absolute' }}>
          {state.cells.map((_, i) => (
            <Rect key={i} x={((i % N) + 1) * u + 1} y={(Math.floor(i / N) + 1) * u + 1} width={u - 2} height={u - 2} rx={u * 0.18} fill="rgba(255,255,255,0.08)" />
          ))}
          {seats.map((seat) => {
            const { points, hit } = trace(state.cells, seat);
            const fill = playerSwatch(playerOf(seat)).fill;
            const line = points.map(([r, c]) => px(r, c)).join(' ');
            return (
              <Polyline key={seat} points={line} fill="none" stroke={hit ? swatches.sunny.fill : fill} strokeWidth={winner === seat ? u * 0.22 : u * 0.12} strokeLinejoin="round" strokeLinecap="round" opacity={0.9} />
            );
          })}
          {state.cells.map((x, i) => {
            if (!x) return null;
            const [cx, cy] = [((i % N) + 1.5) * u, (Math.floor(i / N) + 1.5) * u];
            const h = u * 0.36;
            if (x === '#') return <Rect key={i} x={cx - h} y={cy - h} width={h * 2} height={h * 2} rx={u * 0.12} fill="#8C86B8" stroke={colors.inkLip} strokeWidth={3} />;
            const d = x === '/' ? [cx - h, cy + h, cx + h, cy - h] : [cx - h, cy - h, cx + h, cy + h];
            return <Line key={i} x1={d[0]} y1={d[1]} x2={d[2]} y2={d[3]} stroke={colors.white} strokeWidth={u * 0.14} strokeLinecap="round" />;
          })}
          {seats.map((seat) => {
            const sw = playerSwatch(playerOf(seat));
            const lamp = LAMP[seat];
            const cr = CRYSTAL[seat];
            const [lx, ly] = [(lamp.c + 1.5) * u, (lamp.r + 1.5) * u];
            const [kx, ky] = [(cr.c + 1.5) * u, (cr.r + 1.5) * u];
            const k = u * 0.34;
            return (
              <G key={seat}>
                <Rect x={lx - k} y={ly - k} width={k * 2} height={k * 2} rx={playerOf(seat) === 1 ? k : k * 0.5} fill={sw.fill} stroke={colors.ink} strokeWidth={3} />
                <Path d={`M${kx} ${ky - k} L${kx + k} ${ky} L${kx} ${ky + k} L${kx - k} ${ky} Z`} fill={sw.fill} stroke={colors.white} strokeWidth={3} />
              </G>
            );
          })}
        </Svg>
        {state.cells.map((x, i) => {
          const r = Math.floor(i / N);
          const c = i % N;
          return (
            <Pressable
              key={i}
              disabled={!myTurn || x === '#'}
              onPress={() => {
                tick();
                onMove(state.turn, { cell: i, mirror: x ? other(x as Mirror) : pick });
              }}
              accessibilityRole="button"
              accessibilityLabel={`Row ${r + 1}, column ${c + 1}, ${x === '#' ? 'rock' : x ? 'mirror, tap to flip' : 'empty'}`}
              style={{ position: 'absolute', left: (c + 1) * u, top: (r + 1) * u, width: u, height: u }}
            />
          );
        })}
      </BoardFrame>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Text style={{ fontFamily: fonts.bodyBold, color: colors.muted, fontSize: 14 }}>New mirror</Text>
        {(['/', '\\'] as const).map((m) => (
          <Chunky
            key={m}
            fill={pick === m ? swatches.sunny.fill : colors.white}
            radius={14}
            onPress={() => setPick(m)}
            accessibilityRole="radio"
            accessibilityState={{ selected: pick === m }}
            accessibilityLabel={m === '/' ? 'Slash mirror' : 'Backslash mirror'}
            contentStyle={{ width: 52, height: 44, alignItems: 'center', justifyContent: 'center' }}
          >
            <Svg width={26} height={26}>
              <Line x1={m === '/' ? 3 : 23} y1={23} x2={m === '/' ? 23 : 3} y2={3} stroke={colors.ink} strokeWidth={4} strokeLinecap="round" />
            </Svg>
          </Chunky>
        ))}
      </View>
      <Text style={{ fontFamily: fonts.body, color: colors.muted, fontSize: 13, textAlign: 'center' }}>
        Tap a square to set a mirror, or a mirror to flip it. Bend your beam into the rival&apos;s diamond.
      </Text>
    </View>
  );
}
