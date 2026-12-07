import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Seat } from '../engine/core';
import { around, MAX_STEPS, monster, MONSTER, MonsterState, MonsterView, N, NEED, THIEF } from '../engine/games/monster';
import { colors, fonts, Player } from '../theme/tokens';
import { BoardFrame, BoardProps, Mark, tick } from './shared';

const ROOM = '#2E2A6B';
const FLOOR = '#47418F';
const CREAK = '#8C86B8';
const name = (i: number) => `${'ABCDE'[i % N]}${Math.floor(i / N) + 1}`;

/**
 * Built like the Auction pad: on a shared phone a cover screen sits before every secret choice, because the thief's
 * screen shows the creaks and where it stands. On two phones `state` is already this player's view.
 */
export function MonsterBoard({ state, outcome: o, me, playerOf, onMove, size, names, faceToFace }: BoardProps<MonsterState | MonsterView>) {
  const [uncovered, setUncovered] = useState(false);
  const seats: Seat[] = [THIEF, MONSTER];
  const mySeat = me === null ? null : seats.find((s) => playerOf(s) === me)!;
  const nameOf = (seat: Seat) => names[playerOf(seat) - 1];
  const playing = o.status === 'playing';

  // Shared phone: the thief chooses first, then the monster.
  const seat: Seat | null = mySeat ?? (playing ? ([...o.toMove].sort()[0] ?? null) : null);
  const active = playing && seat !== null && o.toMove.includes(seat) && (mySeat !== null || uncovered);
  // What to draw: this seat's view while choosing, the monster's (public) view on a cover, everything once over.
  const v: MonsterView =
    mySeat !== null ? (state as MonsterView) : monster.view(state as MonsterState, active && seat !== null ? seat : MONSTER);
  const targets = active && seat !== null ? new Set(seat === THIEF ? around(v.thief!) : around(v.noise!)) : new Set<number>();
  const cell = (size - 36) / N;

  const say = () => {
    if (!playing) return o.status === 'win' && o.winner === THIEF ? `${nameOf(THIEF)} got away with ${v.got} treasures!` : v.caught ? `Caught on ${name(v.thief!)}!` : 'Dawn! The monster wakes.';
    if (v.last) return v.last.hit ? '' : `The monster pounced on ${name(v.last.pounce)} and missed.`;
    return '';
  };
  const noiseText = v.noise === null ? 'All quiet.' : `A noise from ${name(v.noise)}!`;

  const grid = (
    <View
      style={{ width: cell * N, height: cell * N, flexDirection: 'row', flexWrap: 'wrap', borderRadius: 14, overflow: 'hidden', backgroundColor: ROOM, alignSelf: 'center' }}
      accessibilityLabel={`Room, ${N} by ${N}. ${v.loot.length} treasures left. ${noiseText}`}
    >
      {Array.from({ length: N * N }, (_, i) => {
        const loot = v.loot.includes(i);
        const creak = v.creaks.includes(i);
        const here = v.thief === i;
        const noisy = v.noise === i;
        const pounced = v.last?.pounce === i;
        const can = targets.has(i);
        const label = [name(i), here && 'thief', loot && 'treasure', creak && 'creaky board', noisy && 'noise', pounced && 'last pounce'].filter(Boolean).join(', ');
        return (
          <Pressable
            key={i}
            disabled={!can}
            accessibilityRole="button"
            accessibilityLabel={label}
            accessibilityState={{ disabled: !can }}
            onPress={() => {
              tick();
              setUncovered(false);
              onMove(seat!, i);
            }}
            style={{ width: cell, height: cell, padding: 3 }}
          >
            <View
              style={{
                flex: 1,
                borderRadius: 10,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: noisy ? colors.sunnyTint : creak ? CREAK : FLOOR,
                borderWidth: can ? 3 : 0,
                borderColor: colors.white,
              }}
            >
              {loot && <View style={{ width: cell * 0.32, height: cell * 0.32, transform: [{ rotate: '45deg' }], backgroundColor: '#FFD23F', borderWidth: 2, borderColor: colors.ink }} />}
              {here && <View style={{ position: 'absolute' }}><Mark player={playerOf(THIEF)} size={cell * 0.5} /></View>}
              {pounced && <Text style={{ position: 'absolute', fontFamily: fonts.display, fontSize: cell * 0.5, color: v.last!.hit ? '#FF4D4D' : colors.white }}>×</Text>}
            </View>
          </Pressable>
        );
      })}
    </View>
  );

  const header = (
    <>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {seats.map((s) => {
          const p = playerOf(s);
          return (
            <View key={s} accessible style={{ flex: 1, padding: 10, borderRadius: 18, backgroundColor: p === 1 ? colors.blueTint : colors.orangeTint }}>
              <Text numberOfLines={1} style={{ fontFamily: fonts.bodyHeavy, fontSize: 14, color: colors.ink }}>
                {nameOf(s)}
              </Text>
              <Text style={{ fontFamily: fonts.bodyBold, fontSize: 14, color: colors.muted }}>
                {s === THIEF ? `Thief · ${v.got} of ${NEED}` : `Monster · step ${v.steps} of ${MAX_STEPS}`}
              </Text>
            </View>
          );
        })}
      </View>
      <Text accessibilityLiveRegion="polite" style={{ fontFamily: fonts.bodyBold, fontSize: 14, color: colors.muted, textAlign: 'center' }}>
        {[say(), playing ? noiseText : ''].filter(Boolean).join(' ')}
      </Text>
    </>
  );

  if (!playing) {
    return (
      <BoardFrame style={{ width: size, padding: 18, gap: 12 }}>
        {header}
        {grid}
      </BoardFrame>
    );
  }

  if (mySeat !== null && !o.toMove.includes(mySeat)) {
    const rival = nameOf(mySeat === THIEF ? MONSTER : THIEF);
    const wait = mySeat === MONSTER ? `The monster sleeps. ${rival} is sneaking…` : `Waiting for ${rival}…`;
    return (
      <BoardFrame style={{ width: size, padding: 18, gap: 12 }}>
        {header}
        {grid}
        <Text style={{ fontFamily: fonts.bodyBold, fontSize: 15, color: colors.muted, textAlign: 'center' }}>{wait}</Text>
      </BoardFrame>
    );
  }

  const player: Player = playerOf(seat!);
  const who = names[player - 1];
  const flip = faceToFace && player === 2 ? [{ rotate: '180deg' }] : [];
  const role = seat === THIEF ? 'thief' : 'monster';

  if (!uncovered && mySeat === null) {
    return (
      <BoardFrame style={{ width: size, padding: 18, gap: 12, transform: flip }}>
        {header}
        <Pressable
          onPress={() => {
            tick();
            setUncovered(true);
          }}
          accessibilityRole="button"
          accessibilityLabel={`${who}, you are the ${role}. Tap when only you can see the screen.`}
          style={{ alignItems: 'center', gap: 10, paddingVertical: 12 }}
        >
          <Mark player={player} size={40} />
          <Text style={{ fontFamily: fonts.display, fontSize: 26, color: colors.ink, textAlign: 'center' }}>
            {who}, {seat === THIEF ? 'sneak' : 'pounce'}
          </Text>
          <Text style={{ fontFamily: fonts.bodyBold, fontSize: 15, color: colors.muted, textAlign: 'center' }}>Tap when only you can see.</Text>
        </Pressable>
      </BoardFrame>
    );
  }

  const hint =
    seat === THIEF
      ? `Tap a square next to you, or your own to stand still. Pale boards creak${v.noise !== null ? ', and the monster is listening' : ''}.`
      : `The thief is on ${name(v.noise!)} or about to step off it. Pounce on one square.`;
  return (
    <BoardFrame style={{ width: size, padding: 18, gap: 12, transform: flip }}>
      {header}
      {grid}
      <Text style={{ fontFamily: fonts.bodyBold, fontSize: 15, color: colors.muted, textAlign: 'center' }}>{hint}</Text>
    </BoardFrame>
  );
}
