/** @jest-environment node */
import { Game, load, Outcome, play, save, Seat } from '../../src/engine/core';
import { auction, AuctionState, BUDGET, LOT_VALUES } from '../../src/engine/games/auction';
import { LightState, lightVsShadow, MAX_PLY, N, trace } from '../../src/engine/games/lightVsShadow';
import { around, DOOR, MAX_STEPS, monster, MonsterState, NEED } from '../../src/engine/games/monster';
import { battleship as bs, BattleshipState, ShipPlacement } from '../../src/engine/games/battleship';
import { chess, ChessState } from '../../src/engine/games/chess';
import { checkers as ck, CheckersState, Piece, QUIET_LIMIT } from '../../src/engine/games/checkers';
import { COLS, connect4 as c4, ROWS, winningLine } from '../../src/engine/games/connect4';
import { boxEdges, dotsAndBoxes as dots, EDGES, scores } from '../../src/engine/games/dotsAndBoxes';
import { PICKS, rockPaperScissors as rps } from '../../src/engine/games/rockPaperScissors';
import { count, TerritoryState, territory as tw, TILES } from '../../src/engine/games/territory';
import { FIRST_TO, matchWinner, newMatch, playerInSeat, recordRound } from '../../src/engine/match';
import { playable, playableIds } from '../../src/engine/registry';

/** Plays moves for whoever is to move, failing loudly on any rejected move. */
function run<S, M>(game: Game<S, M, any>, moves: M[], s = game.setup()): S {
  for (const [i, m] of moves.entries()) {
    const o = game.outcome(s);
    if (o.status !== 'playing') throw new Error(`move ${i}: game already over`);
    const r = play(game, s, o.toMove[0], m);
    if (!r.ok) throw new Error(`move ${i} (${JSON.stringify(m)}) rejected: ${r.error}`);
    s = r.state;
  }
  return s;
}

/** Plays many seeded random games to the end; returns how each ended. */
function randomGames<S>(game: Game<S, any, any>, n: number, check: (s: S) => void = () => {}, maxSteps = 500): Outcome[] {
  let seed = 7;
  const rand = (k: number) => (seed = (seed * 1103515245 + 12345) % 2 ** 31) % k;
  const ends: Outcome[] = [];
  for (let g = 0; g < n; g++) {
    let s = game.setup();
    for (let steps = 0; ; steps++) {
      if (steps > maxSteps) throw new Error('game never ended');
      const o = game.outcome(s);
      if (o.status !== 'playing') {
        ends.push(o);
        break;
      }
      const seat = o.toMove[rand(o.toMove.length)];
      const ms = game.moves(s, seat);
      const r = play(game, s, seat, ms[rand(ms.length)]);
      if (!r.ok) throw new Error(r.error);
      s = r.state;
      check(s);
    }
    expect(game.isState(s)).toBe(true);
    expect(load(game, save(game, s))).toEqual(s);
  }
  return ends;
}

describe('Connect 4', () => {
  test('discs stack from the bottom and turns alternate', () => {
    const s = run(c4, [3, 3]);
    expect(s.board[3]).toEqual([1, 2]);
    expect(s.turn).toBe(1);
  });

  test.each([
    ['across', [0, 0, 1, 1, 2, 2, 3]],
    ['up', [0, 1, 0, 1, 0, 1, 0]],
    ['diagonal up', [0, 1, 1, 2, 2, 3, 2, 3, 3, 6, 3]],
    ['diagonal down', [3, 2, 2, 1, 1, 0, 1, 0, 0, 6, 0]],
  ])('player 1 wins %s', (_, moves) => {
    const s = run(c4, moves);
    expect(c4.outcome(s)).toEqual({ status: 'win', winner: 1 });
    expect(winningLine(s.board)).toHaveLength(4);
  });

  test('a full column cannot take another disc', () => {
    const s = run(c4, [0, 0, 0, 0, 0, 0]);
    expect(c4.moves(s, 1)).not.toContain(0);
    expect(play(c4, s, 1, 0)).toEqual({ ok: false, error: 'illegal-move' });
  });

  test('full board with no four is a draw', () => {
    // Rows bottom-up: 1122112 / 2211221 / 1122112 / 2211221 / 1122112 / 2211221. 21 discs each, no four.
    const row = (r: number) => (r % 2 === 0 ? '1122112' : '2211221');
    const board = Array.from({ length: COLS }, (_, c) => Array.from({ length: ROWS }, (_, r) => Number(row(r)[c]) as Seat));
    const s = { board, turn: 1 as Seat };
    expect(c4.isState(s)).toBe(true);
    expect(winningLine(s.board)).toBeNull();
    expect(c4.outcome(s)).toEqual({ status: 'draw' });
  });

  test('rejects garbage and out-of-turn moves', () => {
    expect(play(c4, c4.setup(), 1, 7)).toEqual({ ok: false, error: 'illegal-move' });
    expect(play(c4, c4.setup(), 1, '3')).toEqual({ ok: false, error: 'illegal-move' });
    expect(play(c4, c4.setup(), 2, 3)).toEqual({ ok: false, error: 'not-your-turn' });
  });

  test('rejects tampered saves', () => {
    const bad = (state: unknown) => load(c4, JSON.stringify({ game: 'c4', v: 1, state }));
    expect(bad({ board: [[2, 2]], turn: 1 })).toBeNull();
    expect(bad({ board: [[1, 1, 1, 1, 1, 1, 1], [], [], [], [], [], []], turn: 2 })).toBeNull();
    expect(bad({ board: [[2], [], [], [], [], [], []], turn: 1 })).toBeNull();
  });

  test('random games end within 42 moves and save cleanly', () => {
    const ends = randomGames(c4, 300);
    expect(ends.some((o) => o.status === 'win')).toBe(true);
  });
});

