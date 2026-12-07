// Pure game engine. No React, no network, no device APIs: same-device, local and online play all run this.

export type Seat = 1 | 2;

export type Outcome =
  /** `toMove` is a list so simultaneous games (Rock Paper Scissors) fit the same shape. */
  | { status: 'playing'; toMove: Seat[] }
  | { status: 'win'; winner: Seat }
  | { status: 'draw' }
  /** Cooperative games (Bomb Defusal): both players win or lose together, and that ends the match. */
  | { status: 'team'; won: boolean };

/**
 * Every game implements this. State, moves and views must be plain JSON data,
 * so they can be saved, sent over the network and compared.
 */
export interface Game<S, M, V = S> {
  id: string;
  /** Bump when the state shape changes, so old saves are rejected instead of misread. */
  version: number;
  /** `seed` shuffles a round's random parts (a deck, a bomb). Games without any ignore it. */
  setup(seed?: number): S;
  /** Every legal move for this seat right now. Empty when it is not their turn. */
  moves(state: S, seat: Seat): M[];
  /** Only called with a move from `moves`. Must not mutate `state`. */
  apply(state: S, seat: Seat, move: M): S;
  outcome(state: S): Outcome;
  /** What this seat is allowed to see. Hidden-information games strip the rival's secrets here. */
  view(state: S, seat: Seat): V;
  /** Shape check for state loaded from disk or the network. */
  isState(data: unknown): data is S;
  /**
   * For moves too many to list (a Battleship fleet): returns the move if it is legal for this seat now, else null.
   * When a game has `check`, `moves` may return only a sample of legal moves.
   */
  check?(state: S, seat: Seat, move: unknown): M | null;
}

export type PlayResult<S> = { ok: true; state: S } | { ok: false; error: 'game-over' | 'not-your-turn' | 'illegal-move' };

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/**
 * The referee. `move` is `unknown` because it may come from another phone.
 * Legality comes from the game's `check`, or else by matching against `moves()`.
 * shortcut: real-time games (Stage 7) will need their own input path.
 */
export function play<S, M, V>(game: Game<S, M, V>, state: S, seat: Seat, move: unknown): PlayResult<S> {
  const o = game.outcome(state);
  if (o.status !== 'playing') return { ok: false, error: 'game-over' };
  if (!o.toMove.includes(seat)) return { ok: false, error: 'not-your-turn' };
  const legal = game.check ? game.check(state, seat, move) ?? undefined : game.moves(state, seat).find((m) => same(m, move));
  if (legal === undefined) return { ok: false, error: 'illegal-move' };
  return { ok: true, state: game.apply(state, seat, legal) };
}

export function save<S, M, V>(game: Game<S, M, V>, state: S): string {
  return JSON.stringify({ game: game.id, v: game.version, state });
}

/** Returns null for anything that is not a valid save of this game and version. */
export function load<S, M, V>(game: Game<S, M, V>, text: string): S | null {
  try {
    const data = JSON.parse(text);
    if (data?.game !== game.id || data?.v !== game.version) return null;
    return game.isState(data.state) ? data.state : null;
  } catch {
    return null;
  }
}
