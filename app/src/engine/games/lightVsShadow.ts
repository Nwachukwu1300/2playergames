import { Game, Outcome, Seat } from '../core';
import { rand } from '../realtime';

export const N = 7;
/** Each turn sets one mirror; after this many with no hit the round is a draw. */
export const MAX_PLY = 40;
const ROCK_PAIRS = 3;

export type Mirror = '/' | '\\';
/** '#' is a rock: it stops any beam and can't be changed. */
export type Cell = Mirror | '#' | null;
export type LightState = { cells: Cell[]; turn: Seat; ply: number };
/** Put a mirror on an empty cell, or flip the one there. */
export type LightMove = { cell: number; mirror: Mirror };

/**
 * Lamps and crystals sit just off the grid, 180° apart. Each aims at the rival's crystal, not the rival's lamp:
 * light paths run both ways, so lamp-to-lamp would make both beams one path and always hit together.
 */
export const LAMP: Record<Seat, { r: number; c: number; dr: number }> = { 1: { r: N, c: 1, dr: -1 }, 2: { r: -1, c: N - 2, dr: 1 } };
export const CRYSTAL: Record<Seat, { r: number; c: number }> = { 1: { r: N, c: N - 3 }, 2: { r: -1, c: 2 } };

/** The beam's corners in grid coordinates (lamp first, off-grid exit or rock last), and whether it hits the rival's crystal. */
export function trace(cells: Cell[], seat: Seat): { points: [number, number][]; hit: boolean } {
  const lamp = LAMP[seat];
  const target = CRYSTAL[seat === 1 ? 2 : 1];
  let [r, c, dr, dc] = [lamp.r + lamp.dr, lamp.c, lamp.dr, 0];
  const points: [number, number][] = [[lamp.r, lamp.c]];
  // Edge-started beams can't loop (mirrors are reversible); the cap is only a backstop.
  for (let i = 0; i < 4 * N * N; i++) {
    if (r < 0 || r >= N || c < 0 || c >= N) {
      points.push([r, c]);
      return { points, hit: r === target.r && c === target.c };
    }
    const cell = cells[r * N + c];
    if (cell === '#') {
      points.push([r, c]);
      return { points, hit: false };
    }
    if (cell) {
      points.push([r, c]);
      [dr, dc] = cell === '/' ? [-dc, -dr] : [dc, dr];
    }
    r += dr;
    c += dc;
  }
  return { points, hit: false };
}

export const lightVsShadow: Game<LightState, LightMove> = {
  id: 'light',
  version: 1,

  /** Rocks come in pairs mirrored through the centre, in rows 1 to 5 so no lamp or crystal is walled off. */
  setup(seed = 1) {
    const cells: Cell[] = Array(N * N).fill(null);
    for (let placed = 0, x = 0; placed < ROCK_PAIRS; ) {
      [x, seed] = rand(seed);
      const i = N + Math.floor(x * N * (N - 2));
      if (cells[i] || i === (N * N - 1) / 2) continue;
      cells[i] = cells[N * N - 1 - i] = '#';
      placed++;
    }
    return { cells, turn: 1, ply: 0 };
  },

  moves(s, seat) {
    if (seat !== s.turn || this.outcome(s).status !== 'playing') return [];
    return s.cells.flatMap((x, cell) => (x === '#' ? [] : (['/', '\\'] as const).filter((m) => m !== x).map((mirror) => ({ cell, mirror }))));
  },

  apply(s, seat, { cell, mirror }) {
    return { cells: s.cells.map((x, i) => (i === cell ? mirror : x)), turn: seat === 1 ? 2 : 1, ply: s.ply + 1 };
  },

  outcome(s): Outcome {
    const mover: Seat = s.turn === 1 ? 2 : 1;
    const hit = (x: Seat) => trace(s.cells, x).hit;
    // One mirror can light both crystals; the player who set it wins.
    if (hit(mover)) return { status: 'win', winner: mover };
    if (hit(s.turn)) return { status: 'win', winner: s.turn };
    if (s.ply >= MAX_PLY) return { status: 'draw' };
    return { status: 'playing', toMove: [s.turn] };
  },

  view: (s) => s,

  isState(d): d is LightState {
    const s = d as LightState;
    return (
      !!s &&
      Array.isArray(s.cells) &&
      s.cells.length === N * N &&
      s.cells.every((x) => x === null || x === '/' || x === '\\' || x === '#') &&
      (s.turn === 1 || s.turn === 2) &&
      Number.isInteger(s.ply) &&
      s.ply >= 0 &&
      s.ply <= MAX_PLY &&
      s.turn === (s.ply % 2 === 0 ? 1 : 2)
    );
  },
};