describe('Dots and Boxes', () => {
  test('drawing a line that closes nothing passes the turn', () => {
    expect(run(dots, [0]).turn).toBe(2);
  });

  test('closing a box scores it and keeps the turn', () => {
    const [top, bottom, left, right] = boxEdges(0, 0);
    const s = run(dots, [top, bottom, left, right]); // P1, P2, P1, P2 closes it
    expect(s.boxes[0]).toBe(2);
    expect(s.turn).toBe(2);
    expect(scores(s)).toEqual([0, 1]);
  });

  test('one line can close two boxes at once', () => {
    // Box (0,0) and (0,1) share the vertical edge between them; draw everything else first.
    const shared = boxEdges(0, 0)[3];
    const others = [...boxEdges(0, 0), ...boxEdges(0, 1)].filter((e, i, a) => e !== shared && a.indexOf(e) === i);
    const s = run(dots, [...others, shared]); // 6 lines, then P1 draws the shared one
    expect(s.boxes[0]).toBe(1);
    expect(s.boxes[1]).toBe(1);
  });

  test('a drawn line cannot be drawn again', () => {
    expect(play(dots, run(dots, [5]), 2, 5)).toEqual({ ok: false, error: 'illegal-move' });
    expect(play(dots, dots.setup(), 1, EDGES)).toEqual({ ok: false, error: 'illegal-move' });
  });

  test('rejects a save where a box owner does not match its edges', () => {
    const s = dots.setup();
    s.boxes[0] = 1;
    expect(load(dots, save(dots, s))).toBeNull();
  });

  test('random games end with every box owned and the right winner', () => {
    let seen = 0;
    randomGames(dots, 300, (s) => {
      if (dots.outcome(s).status === 'playing') return;
      seen++;
      const [a, b] = scores(s);
      expect(a + b).toBe(9);
      expect(dots.outcome(s)).toEqual(a > b ? { status: 'win', winner: 1 } : { status: 'win', winner: 2 });
    });
    expect(seen).toBe(300); // 9 boxes, so never a tie
  });
});

describe('Rock Paper Scissors', () => {
  test('both players move at the same time', () => {
    expect(rps.outcome(rps.setup())).toEqual({ status: 'playing', toMove: [1, 2] });
    expect(rps.outcome(run(rps, ['rock']))).toEqual({ status: 'playing', toMove: [2] });
  });

  test.each([
    ['rock', 'scissors', 1],
    ['scissors', 'paper', 1],
    ['paper', 'rock', 1],
    ['scissors', 'rock', 2],
  ] as const)('%s vs %s → player %d wins', (a, b, w) => {
    let s = play(rps, rps.setup(), 1, a);
    if (!s.ok) throw new Error();
    const t = play(rps, s.state, 2, b);
    if (!t.ok) throw new Error();
    expect(rps.outcome(t.state)).toEqual({ status: 'win', winner: w });
  });

  test('same pick is a draw', () => {
    expect(rps.outcome(run(rps, ['paper', 'paper']))).toEqual({ status: 'draw' });
  });

  test('a player cannot change their pick', () => {
    const r = play(rps, rps.setup(), 1, 'rock');
    if (!r.ok) throw new Error();
    expect(play(rps, r.state, 1, 'paper')).toEqual({ ok: false, error: 'not-your-turn' });
  });

  test('neither player can see the rival pick until both are in', () => {
    for (const first of [1, 2] as Seat[]) {
      for (const pick of PICKS) {
        const r = play(rps, rps.setup(), first, pick);
        if (!r.ok) throw new Error();
        const rival = (first === 1 ? 2 : 1) as Seat;
        const v = rps.view(r.state, rival);
        expect(v).toEqual({ mine: null, theirs: null, rivalLockedIn: true });
        expect(JSON.stringify(v)).not.toContain(pick);
        expect(rps.view(r.state, first)).toEqual({ mine: pick, theirs: null, rivalLockedIn: false });
      }
    }
    const done = run(rps, ['rock', 'paper']);
    expect(rps.view(done, 1)).toEqual({ mine: 'rock', theirs: 'paper', rivalLockedIn: true });
  });

  test('rejects garbage picks and saves', () => {
    expect(play(rps, rps.setup(), 1, 'lizard')).toEqual({ ok: false, error: 'illegal-move' });
    expect(load(rps, JSON.stringify({ game: 'rps', v: 1, state: { picks: { 1: 'spock', 2: null } } }))).toBeNull();
  });
});

