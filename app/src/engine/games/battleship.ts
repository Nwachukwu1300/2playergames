import { Game, Outcome, Seat } from '../core';

/**
 * Battleship: both players place a fleet in secret, then take turns firing at the rival's 10x10 grid.
 * Ships may touch. Turns alternate whether a shot hits or not. Sink the whole fleet to win.
 */
export const SIZE = 10;
export const CELLS = SIZE * SIZE;
export const FLEET = [5, 4, 3, 3, 2] as const;

export type ShipPlacement = { r: number; c: number; across: boolean };
export type BattleshipMove = { fleet: ShipPlacement[] } | { shot: number };
/** A ship is its cells, in order. */
export type Ship = number[];
export type BattleshipState = {
  fleets: { 1: Ship[] | null; 2: Ship[] | null };
  /** Cells each seat has fired at on the rival's grid. */
  shots: { 1: number[]; 2: number[] };
  turn: Seat;
};

/** What one seat may see. The rival's ships appear only once sunk, or all of them once the game is over. */
export type BattleshipView = {
  mine: Ship[] | null;
  /** The rival's shots at my grid. */
  atMe: number[];
  /** My shots at the rival's grid, and whether each hit. */
  myShots: { cell: number; hit: boolean }[];
  sunk: Ship[];
  rivalReady: boolean;
  /** The rival's fleet, only after the game ends. */
  rival: Ship[] | null;
  turn: Seat;
};

const other = (s: Seat): Seat => (s === 1 ? 2 : 1);
const isInt = (x: unknown, lo: number, hi: number): x is number => Number.isInteger(x) && (x as number) >= lo && (x as number) <= hi;

/** The cells a ship covers, or null if it runs off the grid. */
export function shipCells({ r, c, across }: ShipPlacement, length: number): Ship | null {
  if (!isInt(r, 0, SIZE - 1) || !isInt(c, 0, SIZE - 1) || typeof across !== 'boolean') return null;
  if ((across ? c : r) + length > SIZE) return null;
  return Array.from({ length }, (_, i) => (across ? r * SIZE + c + i : (r + i) * SIZE + c));
}

/** The fleet's ships, or null unless it is exactly the FLEET sizes, all on the grid, with no overlaps. */
export function fleetCells(fleet: unknown): Ship[] | null {
  if (!Array.isArray(fleet) || fleet.length !== FLEET.length) return null;
  const ships = fleet.map((p, i) => (p && typeof p === 'object' ? shipCells(p as ShipPlacement, FLEET[i]) : null));
  if (ships.some((s) => s === null)) return null;
  const all = (ships as Ship[]).flat();
  return new Set(all).size === all.length ? (ships as Ship[]) : null;
}

const allSunk = (ships: Ship[], shots: number[]) => ships.every((s) => s.every((c) => shots.includes(c)));
const placing = (s: BattleshipState) => s.fleets[1] === null || s.fleets[2] === null;

// Fleets for the random-play tests, since every possible fleet can't be listed (`check` decides real moves).
const SAMPLES: ShipPlacement[][] = [
  [0, 2, 4, 6, 8].map((r) => ({ r, c: 0, across: true })),
  [0, 2, 4, 6, 8].map((c) => ({ r: 0, c, across: false })),
];

export const battleship: Game<BattleshipState, BattleshipMove, BattleshipView> = {
  id: 'ship',
  version: 1,

  setup: () => ({ fleets: { 1: null, 2: null }, shots: { 1: [], 2: [] }, turn: 1 }),

  moves(s, seat) {
    const o = this.outcome(s);
    if (o.status !== 'playing' || !o.toMove.includes(seat)) return [];
    if (placing(s)) return SAMPLES.map((fleet) => ({ fleet }));
    return Array.from({ length: CELLS }, (_, i) => i)
      .filter((i) => !s.shots[seat].includes(i))
      .map((shot) => ({ shot }));
  },

  check(s, seat, move) {
    const m = move as Record<string, unknown> | null;
    if (!m || typeof m !== 'object') return null;
    if ('fleet' in m) {
      if (s.fleets[seat] !== null || !fleetCells(m.fleet)) return null;
      // Copy only the known fields, so nothing extra rides along into the saved state.
      return { fleet: (m.fleet as ShipPlacement[]).map(({ r, c, across }) => ({ r, c, across })) };
    }
    if ('shot' in m) {
      if (placing(s) || s.turn !== seat || !isInt(m.shot, 0, CELLS - 1) || s.shots[seat].includes(m.shot)) return null;
      return { shot: m.shot };
    }
    return null;
  },

  apply(s, seat, move) {
    if ('fleet' in move) return { ...s, fleets: { ...s.fleets, [seat]: fleetCells(move.fleet) } };
    return { ...s, shots: { ...s.shots, [seat]: [...s.shots[seat], move.shot] }, turn: other(seat) };
  },

  outcome(s): Outcome {
    if (placing(s)) return { status: 'playing', toMove: ([1, 2] as Seat[]).filter((x) => s.fleets[x] === null) };
    if (allSunk(s.fleets[2]!, s.shots[1])) return { status: 'win', winner: 1 };
    if (allSunk(s.fleets[1]!, s.shots[2])) return { status: 'win', winner: 2 };
    return { status: 'playing', toMove: [s.turn] };
  },

  view(s, seat) {
    const rival = s.fleets[other(seat)];
    const theirCells = new Set(rival?.flat() ?? []);
    const over = this.outcome(s).status !== 'playing';
    return {
      mine: s.fleets[seat],
      atMe: s.shots[other(seat)],
      myShots: s.shots[seat].map((cell) => ({ cell, hit: theirCells.has(cell) })),
      sunk: (rival ?? []).filter((ship) => ship.every((c) => s.shots[seat].includes(c))),
      rivalReady: rival !== null,
      rival: over ? rival : null,
      turn: s.turn,
    };
  },

  isState(d): d is BattleshipState {
    const s = d as BattleshipState;
    const shipsOk = (f: unknown) => {
      if (f === null) return true;
      if (!Array.isArray(f) || f.length !== FLEET.length) return false;
      const all = f.flat();
      return f.every((ship, i) => Array.isArray(ship) && ship.length === FLEET[i]) && all.every((c) => isInt(c, 0, CELLS - 1)) && new Set(all).size === all.length;
    };
    const shotsOk = (x: unknown) => Array.isArray(x) && x.every((c) => isInt(c, 0, CELLS - 1)) && new Set(x).size === x.length;
    return !!s && !!s.fleets && !!s.shots && shipsOk(s.fleets[1]) && shipsOk(s.fleets[2]) && shotsOk(s.shots[1]) && shotsOk(s.shots[2]) && (s.turn === 1 || s.turn === 2);
  },
};
