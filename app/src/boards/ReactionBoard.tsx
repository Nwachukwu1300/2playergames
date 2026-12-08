import { useEffect, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { Outcome, Seat } from '../engine/core';
import { DuelResult, DuelState, DuelView, HUMAN_MS } from '../engine/games/reactionDuel';
import { colors, fonts, Player, swatches } from '../theme/tokens';
import { BoardFrame, BoardProps, noBrowserGestures, tick, useFrames, useTouches } from './shared';

/** Board height for its width, the same shape as the Pong and Air Hockey fields. */
const TALL = 1300 / 900;

const resultText = (r: DuelResult) => (r === 'early' ? 'False start!' : r === 'slow' ? 'Too slow' : r === null ? '' : `${r} ms`);

/**
 * Reaction Duel. Tap Ready, wait, and tap the moment GO shows. Each phone times its own reaction from the moment it
 * drew GO, so lag decides nothing. On a shared phone each player taps their own half, both at once if they like.
 */
export function ReactionBoard({ state: fromSnap, outcome, me, playerOf, size, names, faceToFace, rt }: BoardProps<DuelState | DuelView>) {
  const s = useFrames<DuelState | DuelView>(rt) ?? fromSnap;
  const height = Math.round(size * TALL);
  const seatOf = (p: Player): Seat => (playerOf(1) === p ? 1 : 2);
  const bottom: Player = me ?? 1;
  const top: Player = bottom === 1 ? 2 : 1;
  // When this phone drew GO. The board is rebuilt every round, so it starts empty.
  const shownAt = useRef<number | null>(null);
  // Shown at once: the referee may take a moment to count it (it holds the clock for a second as play starts).
  const [readied, setReadied] = useState({ 1: false, 2: false });
  useEffect(() => {
    if (s.phase === 'go' && shownAt.current === null) shownAt.current = performance.now();
  }, [s.phase]);

  const playing = outcome.status === 'playing';
  const tap = (p: Player) => {
    const seat = seatOf(p);
    if (!rt || !playing || s.result[seat] !== null) return;
    tick();
    if (s.phase === 'ready') {
      if (!s.ready[seat]) rt.input(p, 'ready');
      setReadied((r) => ({ ...r, [p]: true }));
      return;
    }
    // Before GO showed here, any tap is a false start, even if the referee has already sent it.
    if (s.phase === 'wait' || shownAt.current === null) return rt.input(p, 'early');
    const ms = performance.now() - shownAt.current;
    rt.input(p, ms < HUMAN_MS ? 'early' : { tap: ms });
  };
  // VoiceOver and TalkBack double-tap a panel instead of touching it.
  const tapTop = () => tap(top);
  const tapBottom = () => tap(bottom);
  const touch = useTouches((_x, y) => me ?? (y > height / 2 ? bottom : top), { down: tap });

  const panelText = (p: Player) => {
    const seat = seatOf(p);
    const rival = names[(p === 1 ? 2 : 1) - 1];
    const mine = s.result[seat];
    const go = s.phase === 'go' && playing && mine === null;
    let big: string;
    let small = '';
    const ready = s.ready[seat] || readied[p];
    if (!playing) {
      big = resultText(mine) || '—';
      small = winnerLine(outcome, seat);
      // On two phones only your half shows, so say how the rival did.
      if (me !== null) small += ` · ${rival}: ${resultText(s.result[seat === 1 ? 2 : 1]) || '—'}`;
    } else if (s.phase === 'ready') {
      big = ready ? 'Ready!' : 'Tap when ready';
      small = ready ? `Waiting for ${rival}…` : `${names[p - 1]}, tap here`;
    } else if (mine !== null) {
      big = resultText(mine);
      small = `Waiting for ${rival}…`;
    } else if (go) {
      big = 'TAP!';
    } else {
      big = 'Wait for it…';
      small = 'Tap before GO and you lose the round';
    }
    return { p, name: names[p - 1], big, small, go };
  };

  return (
    <BoardFrame style={{ width: size }}>
      <View {...touch} style={[{ height }, noBrowserGestures]}>
        {me === null && <Panel {...panelText(top)} flipped={faceToFace} onA11yTap={tapTop} />}
        {me === null && <View style={{ height: 3, backgroundColor: colors.ink }} />}
        <Panel {...panelText(bottom)} flipped={false} onA11yTap={tapBottom} />
      </View>
    </BoardFrame>
  );
}

/** One player's half. A component, not a render helper, so the tap handler stays an event handler. */
function Panel({ p, name, big, small, go, flipped, onA11yTap }: { p: Player; name: string; big: string; small: string; go: boolean; flipped: boolean; onA11yTap: () => void }) {
  return (
    <View
      accessible
      accessibilityRole="button"
      accessibilityLabel={`${name}: ${big}. ${small}`}
      onAccessibilityTap={onA11yTap}
      style={{
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        padding: 16,
        backgroundColor: go ? swatches.sunny.fill : p === 1 ? colors.blueTint : colors.orangeTint,
        transform: flipped ? [{ rotate: '180deg' }] : [],
      }}
    >
      <Text allowFontScaling={false} style={{ fontFamily: fonts.display, fontSize: go ? 72 : 34, color: colors.ink, textAlign: 'center' }}>{big}</Text>
      {small ? <Text style={{ fontFamily: fonts.bodyBold, fontSize: 15, color: colors.muted, textAlign: 'center' }}>{small}</Text> : null}
    </View>
  );
}

function winnerLine(o: Outcome, seat: Seat): string {
  if (o.status === 'draw') return 'Draw. Replay the round!';
  return o.status === 'win' && o.winner === seat ? 'You win the round!' : 'Round lost';
}