describe('Territory Wars', () => {
  /** A board from { cell: seat }, with `turn` to move. */
  const board = (cells: Record<number, Seat>, turn: Seat = 1): TerritoryState => ({
    board: Array.from({ length: 49 }, (_, i) => cells[i] ?? 0),
    placed: Object.keys(cells).length,
    turn,
  });

  test('a group with no empty square touching it flips to whoever closed it', () => {
    // Player 1 at row 1 col 1 (cell 8), boxed in by Player 2 on three sides; Player 2 closes the fourth (cell 9).
    const r = play(tw, board({ 8: 1, 1: 2, 7: 2, 15: 2, 30: 1 }, 2), 2, 9);
    if (!r.ok) throw new Error(r.error);
    expect(r.state.board[8]).toBe(2);
    expect(count(r.state.board, 2)).toBe(5);
    expect(count(r.state.board, 1)).toBe(1);
  });

  test('you cannot trap your own tile unless it captures', () => {
    // Corner cell 0 touches only cells 1 and 7, both Player 2, and those still have room: no capture, so illegal.
    expect(play(tw, board({ 1: 2, 7: 2, 40: 1 }), 1, 0)).toEqual({ ok: false, error: 'illegal-move' });
    // Same corner, but Player 2's tile on cell 1 is boxed in by cells 2 and 8: placing at 0 captures it, so it's fine.
    const r = play(tw, board({ 1: 2, 7: 2, 2: 1, 8: 1, 40: 2, 41: 2 }), 1, 0);
    if (!r.ok) throw new Error(r.error);
    expect(r.state.board[1]).toBe(1);
  });

  test(`ends after ${TILES} tiles each and the most tiles wins`, () => {
    const ends = randomGames(tw, 40, (s) => expect(s.placed).toBeLessThanOrEqual(TILES * 2));
    expect(ends.every((o) => o.status !== 'playing')).toBe(true);
    expect(new Set(ends.map((o) => (o.status === 'win' ? o.winner : 0))).size).toBeGreaterThan(1);
  });

  test('rejects taken squares and bad saves', () => {
    const r = play(tw, tw.setup(), 1, 24);
    if (!r.ok) throw new Error(r.error);
    expect(play(tw, r.state, 2, 24)).toEqual({ ok: false, error: 'illegal-move' });
    expect(tw.isState({ board: Array(49).fill(3), placed: 0, turn: 1 })).toBe(false);
  });
});

