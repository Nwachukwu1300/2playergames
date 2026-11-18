import { Game, Outcome, Seat } from '../core';

/** Boxes per side. 3x3 boxes = 4x4 dots: a quick round on a phone. */
export const SIZE = 3;
/** Horizontal edges: (SIZE+1) rows of SIZE. Vertical edges: SIZE rows of (SIZE+1). */
export const H_EDGES = (SIZE + 1) * SIZE;
export const EDGES = H_EDGES * 2;

export type DotsState = {
  /** Who drew each edge, by edge id. */
  edges: (Seat | null)[];
  /** Who closed each box, row by row. */
  boxes: (Seat | null)[];
  turn: Seat;
};
/** Edge id. 0 to H_EDGES-1 are horizontal (row-major), the rest vertical (row-major). */
export type DotsMove = number;

export const hEdge = (row: number, col: number) => row * SIZE + col;
export const vEdge = (row: number, col: number) => H_EDGES + row * (SIZE + 1) + col;

/** The four edge ids around box (row, col): top, bottom, left, right. */
export const boxEdges = (row: number, col: number) => [hEdge(row, col), hEdge(row + 1, col), vEdge(row, col), vEdge(row, col + 1)];

const score = (s: DotsState, seat: Seat) => s.boxes.filter((b) => b === seat).length;
export const scores = (s: DotsState): [number, number] => [score(s, 1), score(s, 2)];

export const dotsAndBoxes: Game<DotsState, DotsMove> = {
  id: 'dots',
  version: 1,

  setup: () => ({ edges: Array(EDGES).fill(null), boxes: Array(SIZE * SIZE).fill(null), turn: 1 }),

  moves(s, seat) {
    if (seat !== s.turn || this.outcome(s).status !== 'playing') return [];
    return s.edges.flatMap((e, i) => (e === null ? [i] : []));
  },

  apply(s, seat, move) {
    const edges = s.edges.slice();
    edges[move] = seat;
    const boxes = s.boxes.map((b, i) => {
      if (b !== null) return b;
      const closed = boxEdges(Math.floor(i / SIZE), i % SIZE).every((e) => edges[e] !== null);
      return closed ? seat : null;
    });
    const scored = boxes.some((b, i) => b !== s.boxes[i]);
    // Closing a box earns another go.
    return { edges, boxes, turn: scored ? seat : seat === 1 ? 2 : 1 };
  },

  outcome(s): Outcome {
    if (s.boxes.some((b) => b === null)) return { status: 'playing', toMove: [s.turn] };
    const [a, b] = scores(s);
    return a === b ? { status: 'draw' } : { status: 'win', winner: a > b ? 1 : 2 };
  },

  view: (s) => s,

  isState(d): d is DotsState {
    const s = d as DotsState;
    const cell = (x: unknown) => x === null || x === 1 || x === 2;
    if (!s || (s.turn !== 1 && s.turn !== 2)) return false;
    if (!Array.isArray(s.edges) || s.edges.length !== EDGES || !s.edges.every(cell)) return false;
    if (!Array.isArray(s.boxes) || s.boxes.length !== SIZE * SIZE || !s.boxes.every(cell)) return false;
    // A box is owned exactly when all four of its edges are drawn.
    return s.boxes.every((b, i) => (b !== null) === boxEdges(Math.floor(i / SIZE), i % SIZE).every((e) => s.edges[e] !== null));
  },
};
