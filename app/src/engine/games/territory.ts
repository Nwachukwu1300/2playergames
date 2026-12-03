import { Game, Outcome, Seat } from '../core';

/** Territory Wars (original): place tiles on a 7x7 grid; a rival group with no empty square touching it flips to you. */
export const SIZE = 7;
export const CELLS = SIZE * SIZE;
/** Tiles each player places; the game ends after both have placed them all. */
export const TILES = 20;

export type TerritoryCell = 0 | Seat;
export type TerritoryState = { board: TerritoryCell[]; placed: number; turn: Seat };
/** Cell index 0 to 48, row by row. */
export type TerritoryMove = number;

const other = (s: Seat): Seat => (s === 1 ? 2 : 1);

export function neighbours(i: number): number[] {
  const r = Math.floor(i / SIZE);
  const c = i % SIZE;
  const out: number[] = [];
  if (r > 0) out.push(i - SIZE);
  if (r < SIZE - 1) out.push(i + SIZE);
  if (c > 0) out.push(i - 1);
  if (c < SIZE - 1) out.push(i + 1);
  return out;
}

/** The connected same-colour group containing `start`, and whether any empty square touches it. */
function group(board: TerritoryCell[], start: number): { cells: number[]; free: boolean } {
  const who = board[start];
  const cells = [start];
  const seen = new Set(cells);
  let free = false;
  for (let k = 0; k < cells.length; k++) {
    for (const n of neighbours(cells[k])) {
      if (board[n] === 0) free = true;
      else if (board[n] === who && !seen.has(n)) {
        seen.add(n);
        cells.push(n);
      }
    }
  }
  return { cells, free };
}

/** Places a tile and flips trapped rival groups next to it. `legal` is false for an empty-handed self-trap. */
export function place(board: TerritoryCell[], seat: Seat, cell: number): { board: TerritoryCell[]; legal: boolean } {
  const b = board.slice();
  b[cell] = seat;
  let captured = false;
  for (const n of neighbours(cell)) {
    if (b[n] !== other(seat)) continue;
    const g = group(b, n);
    if (g.free) continue;
    for (const x of g.cells) b[x] = seat;
    captured = true;
  }
  return { board: b, legal: board[cell] === 0 && (captured || group(b, cell).free) };
}

const legalCells = (s: TerritoryState) => s.board.flatMap((c, i) => (c === 0 && place(s.board, s.turn, i).legal ? [i] : []));

export const count = (board: TerritoryCell[], seat: Seat) => board.filter((c) => c === seat).length;

export const territory: Game<TerritoryState, TerritoryMove> = {
  id: 'territory',
  version: 1,

  setup: () => ({ board: Array(CELLS).fill(0), placed: 0, turn: 1 }),

  moves(s, seat) {
    if (seat !== s.turn || this.outcome(s).status !== 'playing') return [];
    return legalCells(s);
  },

  apply(s, seat, move) {
    return { board: place(s.board, seat, move).board, placed: s.placed + 1, turn: other(seat) };
  },

  outcome(s): Outcome {
    if (s.placed < TILES * 2 && legalCells(s).length > 0) return { status: 'playing', toMove: [s.turn] };
    const a = count(s.board, 1);
    const b = count(s.board, 2);
    return a === b ? { status: 'draw' } : { status: 'win', winner: a > b ? 1 : 2 };
  },

  // Nothing is hidden.
  view: (s) => s,

  isState(d): d is TerritoryState {
    const s = d as TerritoryState;
    return (
      !!s &&
      Array.isArray(s.board) &&
      s.board.length === CELLS &&
      s.board.every((c) => c === 0 || c === 1 || c === 2) &&
      Number.isInteger(s.placed) &&
      s.placed >= 0 &&
      s.placed <= TILES * 2 &&
      (s.turn === 1 || s.turn === 2)
    );
  },
};