describe('Checkers', () => {
  /** A board from { square: piece } (1, 2 men; 3, 4 kings), with `turn` to move. Squares are dark ones, top row first. */
  const board = (cells: Record<number, Piece>, turn: Seat = 1): CheckersState => ({
    board: Array.from({ length: 32 }, (_, i) => cells[i] ?? 0),
    turn,
    chain: null,
    quiet: 0,
  });

  test('starts with 12 each and seat 1 has 7 opening moves', () => {
    const s = ck.setup();
    expect(s.board.filter((p) => p === 1)).toHaveLength(12);
    expect(s.board.filter((p) => p === 2)).toHaveLength(12);
    expect(ck.moves(s, 1)).toHaveLength(7);
    expect(ck.moves(s, 2)).toEqual([]);
  });

  test('capturing is compulsory', () => {
    // Seat 1 man on 21 can jump 17 to land on 14; the man on 23 could step, but must not.
    expect(ck.moves(board({ 21: 1, 17: 2, 23: 1 }), 1)).toEqual([{ from: 21, to: 14 }]);
  });

  test('a jump that can continue keeps the turn, with that piece only', () => {
    const r = play(ck, board({ 21: 1, 17: 2, 9: 2, 23: 1 }), 1, { from: 21, to: 14 });
    if (!r.ok) throw new Error(r.error);
    expect(r.state).toMatchObject({ turn: 1, chain: 14 });
    expect(ck.moves(r.state, 1)).toEqual([{ from: 14, to: 5 }]);
    const r2 = play(ck, r.state, 1, { from: 14, to: 5 });
    if (!r2.ok) throw new Error(r2.error);
    expect(r2.state).toMatchObject({ turn: 2, chain: null });
    expect(r2.state.board.filter((p) => p === 2)).toHaveLength(0);
  });

  test('being crowned ends the move even if the new king could jump again', () => {
    const r = play(ck, board({ 8: 1, 5: 2, 6: 2, 31: 2 }), 1, { from: 8, to: 1 });
    if (!r.ok) throw new Error(r.error);
    expect(r.state.board[1]).toBe(3);
    expect(r.state).toMatchObject({ turn: 2, chain: null });
  });

  test('men cannot capture backwards, kings can', () => {
    // Seat 1 man on 13 with a rival behind it on 17 and an empty landing on 22.
    expect(ck.moves(board({ 13: 1, 17: 2 }), 1)).toEqual([
      { from: 13, to: 8 },
      { from: 13, to: 9 },
    ]);
    expect(ck.moves(board({ 13: 3, 17: 2 }), 1)).toEqual([{ from: 13, to: 22 }]);
  });

  test('no pieces or no moves loses; 40 quiet moves each is a draw', () => {
    expect(ck.outcome(board({ 20: 1 }, 2))).toEqual({ status: 'win', winner: 1 });
    // Seat 2 man on 28 (bottom row) can't move forward any further.
    expect(ck.outcome(board({ 28: 2, 0: 1 }, 2))).toEqual({ status: 'win', winner: 1 });
    expect(ck.outcome({ ...board({ 20: 3, 0: 4 }), quiet: QUIET_LIMIT })).toEqual({ status: 'draw' });
  });

  test('random games always finish and survive save and load', () => {
    const ends = randomGames(ck, 20);
    expect(ends.every((o) => o.status !== 'playing')).toBe(true);
  });

  test('rejects illegal moves and bad saves', () => {
    expect(play(ck, ck.setup(), 1, { from: 21, to: 13 })).toEqual({ ok: false, error: 'illegal-move' });
    expect(ck.isState({ ...ck.setup(), chain: 3 })).toBe(false);
  });
});

describe('Chess', () => {
  const at = (fen: string): ChessState => ({ fen, seen: [fen.split(' ').slice(0, 4).join(' ')], last: null });
  const m = (from: string, to: string) => ({ from, to });

  test("fool's mate wins for black (seat 2)", () => {
    const s = run(chess, [m('f2', 'f3'), m('e7', 'e5'), m('g2', 'g4'), m('d8', 'h4')]);
    expect(chess.outcome(s)).toEqual({ status: 'win', winner: 2 });
    expect(chess.moves(s, 1)).toEqual([]);
  });

  test('stalemate and bare kings are draws', () => {
    expect(chess.outcome(at('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1'))).toEqual({ status: 'draw' });
    expect(chess.outcome(at('8/8/4k3/8/8/4K3/8/8 w - - 0 1'))).toEqual({ status: 'draw' });
  });

  test('a pawn on the last rank offers all four promotions', () => {
    const s = at('8/P7/8/8/8/8/8/k6K w - - 0 1');
    expect(chess.moves(s, 1).filter((x) => x.to === 'a8').map((x) => x.promotion).sort()).toEqual(['b', 'n', 'q', 'r']);
    const r = play(chess, s, 1, { from: 'a7', to: 'a8', promotion: 'n' });
    if (!r.ok) throw new Error(r.error);
    expect(r.state.fen.startsWith('N7/')).toBe(true);
  });

  test('the same position three times is a draw', () => {
    const shuffle = [m('g1', 'f3'), m('g8', 'f6'), m('f3', 'g1'), m('f6', 'g8')];
    expect(chess.outcome(run(chess, shuffle)).status).toBe('playing');
    expect(chess.outcome(run(chess, [...shuffle, ...shuffle]))).toEqual({ status: 'draw' });
  });

  test('random games finish and survive save and load', () => {
    const ends = randomGames(chess, 3, () => {}, 2000);
    expect(ends.every((o) => o.status !== 'playing')).toBe(true);
  });

  test('rejects illegal moves, moving out of turn and bad saves', () => {
    expect(play(chess, chess.setup(), 1, m('e2', 'e5'))).toEqual({ ok: false, error: 'illegal-move' });
    expect(play(chess, chess.setup(), 2, m('e7', 'e5'))).toEqual({ ok: false, error: 'not-your-turn' });
    expect(chess.isState({ fen: 'not a fen', seen: ['x'], last: null })).toBe(false);
  });
});

