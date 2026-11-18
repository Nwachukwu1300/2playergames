import { Game, Outcome, Seat } from '../core';

export type Cell = Seat | null;
export type TttState = { board: Cell[]; turn: Seat };
/** Cell index 0 to 8, row by row. */
export type TttMove = number;

export const LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6],
] as const;

/** The three cells of the winning line, for the win animation. */
export function winningLine(board: Cell[]): readonly number[] | null {
  return LINES.find(([a, b, c]) => board[a] !== null && board[a] === board[b] && board[a] === board[c]) ?? null;
}

export const ticTacToe: Game<TttState, TttMove> = {
  id: 'ttt',
  version: 1,

  setup: () => ({ board: Array(9).fill(null), turn: 1 }),

  moves(s, seat) {
    if (seat !== s.turn || this.outcome(s).status !== 'playing') return [];
    return s.board.flatMap((c, i) => (c === null ? [i] : []));
  },

  apply(s, seat, move) {
    const board = s.board.slice();
    board[move] = seat;
    return { board, turn: seat === 1 ? 2 : 1 };
  },

  outcome(s): Outcome {
    const line = winningLine(s.board);
    if (line) return { status: 'win', winner: s.board[line[0]] as Seat };
    if (s.board.every((c) => c !== null)) return { status: 'draw' };
    return { status: 'playing', toMove: [s.turn] };
  },

  // Nothing is hidden in Tic Tac Toe.
  view: (s) => s,

  isState(d): d is TttState {
    const s = d as TttState;
    if (!s || !Array.isArray(s.board) || s.board.length !== 9) return false;
    if (!s.board.every((c) => c === null || c === 1 || c === 2)) return false;
    // Player 1 starts, so they have the same count or one more, and the count decides whose turn it is.
    const p1 = s.board.filter((c) => c === 1).length;
    const p2 = s.board.filter((c) => c === 2).length;
    return (p1 === p2 && s.turn === 1) || (p1 === p2 + 1 && s.turn === 2);
  },
};
