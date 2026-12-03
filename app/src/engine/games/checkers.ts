import { Game, Outcome, Seat } from '../core';

/**
 * English draughts on 8x8. Only the 32 dark squares are used, numbered row by row from the top.
 * Seat 1 starts at the bottom (rows 5 to 7) and moves first. Capturing is compulsory; men move and capture
 * forward only; kings move one square in any diagonal direction.
 */
export const SQUARES = 32;
/** Plies with no capture before the game is a draw (40 moves each). */
export const QUIET_LIMIT = 80;

/** 0 empty, 1 and 2 men of seat 1 and 2, 3 and 4 their kings. */
export type Piece = 0 | 1 | 2 | 3 | 4;
export type CheckersState = {
  board: Piece[];
  turn: Seat;
  /** After a jump that can continue, the square of the piece that must keep jumping. */
  chain: number | null;
  /** Plies since the last capture. */
  quiet: number;
};
export type CheckersMove = { from: number; to: number };

const other = (s: Seat): Seat => (s === 1 ? 2 : 1);
export const ownerOf = (p: Piece): Seat | 0 => (p === 0 ? 0 : p % 2 === 1 ? 1 : 2);
export const isKing = (p: Piece) => p >= 3;

export const rowOf = (sq: number) => Math.floor(sq / 4);
export const colOf = (sq: number) => 2 * (sq % 4) + (rowOf(sq) % 2 === 0 ? 1 : 0);
/** The square at row r, column c, or -1 when off the board or a light square. */
export const squareAt = (r: number, c: number) => (r < 0 || r > 7 || c < 0 || c > 7 || (r + c) % 2 === 0 ? -1 : r * 4 + Math.floor(c / 2));

function directions(p: Piece): number[] {
  if (isKing(p)) return [-1, 1];
  return ownerOf(p) === 1 ? [-1] : [1];
}

function stepsFrom(b: Piece[], sq: number): CheckersMove[] {
  const out: CheckersMove[] = [];
  for (const dr of directions(b[sq]))
    for (const dc of [-1, 1]) {
      const to = squareAt(rowOf(sq) + dr, colOf(sq) + dc);
      if (to !== -1 && b[to] === 0) out.push({ from: sq, to });
    }
  return out;
}

function jumpsFrom(b: Piece[], sq: number): CheckersMove[] {
  const me = ownerOf(b[sq]);
  const out: CheckersMove[] = [];
  for (const dr of directions(b[sq]))
    for (const dc of [-1, 1]) {
      const mid = squareAt(rowOf(sq) + dr, colOf(sq) + dc);
      const to = squareAt(rowOf(sq) + 2 * dr, colOf(sq) + 2 * dc);
      if (mid !== -1 && to !== -1 && b[to] === 0 && ownerOf(b[mid]) === other(me as Seat)) out.push({ from: sq, to });
    }
  return out;
}

function legal(s: CheckersState): CheckersMove[] {
  if (s.chain !== null) return jumpsFrom(s.board, s.chain);
  const mine = s.board.flatMap((p, sq) => (ownerOf(p) === s.turn ? [sq] : []));
  const jumps = mine.flatMap((sq) => jumpsFrom(s.board, sq));
  return jumps.length > 0 ? jumps : mine.flatMap((sq) => stepsFrom(s.board, sq));
}

export const checkers: Game<CheckersState, CheckersMove> = {
  id: 'checkers',
  version: 1,

  setup: () => ({
    board: Array.from({ length: SQUARES }, (_, sq) => (sq < 12 ? 2 : sq >= 20 ? 1 : 0)),
    turn: 1,
    chain: null,
    quiet: 0,
  }),

  moves(s, seat) {
    if (seat !== s.turn || this.outcome(s).status !== 'playing') return [];
    return legal(s);
  },

  apply(s, seat, { from, to }) {
    const board = s.board.slice();
    const piece = board[from];
    board[from] = 0;
    const jumped = Math.abs(rowOf(to) - rowOf(from)) === 2;
    if (jumped) board[squareAt((rowOf(from) + rowOf(to)) / 2, (colOf(from) + colOf(to)) / 2)] = 0;
    const crowned = !isKing(piece) && rowOf(to) === (seat === 1 ? 0 : 7);
    board[to] = crowned ? ((piece + 2) as Piece) : piece;
    // A jump continues with the same piece while it can, unless it was just crowned (that ends the move).
    const more = jumped && !crowned && jumpsFrom(board, to).length > 0;
    return { board, turn: more ? seat : other(seat), chain: more ? to : null, quiet: jumped ? 0 : s.quiet + 1 };
  },

  outcome(s): Outcome {
    if (s.quiet >= QUIET_LIMIT) return { status: 'draw' };
    // No pieces or no legal move loses.
    if (legal(s).length === 0) return { status: 'win', winner: other(s.turn) };
    return { status: 'playing', toMove: [s.turn] };
  },

  // Nothing is hidden.
  view: (s) => s,

  isState(d): d is CheckersState {
    const s = d as CheckersState;
    return (
      !!s &&
      Array.isArray(s.board) &&
      s.board.length === SQUARES &&
      s.board.every((p) => Number.isInteger(p) && p >= 0 && p <= 4) &&
      (s.turn === 1 || s.turn === 2) &&
      (s.chain === null || (Number.isInteger(s.chain) && s.chain >= 0 && s.chain < SQUARES && ownerOf(s.board[s.chain]) === s.turn)) &&
      Number.isInteger(s.quiet) &&
      s.quiet >= 0
    );
  },
};