describe('Battleship', () => {
  // Ships in rows 0, 2, 4, 6, 8 from column 0 (lengths 5, 4, 3, 3, 2).
  const rows: ShipPlacement[] = [0, 2, 4, 6, 8].map((r) => ({ r, c: 0, across: true }));
  const placed = (): BattleshipState => run(bs, [{ fleet: rows }, { fleet: rows }]);

  test('both place at once, and nobody fires until both fleets are in', () => {
    const r = play(bs, bs.setup(), 2, { fleet: rows });
    if (!r.ok) throw new Error(r.error);
    expect(bs.outcome(r.state)).toEqual({ status: 'playing', toMove: [1] });
    expect(play(bs, r.state, 2, { shot: 0 })).toEqual({ ok: false, error: 'not-your-turn' });
    expect(play(bs, r.state, 1, { shot: 0 })).toEqual({ ok: false, error: 'illegal-move' });
  });

  test.each([
    ['overlapping', [{ r: 0, c: 0, across: true }, { r: 0, c: 0, across: false }, ...rows.slice(2)]],
    ['off the grid', [{ r: 0, c: 6, across: true }, ...rows.slice(1)]],
    ['missing a ship', rows.slice(1)],
    ['not numbers', [{ r: '0', c: 0, across: true }, ...rows.slice(1)]],
  ])('rejects a fleet that is %s', (_, fleet) => {
    expect(play(bs, bs.setup(), 1, { fleet })).toEqual({ ok: false, error: 'illegal-move' });
  });

  test('extra fields on a fleet are dropped, not saved', () => {
    const r = play(bs, bs.setup(), 1, { fleet: rows.map((p) => ({ ...p, evil: 'x'.repeat(1000) })), more: 1 });
    if (!r.ok) throw new Error(r.error);
    expect(JSON.stringify(r.state)).not.toContain('evil');
  });

  test('hits, misses, sinking, and turns alternate either way', () => {
    // Seat 1 hits (cell 80 is the 2-long ship in row 8), seat 2 misses, seat 1 sinks it.
    const s = run(bs, [{ shot: 80 }, { shot: 99 }, { shot: 81 }], placed());
    const v = bs.view(s, 1);
    expect(v.myShots).toEqual([{ cell: 80, hit: true }, { cell: 81, hit: true }]);
    expect(v.sunk).toEqual([[80, 81]]);
    expect(bs.view(s, 2).atMe).toEqual([80, 81]);
    expect(s.turn).toBe(2);
    expect(play(bs, s, 2, { shot: 99 })).toEqual({ ok: false, error: 'illegal-move' }); // already fired there
  });

  test('sinking every ship wins', () => {
    const cells = [0, 1, 2, 3, 4, 20, 21, 22, 23, 40, 41, 42, 60, 61, 62, 80, 81];
    const moves = cells.flatMap((c, i) => [{ shot: c }, { shot: 99 - i }]).slice(0, -1);
    expect(bs.outcome(run(bs, moves, placed()))).toEqual({ status: 'win', winner: 1 });
  });

  test('random games finish and survive save and load', () => {
    expect(randomGames(bs, 10).every((o) => o.status === 'win')).toBe(true);
  });

  test("a player's view never holds the rival's ships until they are sunk or the game ends", () => {
    let seed = 3;
    const rand = (k: number) => (seed = (seed * 1103515245 + 12345) % 2 ** 31) % k;
    let s = placed();
    for (;;) {
      for (const seat of [1, 2] as Seat[]) {
        const v = bs.view(s, seat);
        const rival = s.fleets[seat === 1 ? 2 : 1]!;
        // Only these fields, so a new field can't leak something unnoticed.
        expect(Object.keys(v).sort()).toEqual(['atMe', 'mine', 'myShots', 'rival', 'rivalReady', 'sunk', 'turn']);
        expect(v.mine).toEqual(s.fleets[seat]);
        if (bs.outcome(s).status === 'playing') expect(v.rival).toBeNull();
        // Every rival ship cell the view shows must be one this player has already hit.
        const shown = [...v.sunk.flat(), ...v.myShots.filter((x) => x.hit).map((x) => x.cell)];
        for (const c of shown) expect(s.shots[seat]).toContain(c);
        for (const ship of v.sunk) expect(rival).toContainEqual(ship);
      }
      const o = bs.outcome(s);
      if (o.status !== 'playing') break;
      const ms = bs.moves(s, o.toMove[0]);
      const r = play(bs, s, o.toMove[0], ms[rand(ms.length)]);
      if (!r.ok) throw new Error(r.error);
      s = r.state;
    }
  });
});

