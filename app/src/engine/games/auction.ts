import { Game, Outcome, Seat } from '../core';
import { rand } from '../realtime';

/** Every lot is worth 1 to 8 points; the seed only shuffles the order they come up in. */
export const LOT_VALUES = [1, 2, 3, 4, 5, 6, 7, 8];
export const BUDGET = 20;

type PerSeat<T> = { 1: T; 2: T };

/**
 * Lots come up one at a time and everyone sees the whole list. Both bid in secret; the higher bid pays and takes the lot.
 * A tied bid sells nothing and costs nothing. Most points at the end wins, then most coins left.
 */
export type AuctionState = {
  lots: number[];
  /** Index of the lot up for sale; lots.length once the auction is over. */
  lot: number;
  coins: PerSeat<number>;
  points: PerSeat<number>;
  bids: PerSeat<number | null>;
  /** The last sale, so both players see what was bid. winner is null for a tie. */
  last: { bids: PerSeat<number>; winner: Seat | null } | null;
};
export type AuctionMove = number;

/** The rival's bid is never shown before both are in (and then the lot is already sold). */
export type AuctionView = Omit<AuctionState, 'bids'> & { mine: number | null; rivalIn: boolean };

const other = (seat: Seat): Seat => (seat === 1 ? 2 : 1);

function shuffle(values: number[], seed: number): number[] {
  const a = [...values];
  for (let i = a.length - 1; i > 0; i--) {
    const [r, next] = rand(seed);
    seed = next;
    const j = Math.floor(r * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export const auction: Game<AuctionState, AuctionMove, AuctionView> = {
  id: 'auction',
  version: 1,

  setup: (seed = 1) => ({
    lots: shuffle(LOT_VALUES, seed),
    lot: 0,
    coins: { 1: BUDGET, 2: BUDGET },
    points: { 1: 0, 2: 0 },
    bids: { 1: null, 2: null },
    last: null,
  }),

  moves(s, seat) {
    if (s.lot >= s.lots.length || s.bids[seat] !== null) return [];
    return Array.from({ length: s.coins[seat] + 1 }, (_, i) => i);
  },

  apply(s, seat, bid) {
    const bids = { ...s.bids, [seat]: bid };
    if (bids[other(seat)] === null) return { ...s, bids };
    const b = bids as PerSeat<number>;
    const winner: Seat | null = b[1] === b[2] ? null : b[1] > b[2] ? 1 : 2;
    const coins = { ...s.coins };
    const points = { ...s.points };
    if (winner) {
      coins[winner] -= b[winner];
      points[winner] += s.lots[s.lot];
    }
    return { ...s, lot: s.lot + 1, coins, points, bids: { 1: null, 2: null }, last: { bids: b, winner } };
  },

  outcome(s): Outcome {
    if (s.lot < s.lots.length) return { status: 'playing', toMove: ([1, 2] as Seat[]).filter((x) => s.bids[x] === null) };
    const score = (x: Seat) => s.points[x] * 1000 + s.coins[x];
    if (score(1) === score(2)) return { status: 'draw' };
    return { status: 'win', winner: score(1) > score(2) ? 1 : 2 };
  },

  view(s, seat) {
    const { bids, ...rest } = s;
    return { ...rest, mine: bids[seat], rivalIn: bids[other(seat)] !== null };
  },

  isState(d): d is AuctionState {
    const s = d as AuctionState;
    const int = (v: unknown, lo: number, hi: number) => Number.isInteger(v) && (v as number) >= lo && (v as number) <= hi;
    const pair = (p: PerSeat<unknown> | undefined, ok: (v: unknown) => boolean) => !!p && ok(p[1]) && ok(p[2]);
    return (
      !!s &&
      Array.isArray(s.lots) &&
      s.lots.every(Number.isInteger) &&
      [...s.lots].sort((a, b) => a - b).join() === LOT_VALUES.join() &&
      int(s.lot, 0, LOT_VALUES.length) &&
      pair(s.coins, (v) => int(v, 0, BUDGET)) &&
      pair(s.points, (v) => int(v, 0, 36)) &&
      pair(s.bids, (v) => v === null || int(v, 0, BUDGET)) &&
      (s.last === null || (pair(s.last?.bids, (v) => int(v, 0, BUDGET)) && [null, 1, 2].includes(s.last.winner)))
    );
  },
};
