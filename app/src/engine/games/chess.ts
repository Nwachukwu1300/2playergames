import { Chess, DEFAULT_POSITION, validateFen } from 'chess.js';
import { Game, Outcome, Seat } from '../core';

/** Standard chess through chess.js (rules, check, mate, draws). Seat 1 is white. */
export type Promotion = 'q' | 'r' | 'b' | 'n';
export type ChessMove = { from: string; to: string; promotion?: Promotion };
export type ChessState = {
  fen: string;
  /** Positions since the last capture or pawn move, for threefold repetition (chess.js only tracks its own history). */
  seen: string[];
  last: { from: string; to: string } | null;
};

/** The part of a FEN that decides repetition: pieces, side to move, castling, en passant. */
const positionKey = (fen: string) => fen.split(' ').slice(0, 4).join(' ');
const seatToMove = (c: Chess): Seat => (c.turn() === 'w' ? 1 : 2);
const other = (s: Seat): Seat => (s === 1 ? 2 : 1);

export const repeats = (s: ChessState) => s.seen.filter((k) => k === positionKey(s.fen)).length;

export const chess: Game<ChessState, ChessMove> = {
  id: 'chess',
  version: 1,

  setup: () => ({ fen: DEFAULT_POSITION, seen: [positionKey(DEFAULT_POSITION)], last: null }),

  moves(s, seat) {
    if (this.outcome(s).status !== 'playing') return [];
    const c = new Chess(s.fen);
    if (seatToMove(c) !== seat) return [];
    return c.moves({ verbose: true }).map((m) => (m.promotion ? { from: m.from, to: m.to, promotion: m.promotion as Promotion } : { from: m.from, to: m.to }));
  },

  apply(s, _seat, move) {
    const c = new Chess(s.fen);
    c.move(move);
    const fen = c.fen();
    // A capture or pawn move (half-move clock back to 0) means no earlier position can come back.
    const irreversible = fen.split(' ')[4] === '0';
    return { fen, seen: irreversible ? [positionKey(fen)] : [...s.seen, positionKey(fen)], last: { from: move.from, to: move.to } };
  },

  outcome(s): Outcome {
    const c = new Chess(s.fen);
    if (c.isCheckmate()) return { status: 'win', winner: other(seatToMove(c)) };
    if (c.isStalemate() || c.isInsufficientMaterial() || c.isDrawByFiftyMoves() || repeats(s) >= 3) return { status: 'draw' };
    return { status: 'playing', toMove: [seatToMove(c)] };
  },

  // Nothing is hidden.
  view: (s) => s,

  isState(d): d is ChessState {
    const s = d as ChessState;
    const square = (x: unknown) => typeof x === 'string' && /^[a-h][1-8]$/.test(x);
    return (
      !!s &&
      typeof s.fen === 'string' &&
      validateFen(s.fen).ok &&
      Array.isArray(s.seen) &&
      s.seen.length > 0 &&
      s.seen.length <= 101 &&
      s.seen.every((k) => typeof k === 'string') &&
      (s.last === null || (square(s.last?.from) && square(s.last?.to)))
    );
  },
};