describe('Light vs Shadow', () => {
  const at = (r: number, c: number) => r * N + c;
  /** An empty board with these mirrors, `turn` to move next. */
  const board = (mirrors: [number, number, '/' | '\\'][], turn: 1 | 2 = 1): LightState => {
    const cells: LightState['cells'] = Array(N * N).fill(null);
    for (const [r, c, m] of mirrors) cells[at(r, c)] = m;
    return { cells, turn, ply: turn === 1 ? 2 : 1 };
  };

  test('the seed places three pairs of rocks, mirrored through the centre, away from the lamps and crystals', () => {
    for (const seed of [1, 2, 99, 12345]) {
      const s = lightVsShadow.setup(seed);
      const rocks = s.cells.flatMap((x, i) => (x === '#' ? [i] : []));
      expect(rocks).toHaveLength(6);
      for (const i of rocks) {
        expect(s.cells[N * N - 1 - i]).toBe('#');
        expect(Math.floor(i / N)).toBeGreaterThan(0);
        expect(Math.floor(i / N)).toBeLessThan(N - 1);
      }
      expect(lightVsShadow.outcome(s)).toEqual({ status: 'playing', toMove: [1] });
    }
    expect(lightVsShadow.setup(5)).toEqual(lightVsShadow.setup(5));
  });

  test('two mirrors bend the beam into the rival crystal', () => {
    expect(trace(board([[3, 1, '/']]).cells, 1).hit).toBe(false);
    const s = board([[3, 1, '/'], [3, 2, '/']], 2);
    expect(trace(s.cells, 1).points).toEqual([[N, 1], [3, 1], [3, 2], [-1, 2]]);
    expect(lightVsShadow.outcome(s)).toEqual({ status: 'win', winner: 1 });
  });

  test('a rock stops the beam', () => {
    const s = board([[3, 1, '/']]);
    s.cells[at(3, 2)] = '#';
    expect(trace(s.cells, 1)).toEqual({ points: [[N, 1], [3, 1], [3, 2]], hit: false });
  });

  test('when both crystals are lit, the player who just moved wins', () => {
    const both: [number, number, '/' | '\\'][] = [[3, 1, '/'], [3, 2, '/'], [4, 5, '/'], [4, 4, '/']];
    expect(lightVsShadow.outcome(board(both, 1))).toEqual({ status: 'win', winner: 2 });
    expect(lightVsShadow.outcome(board(both, 2))).toEqual({ status: 'win', winner: 1 });
  });

  test('set an empty square or flip a mirror; rocks and no-op moves are refused', () => {
    const s = board([[0, 0, '/']]);
    s.cells[at(2, 2)] = '#';
    expect(play(lightVsShadow, s, 1, { cell: at(0, 0), mirror: '\\' })).toMatchObject({ ok: true });
    expect(play(lightVsShadow, s, 1, { cell: at(0, 0), mirror: '/' })).toEqual({ ok: false, error: 'illegal-move' });
    expect(play(lightVsShadow, s, 1, { cell: at(2, 2), mirror: '/' })).toEqual({ ok: false, error: 'illegal-move' });
    expect(play(lightVsShadow, s, 2, { cell: at(1, 1), mirror: '/' })).toEqual({ ok: false, error: 'not-your-turn' });
  });

  test(`${MAX_PLY} mirrors with no hit is a draw`, () => {
    expect(lightVsShadow.outcome({ ...board([]), ply: MAX_PLY })).toEqual({ status: 'draw' });
  });

  test('random games always end and stay valid', () => {
    randomGames(lightVsShadow, 60, (s) => expect(lightVsShadow.isState(s)).toBe(true));
  });
});

