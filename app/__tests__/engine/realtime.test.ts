/** @jest-environment node */
import { Seat } from '../../src/engine/core';
import { BALL_R, face, H, PADDLE_W, pong, PongState, POINTS, W } from '../../src/engine/games/pong';
import { rand, RealtimeGame } from '../../src/engine/realtime';

/** Plays a game to the end with seeded random inputs that change now and then, calling `check` on every tick. */
function playout<S, I>(game: RealtimeGame<S, I, any>, seed: number, randomInput: (r: number) => unknown, check: (before: S, after: S) => void = () => {}): S {
  let s = game.setup(seed);
  let r = seed;
  const roll = () => {
    let x: number;
    [x, r] = rand(r);
    return x;
  };
  const inputs: Record<Seat, I | null> = { 1: null, 2: null };
  for (let t = 0; game.outcome(s).status === 'playing'; t++) {
    if (t > 60 * 60 * 20) throw new Error('game never ended');
    for (const seat of [1, 2] as const) if (roll() < 0.05) inputs[seat] = game.input(randomInput(roll()));
    const next = game.step(s, inputs);
    check(s, next);
    s = next;
  }
  return s;
}

/** Runs `n` ticks with inputs from `script(tick)`. */
function run<S, I>(game: RealtimeGame<S, I, any>, s: S, from: number, n: number, script: (t: number) => Record<Seat, I | null>): S {
  for (let t = from; t < from + n; t++) s = game.step(s, script(t));
  return s;
}

describe('Pong', () => {
  test.each([1, 2, 3, 4, 5, 6, 7, 8])('random game %i ends 7 to something, inside the field', (seed) => {
    const end = playout(pong, seed, (r) => r * W, (a, b) => {
      expect(b.ball.x).toBeGreaterThanOrEqual(BALL_R);
      expect(b.ball.x).toBeLessThanOrEqual(W - BALL_R);
      expect(b.ball.y).toBeGreaterThanOrEqual(-BALL_R);
      expect(b.ball.y).toBeLessThanOrEqual(H + BALL_R);
      for (const seat of [1, 2] as const) {
        expect(b.paddles[seat]).toBeGreaterThanOrEqual(PADDLE_W / 2);
        expect(b.paddles[seat]).toBeLessThanOrEqual(W - PADDLE_W / 2);
        expect(b.score[seat] - a.score[seat]).toBeGreaterThanOrEqual(0);
        expect(b.score[seat] - a.score[seat]).toBeLessThanOrEqual(1);
      }
    });
    expect(Math.max(end.score[1], end.score[2])).toBe(POINTS);
    expect(pong.outcome(end).status).toBe('win');
    const back = JSON.parse(JSON.stringify(end));
    expect(pong.isState(back)).toBe(true);
    expect(back).toEqual(end);
    expect(pong.step(end, { 1: 0, 2: W })).toBe(end); // a finished game stays finished
  });

  test('same seed and inputs give the same game, even through a JSON round trip midway', () => {
    const script = (t: number) => ({ 1: (t * 37) % W, 2: (t * 53) % W });
    const a = run(pong, run(pong, pong.setup(42), 0, 1000, script), 1000, 1000, script);
    const half = JSON.parse(JSON.stringify(run(pong, pong.setup(42), 0, 1000, script)));
    expect(run(pong, half, 1000, 1000, script)).toEqual(a);
    expect(pong.setup(42)).toEqual(pong.setup(42));
    expect(pong.setup(42)).not.toEqual(pong.setup(43));
  });

  /** A ball in play heading for seat 1's paddle line at `x`, at `speed` per tick. */
  const incoming = (x: number, speed: number, paddle: number): PongState => ({
    ...pong.setup(1),
    serve: 0,
    ball: { x, y: face(1).y - BALL_R - 1, vx: 0, vy: speed },
    paddles: { 1: paddle, 2: W / 2 },
  });
  const hold = (s: PongState) => ({ 1: s.paddles[1], 2: s.paddles[2] });

  test('a paddle under the ball returns it, one out of reach lets it through', () => {
    const saved = incoming(450, 12, 450);
    const after = run(pong, saved, 0, 5, () => hold(saved));
    expect(after.ball.vy).toBeLessThan(0);
    expect(after.score).toEqual({ 1: 0, 2: 0 });

    const missed = incoming(800, 12, PADDLE_W / 2);
    expect(run(pong, missed, 0, 20, () => hold(missed)).score).toEqual({ 1: 0, 2: 1 });
  });

  test('a ball faster than the paddle is thick still hits it', () => {
    const s = incoming(450, 60, 450);
    expect(pong.step(s, hold(s)).ball.vy).toBeLessThan(0);
  });

  test('hitting the paddle end sends the ball off at a slant, the middle sends it straight back', () => {
    const mid = pong.step(incoming(450, 12, 450), { 1: 450, 2: 450 });
    expect(mid.ball.vx).toBeCloseTo(0);
    const edge = pong.step(incoming(450 + PADDLE_W / 2, 12, 450), { 1: 450, 2: 450 });
    expect(edge.ball.vx).toBeGreaterThan(5);
  });

  test('junk inputs are refused, wild ones clamped', () => {
    for (const junk of [NaN, Infinity, '300', null, undefined, { x: 3 }, [1]]) expect(pong.input(junk)).toBeNull();
    expect(pong.input(-500)).toBe(PADDLE_W / 2);
    expect(pong.input(1e9)).toBe(W - PADDLE_W / 2);
    expect(pong.input(123.6)).toBe(124);
    expect(pong.isState({ ball: { x: 1 } })).toBe(false);
    expect(pong.isState(null)).toBe(false);
  });
});
