/** @jest-environment node */
import { Game, load, play, save, Seat } from '../../src/engine/core';
import { ticTacToe as ttt, TttState, winningLine } from '../../src/engine/games/ticTacToe';

/** Plays moves alternately from the start, failing loudly on any rejected move. */
function playAll(moves: number[]): TttState {
  let s = ttt.setup();
  moves.forEach((m, i) => {
    const r = play(ttt, s, ((i % 2) + 1) as Seat, m);
    if (!r.ok) throw new Error(`move ${i} (${m}) rejected: ${r.error}`);
    s = r.state;
  });
  return s;
}

describe('setup', () => {
  test('empty board, player 1 to move', () => {
    const s = ttt.setup();
    expect(s.board).toEqual(Array(9).fill(null));
    expect(ttt.outcome(s)).toEqual({ status: 'playing', toMove: [1] });
    expect(ttt.moves(s, 1)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
    expect(ttt.moves(s, 2)).toEqual([]);
  });
});

describe('play', () => {
  test('places a mark, passes the turn, and does not mutate the old state', () => {
    const s0 = ttt.setup();
    const r = play(ttt, s0, 1, 4);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.state.board[4]).toBe(1);
    expect(r.state.turn).toBe(2);
    expect(s0.board[4]).toBeNull();
    expect(ttt.moves(r.state, 2)).not.toContain(4);
  });

  test('rejects moving out of turn', () => {
    expect(play(ttt, ttt.setup(), 2, 0)).toEqual({ ok: false, error: 'not-your-turn' });
  });

  test('rejects an occupied cell', () => {
    expect(play(ttt, playAll([4]), 2, 4)).toEqual({ ok: false, error: 'illegal-move' });
  });

  test.each([[-1], [9], [1.5], ['4'], [null], [{ cell: 4 }]])('rejects garbage move %p', (m) => {
    expect(play(ttt, ttt.setup(), 1, m)).toEqual({ ok: false, error: 'illegal-move' });
  });

  test('rejects any move once the game is over', () => {
    const won = playAll([0, 3, 1, 4, 2]);
    expect(play(ttt, won, 2, 8)).toEqual({ ok: false, error: 'game-over' });
    expect(ttt.moves(won, 2)).toEqual([]);
  });
});

describe('outcome', () => {
  test.each([
    ['top row', [0, 3, 1, 4, 2], [0, 1, 2]],
    ['middle row', [3, 0, 4, 1, 5], [3, 4, 5]],
    ['left column', [0, 1, 3, 2, 6], [0, 3, 6]],
    ['right column', [2, 0, 5, 1, 8], [2, 5, 8]],
    ['diagonal', [0, 1, 4, 2, 8], [0, 4, 8]],
    ['anti-diagonal', [2, 0, 4, 1, 6], [2, 4, 6]],
  ])('player 1 wins on the %s', (_, moves, line) => {
    const s = playAll(moves);
    expect(ttt.outcome(s)).toEqual({ status: 'win', winner: 1 });
    expect(winningLine(s.board)).toEqual(line);
  });

  test('player 2 can win', () => {
    expect(ttt.outcome(playAll([0, 3, 1, 4, 8, 5]))).toEqual({ status: 'win', winner: 2 });
  });

  test('full board with no line is a draw', () => {
    // 1 2 1 / 1 2 2 / 2 1 1
    const s = playAll([0, 1, 2, 4, 3, 5, 7, 6, 8]);
    expect(ttt.outcome(s)).toEqual({ status: 'draw' });
  });

  test('a win on the last cell is a win, not a draw', () => {
    // 1 2 1 / 2 1 2 / 2 1 1 → diagonal on move 9
    const s = playAll([0, 1, 2, 3, 4, 5, 7, 6, 8]);
    expect(ttt.outcome(s)).toEqual({ status: 'win', winner: 1 });
  });

  test('random games always end in 5 to 9 moves with a legal result', () => {
    let seed = 42;
    const rand = (n: number) => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) % n);
    for (let g = 0; g < 500; g++) {
      let s = ttt.setup();
      let n = 0;
      while (ttt.outcome(s).status === 'playing') {
        const seat = s.turn;
        const ms = ttt.moves(s, seat);
        const r = play(ttt, s, seat, ms[rand(ms.length)]);
        if (!r.ok) throw new Error(r.error);
        s = r.state;
        n++;
      }
      expect(n).toBeGreaterThanOrEqual(5);
      expect(n).toBeLessThanOrEqual(9);
      expect(ttt.isState(s)).toBe(true);
    }
  });
});

describe('view', () => {
  test('both players see the whole board', () => {
    const s = playAll([4, 0]);
    expect(ttt.view(s, 1)).toEqual(s);
    expect(ttt.view(s, 2)).toEqual(s);
  });
});

describe('save and load', () => {
  test('round trips a game in progress', () => {
    const s = playAll([4, 0, 8]);
    expect(load(ttt, save(ttt, s))).toEqual(s);
  });

  test.each([
    ['not JSON', '{oops'],
    ['wrong game', JSON.stringify({ game: 'c4', v: 1, state: ttt.setup() })],
    ['old version', JSON.stringify({ game: 'ttt', v: 0, state: ttt.setup() })],
    ['short board', JSON.stringify({ game: 'ttt', v: 1, state: { board: [], turn: 1 } })],
    ['bad cell', JSON.stringify({ game: 'ttt', v: 1, state: { board: [3, null, null, null, null, null, null, null, null], turn: 2 } })],
    ['impossible counts', JSON.stringify({ game: 'ttt', v: 1, state: { board: [2, 2, null, null, null, null, null, null, null], turn: 1 } })],
    ['wrong turn', JSON.stringify({ game: 'ttt', v: 1, state: { board: [1, null, null, null, null, null, null, null, null], turn: 1 } })],
    ['null', 'null'],
  ])('rejects %s', (_, text) => {
    expect(load(ttt, text)).toBeNull();
  });
});

// Compile-time check: Tic Tac Toe satisfies the shared interface.
const _typed: Game<TttState, number> = ttt;
void _typed;