describe("Don't Wake the Monster", () => {
  // Row by row: 0-4, 5-9, ... DOOR is 22 (bottom middle).
  const room = (o: Partial<MonsterState> = {}): MonsterState => ({
    creaks: [17, 0, 4, 20, 24],
    loot: [6, 8, 11, 13],
    got: 0,
    thief: DOOR,
    noise: null,
    steps: 0,
    step: null,
    pounce: null,
    caught: false,
    last: null,
    ...o,
  });
  const go = (s: MonsterState, seat: 1 | 2, cell: number) => {
    const r = play(monster, s, seat, cell);
    if (!r.ok) throw new Error(r.error);
    return r.state;
  };

  test('seed hides treasure away from the door and corners, same seed same room', () => {
    for (const seed of [1, 2, 3, 99]) {
      const s = monster.setup(seed);
      expect(monster.isState(s)).toBe(true);
      expect(new Set([...s.loot, ...s.creaks]).size).toBe(9);
      for (const i of [...s.loot, ...s.creaks]) expect(around(DOOR)).not.toContain(i);
      for (const i of s.loot) expect([0, 4, 20, 24]).not.toContain(i);
    }
    expect(monster.setup(5)).toEqual(monster.setup(5));
  });

  test('a quiet step leaves the monster asleep', () => {
    const s = go(room(), 1, 21);
    expect(s).toMatchObject({ thief: 21, noise: null, steps: 1 });
    expect(monster.outcome(s)).toEqual({ status: 'playing', toMove: [1] });
    expect(play(monster, s, 2, 21)).toEqual({ ok: false, error: 'not-your-turn' });
  });

  test('a creak tells the monster where; then a secret pounce on the right square catches', () => {
    const s = go(room(), 1, 17);
    expect(s.noise).toBe(17);
    expect(monster.outcome(s)).toEqual({ status: 'playing', toMove: [1, 2] });
    expect(play(monster, s, 2, 0)).toEqual({ ok: false, error: 'illegal-move' });
    const caught = go(go(s, 2, 12), 1, 12);
    expect(caught).toMatchObject({ caught: true, last: { pounce: 12, hit: true } });
    expect(monster.outcome(caught)).toEqual({ status: 'win', winner: 2 });
  });

  test('a miss lets the thief go on; standing still is silent even on a creak', () => {
    const s = go(go(go(room(), 1, 17), 1, 17), 2, 12);
    expect(s).toMatchObject({ caught: false, thief: 17, noise: null, last: { pounce: 12, hit: false } });
  });

  test('grabbing treasure is noisy and the third one wins', () => {
    const s = go(room({ thief: 12, got: 2, loot: [6, 13] }), 1, 13);
    expect(s).toMatchObject({ got: 3, loot: [6], noise: 13 });
    expect(monster.outcome(s)).toEqual({ status: 'win', winner: 1 });
    expect(NEED).toBe(3);
  });

  test('dawn wakes the monster', () => {
    expect(monster.outcome(room({ steps: MAX_STEPS }))).toEqual({ status: 'win', winner: 2 });
  });

  test('thief moves one square at most', () => {
    expect(play(monster, room(), 1, 12)).toEqual({ ok: false, error: 'illegal-move' });
    expect(monster.moves(room(), 1).sort()).toEqual([17, 21, 22, 23]);
  });

  test('monster never sees creaks, the thief or its step; thief never sees the pounce', () => {
    const s = go(go(room(), 1, 17), 1, 12);
    const mv = monster.view(s, 2);
    expect(mv).toMatchObject({ creaks: [], thief: null, step: null, noise: 17, rivalIn: true });
    const tv = monster.view(go(go(room(), 1, 17), 2, 16), 1);
    expect(tv).toMatchObject({ pounce: null, rivalIn: true, thief: 17 });
    expect(monster.view(room({ caught: true, thief: 3 }), 2)).toMatchObject({ thief: 3, creaks: [17, 0, 4, 20, 24] });
  });

  test('random games stay valid', () => {
    randomGames(monster, 60, (s) => expect(monster.isState(s)).toBe(true));
  });
});

