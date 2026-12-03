import { Outcome, Seat } from '../core';
import { clamp, isNum, rand, RealtimeGame } from '../realtime';

const HZ = 60;
/** Go shows this long after both are ready: a random 1.5 to 4.5 s, so nobody can count it. */
const WAIT_MIN = 1.5 * HZ;
const WAIT_SPAN = 3 * HZ;
/** After Go, this long to tap before you count as too slow. */
const TAP_TICKS = 3 * HZ;
/** Faster than this nobody reacts; they guessed. Counts as a false start. */
export const HUMAN_MS = 100;
/** Slack for the referee's own timing (its 50 ms wake, a phone's frame and send intervals) when it checks a claimed time. */
const CLOCK_SLACK_MS = 120;

/** A player's round: their reaction time in ms, a false start, too slow, or nothing yet. */
export type DuelResult = number | 'early' | 'slow' | null;
export type DuelState = {
  phase: 'ready' | 'wait' | 'go';
  ready: { 1: boolean; 2: boolean };
  /** Ticks since the round began. */
  tick: number;
  /** The tick Go shows; hidden from the phones. */
  goAt: number;
  result: { 1: DuelResult; 2: DuelResult };
  seed: number;
};
/** Ready (before the wait), a tap before your own Go showed, or how long after your Go you tapped. */
export type DuelInput = 'ready' | 'early' | { tap: number };
/** What a phone may see: not when Go comes, and not the rival's time until the round is decided. */
export type DuelView = Omit<DuelState, 'goAt' | 'seed'>;

const other = (seat: Seat): Seat => (seat === 1 ? 2 : 1);
const isTap = (i: unknown): i is { tap: number } => !!i && typeof i === 'object' && isNum((i as { tap: unknown }).tap);

export const reactionDuel: RealtimeGame<DuelState, DuelInput, DuelView> = {
  id: 'react',
  version: 1,
  hz: HZ,

  setup: (seed) => ({ phase: 'ready', ready: { 1: false, 2: false }, tick: 0, goAt: 0, result: { 1: null, 2: null }, seed }),

  step(s, inputs) {
    if (reactionDuel.outcome(s).status !== 'playing') return s;
    const tick = s.tick + 1;
    if (s.phase === 'ready') {
      const ready = { 1: s.ready[1] || inputs[1] === 'ready', 2: s.ready[2] || inputs[2] === 'ready' };
      if (!ready[1] || !ready[2]) return { ...s, tick, ready };
      const [r] = rand(s.seed);
      return { ...s, tick, ready, phase: 'wait', goAt: tick + WAIT_MIN + Math.floor(r * WAIT_SPAN) };
    }
    const phase = s.phase === 'wait' && tick >= s.goAt ? 'go' : s.phase;
    const result = { ...s.result };
    for (const seat of [1, 2] as const) {
      const i = inputs[seat];
      if (result[seat] !== null || i === null || i === 'ready') continue;
      // A tap claimed before the referee even sent Go can't be honest either.
      if (i === 'early' || s.phase === 'wait') result[seat] = 'early';
      else result[seat] = i.tap < HUMAN_MS ? 'early' : i.tap;
    }
    if (phase === 'go' && tick - s.goAt >= TAP_TICKS) for (const seat of [1, 2] as const) result[seat] ??= 'slow';
    return { ...s, tick, phase, result };
  },

  outcome(s): Outcome {
    const { 1: a, 2: b } = s.result;
    // A false start loses at once, whatever the rival is doing.
    if (a === 'early' || b === 'early') return a === b ? { status: 'draw' } : { status: 'win', winner: a === 'early' ? 2 : 1 };
    if (a === null || b === null) return { status: 'playing', toMove: [1, 2] };
    if (a === b) return { status: 'draw' }; // both too slow, or the same time to the ms
    if (a === 'slow' || b === 'slow') return { status: 'win', winner: a === 'slow' ? 2 : 1 };
    return { status: 'win', winner: a < b ? 1 : 2 };
  },

  view(s, seat) {
    const { goAt: _goAt, seed: _seed, ...rest } = s;
    if (reactionDuel.outcome(s).status !== 'playing') return rest;
    return { ...rest, result: { ...s.result, [other(seat)]: null } };
  },

  /**
   * The referee's own clock check on a claimed time. Go reached this phone no sooner than `lag` ticks ago (its recent
   * round trip), so a tap can't have come sooner after it than the time since Go minus that. A claim faster than that
   * is lifted to it: a modified app can't shave off more than its own lag, and an honest phone in a lag spike gets a
   * slightly slower time instead of losing. A tap that arrives before the referee has sent GO is a false start
   * whatever tick it is for: no honest phone can send one, and one aimed past GO would otherwise skip this check.
   */
  received(s, _seat, i, lag) {
    if (!isTap(i)) return i;
    if (s.phase !== 'go') return 'early';
    const since = ((s.tick - s.goAt - lag) * 1000) / HZ - CLOCK_SLACK_MS;
    return { tap: Math.max(i.tap, Math.round(since)) };
  },

  isState(d): d is DuelState {
    const s = d as DuelState;
    const res = (r: unknown) => r === null || r === 'early' || r === 'slow' || isNum(r);
    return !!s && ['ready', 'wait', 'go'].includes(s.phase) && typeof s.ready?.[1] === 'boolean' && typeof s.ready?.[2] === 'boolean' && [s.tick, s.goAt, s.seed].every(Number.isInteger) && res(s.result?.[1]) && res(s.result?.[2]);
  },

  input(d) {
    if (d === 'ready' || d === 'early') return d;
    return isTap(d) ? { tap: Math.round(clamp(d.tap, 0, 10_000)) } : null;
  },
};
