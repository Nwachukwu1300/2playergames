import { Game, Outcome, Seat } from '../core';

export const PICKS = ['rock', 'paper', 'scissors'] as const;
export type Pick = (typeof PICKS)[number];

/** One round. Both pick at the same time; nobody sees the other's pick until both are in. */
export type RpsState = { picks: { 1: Pick | null; 2: Pick | null } };
export type RpsMove = Pick;

/** What one seat may see: their own pick, and the rival's only once both have picked. */
export type RpsView = { mine: Pick | null; theirs: Pick | null; rivalLockedIn: boolean };

const beats: Record<Pick, Pick> = { rock: 'scissors', paper: 'rock', scissors: 'paper' };
const other = (seat: Seat): Seat => (seat === 1 ? 2 : 1);

export const rockPaperScissors: Game<RpsState, RpsMove, RpsView> = {
  id: 'rps',
  version: 1,

  setup: () => ({ picks: { 1: null, 2: null } }),

  moves(s, seat) {
    return s.picks[seat] === null ? [...PICKS] : [];
  },

  apply(s, seat, move) {
    return { picks: { ...s.picks, [seat]: move } };
  },

  outcome(s): Outcome {
    const { 1: a, 2: b } = s.picks;
    if (a === null || b === null) {
      return { status: 'playing', toMove: ([1, 2] as Seat[]).filter((x) => s.picks[x] === null) };
    }
    if (a === b) return { status: 'draw' };
    return { status: 'win', winner: beats[a] === b ? 1 : 2 };
  },

  view(s, seat) {
    const theirs = s.picks[other(seat)];
    const bothIn = s.picks[seat] !== null && theirs !== null;
    return { mine: s.picks[seat], theirs: bothIn ? theirs : null, rivalLockedIn: theirs !== null };
  },

  isState(d): d is RpsState {
    const p = (d as RpsState)?.picks;
    const ok = (x: unknown) => x === null || PICKS.includes(x as Pick);
    return !!p && ok(p[1]) && ok(p[2]);
  },
};