describe('The Auction', () => {
  /** Plays whole lots: each pair is [seat 1 bid, seat 2 bid]. */
  const bids = (pairs: [number, number][], s = auction.setup(5)) =>
    pairs.reduce((st, [a, b]) => {
      const r1 = play(auction, st, 1, a);
      if (!r1.ok) throw new Error(r1.error);
      const r2 = play(auction, r1.state, 2, b);
      if (!r2.ok) throw new Error(r2.error);
      return r2.state;
    }, s);

  test('the seed shuffles the lots, and the same seed gives the same order', () => {
    const a = auction.setup(1).lots;
    expect([...a].sort((x, y) => x - y)).toEqual(LOT_VALUES);
    expect(auction.setup(1).lots).toEqual(a);
    expect(new Set([2, 3, 4, 5, 6].map((seed) => auction.setup(seed).lots.join())).size).toBeGreaterThan(1);
  });

  test('both bid at once; the higher bid pays and takes the lot', () => {
    const s0 = auction.setup(5);
    expect(auction.outcome(s0)).toEqual({ status: 'playing', toMove: [1, 2] });
    const s = bids([[3, 5]], s0);
    expect(s.coins).toEqual({ 1: BUDGET, 2: BUDGET - 5 });
    expect(s.points).toEqual({ 1: 0, 2: s0.lots[0] });
    expect(s.lot).toBe(1);
    expect(s.last).toEqual({ bids: { 1: 3, 2: 5 }, winner: 2 });
  });

  test('a tie sells nothing and costs nothing', () => {
    const s = bids([[4, 4]]);
    expect(s.coins).toEqual({ 1: BUDGET, 2: BUDGET });
    expect(s.points).toEqual({ 1: 0, 2: 0 });
    expect(s.last?.winner).toBeNull();
  });

  test('you cannot bid more than you have, or bid twice', () => {
    const s = bids([[BUDGET, 0]]);
    expect(auction.moves(s, 1)).toEqual([0]);
    expect(play(auction, s, 1, 1)).toEqual({ ok: false, error: 'illegal-move' });
    const r = play(auction, s, 2, 2);
    if (!r.ok) throw new Error();
    expect(play(auction, r.state, 2, 3)).toEqual({ ok: false, error: 'not-your-turn' });
  });

  test('the rival bid stays hidden until the lot is sold', () => {
    const r = play(auction, auction.setup(5), 1, 7);
    if (!r.ok) throw new Error();
    expect(auction.view(r.state, 2)).toMatchObject({ mine: null, rivalIn: true });
    expect(auction.view(r.state, 2)).not.toHaveProperty('bids');
    expect(auction.view(r.state, 1)).toMatchObject({ mine: 7, rivalIn: false });
  });

  test('most points wins, then most coins left, else a draw', () => {
    const s0 = auction.setup(5);
    const end = (lots: number[]): AuctionState => ({ ...s0, lots, lot: lots.length });
    const done = (p1: number, p2: number, c1: number, c2: number) => auction.outcome({ ...end(s0.lots), points: { 1: p1, 2: p2 }, coins: { 1: c1, 2: c2 } });
    expect(done(20, 16, 0, 20)).toEqual({ status: 'win', winner: 1 });
    expect(done(18, 18, 3, 5)).toEqual({ status: 'win', winner: 2 });
    expect(done(18, 18, 4, 4)).toEqual({ status: 'draw' });
  });

  test('random auctions always finish after eight lots and stay valid', () => {
    randomGames(auction, 60, (s) => {
      expect(s.coins[1] + s.coins[2]).toBeLessThanOrEqual(2 * BUDGET);
      expect(s.points[1] + s.points[2]).toBeLessThanOrEqual(36);
    });
  });

  test('junk is not a state', () => {
    const s = auction.setup(5);
    expect(auction.isState(s)).toBe(true);
    expect(auction.isState({ ...s, lots: [1, 1, 3, 4, 5, 6, 7, 8] })).toBe(false);
    expect(auction.isState({ ...s, lots: s.lots.map(String) })).toBe(false);
    expect(auction.isState({ ...s, coins: { 1: 99, 2: 20 } })).toBe(false);
    expect(auction.isState({ ...s, bids: { 1: -1, 2: null } })).toBe(false);
    expect(auction.isState(null)).toBe(false);
  });
});

describe('match', () => {
  const win = (winner: Seat): Outcome => ({ status: 'win', winner });

  test('players swap seats every round so the first move alternates', () => {
    const m1 = newMatch();
    expect(playerInSeat(m1, 1)).toBe(1);
    const m2 = recordRound(m1, { status: 'draw' });
    expect(playerInSeat(m2, 1)).toBe(2);
    expect(playerInSeat(m2, 2)).toBe(1);
  });

  test('wins count by player, not seat', () => {
    // Round 2: seat 1 is Player 2, so a seat-1 win goes to Player 2.
    const m = recordRound(recordRound(newMatch(), win(1)), win(1));
    expect(m.wins).toEqual([1, 1]);
  });

  test('draws replay the round without a win', () => {
    const m = recordRound(newMatch(), { status: 'draw' });
    expect(m).toEqual({ wins: [0, 0], round: 2, draws: 1 });
  });

  test(`first to ${FIRST_TO} takes the match`, () => {
    let m = newMatch();
    // Player 1 wins every round regardless of which seat they hold.
    for (let i = 0; i < FIRST_TO; i++) {
      expect(matchWinner(m)).toBeNull();
      const seatOfP1 = playerInSeat(m, 1) === 1 ? 1 : 2;
      m = recordRound(m, win(seatOfP1));
    }
    expect(matchWinner(m)).toBe(1);
  });

  test('an unfinished round changes nothing', () => {
    const m = newMatch();
    expect(recordRound(m, { status: 'playing', toMove: [1] })).toBe(m);
  });
});

test('registry ids match each game id', () => {
  for (const id of playableIds) expect(playable[id].game.id).toBe(id);
});
