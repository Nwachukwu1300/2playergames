import { Game, Outcome, Seat } from '../core';

export const COLS = 7;
export const ROWS = 6;

/** `board[col]` is that column from the bottom up, so gravity is just push. */
export type C4State = { board: Seat[][]; turn: Seat };
/** Column 0 to 6. */
export type C4Move = number;

const at = (b: Seat[][], c: number, r: number): Seat | undefined => b[c]?.[r];

/** The four [col,row] cells of the first winning line found. */
export function winningLine(board: Seat[][]): [number, number][] | null {
  const dirs = [[1, 0], [0, 1], [1, 1], [1, -1]];
  for (let c = 0; c < COLS; c++)
    for (let r = 0; r < ROWS; r++) {
      const who = at(board, c, r);
      if (!who) continue;
      for (const [dc, dr] of dirs) {
        const line: [number, number][] = [0, 1, 2, 3].map((i) => [c + dc * i, r + dr * i]);
        if (line.every(([x, y]) => at(board, x, y) === who)) return line;
      }
    }
  return null;
}

export const connect4: Game<C4State, C4Move> = {
  id: 'c4',
  version: 1,

  setup: () => ({ board: Array.from({ length: COLS }, () => []), turn: 1 }),

  moves(s, seat) {
    if (seat !== s.turn || this.outcome(s).status !== 'playing') return [];
    return s.board.flatMap((col, i) => (col.length < ROWS ? [i] : []));
  },

  apply(s, seat, move) {
    const board = s.board.map((col, i) => (i === move ? [...col, seat] : col));
    return { board, turn: seat === 1 ? 2 : 1 };
  },

  outcome(s): Outcome {
    const line = winningLine(s.board);
    if (line) return { status: 'win', winner: at(s.board, ...line[0]) as Seat };
    if (s.board.every((col) => col.length === ROWS)) return { status: 'draw' };
    return { status: 'playing', toMove: [s.turn] };
  },

  view: (s) => s,

  isState(d): d is C4State {
    const s = d as C4State;
    if (!s || !Array.isArray(s.board) || s.board.length !== COLS) return false;
    if (!s.board.every((col) => Array.isArray(col) && col.length <= ROWS && col.every((x) => x === 1 || x === 2)))
      return false;
    const flat = s.board.flat();
    const p1 = flat.filter((x) => x === 1).length;
    const p2 = flat.length - p1;
    return (p1 === p2 && s.turn === 1) || (p1 === p2 + 1 && s.turn === 2);
  },
};
