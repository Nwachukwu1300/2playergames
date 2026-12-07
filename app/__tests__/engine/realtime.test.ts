/** @jest-environment node */
import { Seat } from '../../src/engine/core';
import { airHockey, GOAL_W, GOALS, half, HockeyState, MALLET_R, PUCK_R } from '../../src/engine/games/airHockey';
import { BALL_R, face, H, PADDLE_W, pong, PongState, POINTS, W } from '../../src/engine/games/pong';
import { DuelInput, DuelState, HUMAN_MS, reactionDuel as duel } from '../../src/engine/games/reactionDuel';
import { bomb, BombInput, BombState, dialDigit, LIMIT_S, pressOrder, wireToCut } from '../../src/engine/games/bomb';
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

describe('Air Hockey', () => {
  /** Random targets, but half the time the mallet goes for the puck, so goals actually happen. */
  const chase = (s: HockeyState, seat: Seat, r: number) => (r < 0.5 ? { x: s.puck.x, y: s.puck.y + (seat === 1 ? 40 : -40) } : { x: r * W, y: ((r * 7) % 1) * H });

  test.each([1, 2, 3, 4, 5, 6])('random game %i ends 7 to something, puck in the rink, mallets in their half', (seed) => {
    let s = airHockey.setup(seed);
    let r = seed;
    let ticks = 0;
    const inputs: Record<Seat, { x: number; y: number } | null> = { 1: null, 2: null };
    for (let t = 0; airHockey.outcome(s).status === 'playing'; t++) {
      if (t > 60 * 60 * 30) throw new Error('game never ended');
      for (const seat of [1, 2] as const) {
        let x: number;
        [x, r] = rand(r);
        if (x < 0.1) inputs[seat] = airHockey.input(chase(s, seat, x * 10));
      }
      const next = airHockey.step(s, inputs);
      // Plain checks, not expect(), so tens of thousands of ticks stay quick.
      const bad =
        next.puck.x < PUCK_R - 1e-9 ||
        next.puck.x > W - PUCK_R + 1e-9 ||
        ([1, 2] as const).some((seat) => {
          const [lo, hi] = half(seat);
          const gain = next.score[seat] - s.score[seat];
          return next.mallets[seat].y < lo || next.mallets[seat].y > hi || gain < 0 || gain > 1;
        });
      if (bad) throw new Error(`tick ${t}: ${JSON.stringify(next)}`);
      s = next;
      ticks = t;
    }
    expect(ticks).toBeGreaterThan(60 * 20); // a real game, not a fluke
    expect(Math.max(s.score[1], s.score[2])).toBe(GOALS);
    const back = JSON.parse(JSON.stringify(s));
    expect(airHockey.isState(back)).toBe(true);
    expect(back).toEqual(s);
    expect(airHockey.step(s, { 1: { x: 0, y: 0 }, 2: null })).toBe(s);
  });

  test('same seed and inputs give the same game, even through a JSON round trip midway', () => {
    const script = (t: number) => ({ 1: { x: (t * 37) % W, y: H - ((t * 11) % 600) }, 2: { x: (t * 53) % W, y: (t * 13) % 600 } });
    const a = run(airHockey, run(airHockey, airHockey.setup(9), 0, 1500, script), 1500, 1500, script);
    const half1 = JSON.parse(JSON.stringify(run(airHockey, airHockey.setup(9), 0, 1500, script)));
    expect(run(airHockey, half1, 1500, 1500, script)).toEqual(a);
  });

  test('a mallet swung into the puck sends it towards the rival goal, and a puck in the mouth scores', () => {
    const s: HockeyState = { ...airHockey.setup(1), serve: 0, puck: { x: W / 2, y: 900, vx: 0, vy: 0 } };
    // The rival's mallet stands off to the side, so the goal is open.
    s.mallets = { 1: { x: W / 2, y: 900 + PUCK_R + MALLET_R + 30, vx: 0, vy: 0 }, 2: { x: MALLET_R, y: MALLET_R, vx: 0, vy: 0 } };
    const struck = run(airHockey, s, 0, 3, () => ({ 1: { x: W / 2, y: 0 }, 2: null }));
    expect(struck.puck.vy).toBeLessThan(-20);
    const scored = run(airHockey, struck, 0, 60, () => ({ 1: null, 2: null }));
    expect(scored.score).toEqual({ 1: 1, 2: 0 });
    expect(scored.puck.y).toBeLessThan(H / 2); // face-off in the side that conceded
    // Outside the mouth the end wall bounces it back instead.
    const wide: HockeyState = { ...s, puck: { x: W / 2 + GOAL_W, y: 100, vx: 0, vy: -20 } };
    const bounced = run(airHockey, wide, 0, 10, () => ({ 1: null, 2: null }));
    expect(bounced.score).toEqual({ 1: 0, 2: 0 });
    expect(bounced.puck.vy).toBeGreaterThan(0);
  });

  test('junk inputs are refused, wild ones clamped', () => {
    for (const junk of [NaN, 5, '1,2', null, { x: 1 }, { x: 1, y: 'a' }, { x: Infinity, y: 0 }]) expect(airHockey.input(junk)).toBeNull();
    expect(airHockey.input({ x: -50, y: 1e9 })).toEqual({ x: 0, y: H });
    expect(airHockey.isState({ puck: {} })).toBe(false);
  });
});

describe('Reaction Duel', () => {
  const none = { 1: null, 2: null };
  /** Both tap Ready, then the wait runs out: Go is showing. */
  const atGo = (seed = 5): DuelState => {
    let s = duel.step(duel.setup(seed), { 1: 'ready', 2: 'ready' });
    expect(s.phase).toBe('wait');
    while (s.phase === 'wait') s = duel.step(s, { 1: 'ready', 2: 'ready' });
    return s;
  };
  const both = (s: DuelState, a: DuelInput | null, b: DuelInput | null) => duel.step(s, { 1: a, 2: b });

  test('Go waits for both players, then comes after a random 1.5 to 4.5 s', () => {
    let s = duel.step(duel.setup(1), { 1: 'ready', 2: null });
    for (let i = 0; i < 600; i++) s = duel.step(s, { 1: 'ready', 2: null });
    expect(s.phase).toBe('ready'); // nobody starts without the rival
    const waits = [1, 2, 3, 4, 5, 6, 7, 8].map((seed) => {
      const go = atGo(seed);
      return (go.tick - 1) / duel.hz;
    });
    for (const w of waits) {
      expect(w).toBeGreaterThanOrEqual(1.5);
      expect(w).toBeLessThan(4.5);
    }
    expect(new Set(waits).size).toBeGreaterThan(4);
  });

  test('the lower time wins; a false start loses at once; too slow loses; matching results are a draw', () => {
    expect(duel.outcome(both(atGo(), { tap: 250 }, { tap: 300 }))).toEqual({ status: 'win', winner: 1 });
    expect(duel.outcome(both(atGo(), { tap: 410 }, { tap: 300 }))).toEqual({ status: 'win', winner: 2 });
    expect(duel.outcome(both(atGo(), { tap: 300 }, { tap: 300 }))).toEqual({ status: 'draw' });
    // Early, during the wait: the round ends there and then, whatever the rival does.
    const wait = duel.step(duel.setup(5), { 1: 'ready', 2: 'ready' });
    expect(duel.outcome(both(wait, 'early', 'ready'))).toEqual({ status: 'win', winner: 2 });
    expect(duel.outcome(both(wait, 'early', 'early'))).toEqual({ status: 'draw' });
    // Early after the referee's Go still counts: that phone hadn't shown it yet.
    expect(duel.outcome(both(atGo(), 'early', null))).toEqual({ status: 'win', winner: 2 });
    // Faster than a human can react is a guess.
    expect(duel.outcome(both(atGo(), { tap: HUMAN_MS - 1 }, { tap: 900 }))).toEqual({ status: 'win', winner: 2 });
    // A tap claimed before Go was even sent is a false start too.
    expect(both(wait, { tap: 200 }, null).result[1]).toBe('early');
    // Nobody taps for 3 s.
    let s = both(atGo(), { tap: 500 }, null);
    for (let i = 0; i < 3 * duel.hz; i++) s = duel.step(s, { 1: { tap: 500 }, 2: null });
    expect(s.result).toEqual({ 1: 500, 2: 'slow' });
    expect(duel.outcome(s)).toEqual({ status: 'win', winner: 1 });
    let idle = atGo();
    for (let i = 0; i < 3 * duel.hz; i++) idle = duel.step(idle, none);
    expect(duel.outcome(idle)).toEqual({ status: 'draw' });
  });

  test('a time counts once: the held input repeating every tick changes nothing', () => {
    let s = both(atGo(), { tap: 250 }, null);
    for (let i = 0; i < 10; i++) s = duel.step(s, { 1: { tap: 999 }, 2: null });
    expect(s.result[1]).toBe(250);
  });

  test('a phone never learns when Go comes, nor the rival time before the round is decided', () => {
    const wait = duel.step(duel.setup(5), { 1: 'ready', 2: 'ready' });
    expect(duel.view(wait, 1)).not.toHaveProperty('goAt');
    expect(duel.view(wait, 1)).not.toHaveProperty('seed');
    const half = both(atGo(), { tap: 250 }, null);
    expect(duel.view(half, 2).result).toEqual({ 1: null, 2: null });
    expect(duel.view(half, 1).result).toEqual({ 1: 250, 2: null });
    const done = both(half, null, { tap: 300 });
    expect(duel.view(done, 2).result).toEqual({ 1: 250, 2: 300 });
  });

  test('the referee lifts a claimed time to the fastest its own clock allows', () => {
    let s = atGo();
    for (let i = 0; i < 30; i++) s = duel.step(s, none); // half a second since Go at the referee
    // A phone with no lag claiming 150 ms half a second after Go: it can't have taken less than about 380 ms.
    const lifted = duel.received!(s, 1, { tap: 150 }, 0) as { tap: number };
    expect(lifted.tap).toBeGreaterThan(350);
    // The same claim from a phone 20 ticks behind is believable.
    expect(duel.received!(s, 1, { tap: 150 }, 20)).toEqual({ tap: 150 });
    expect(duel.received!(s, 1, 'early', 0)).toBe('early');
    // A tap that reaches the referee before it has sent GO can't be honest, whatever tick it is meant for.
    const wait = duel.step(duel.setup(5), { 1: 'ready', 2: 'ready' });
    expect(duel.received!(wait, 1, { tap: 101 }, 0)).toBe('early');
    expect(duel.received!(wait, 1, 'ready', 0)).toBe('ready');
  });

  test('junk inputs are refused, and states survive a JSON round trip', () => {
    for (const junk of [NaN, 'go', null, { tap: 'x' }, { tap: Infinity }, ['ready']]) expect(duel.input(junk)).toBeNull();
    expect(duel.input({ tap: 1e9 })).toEqual({ tap: 10_000 });
    expect(duel.input('ready')).toBe('ready');
    const s = both(atGo(), { tap: 250 }, 'early');
    expect(duel.isState(JSON.parse(JSON.stringify(s)))).toBe(true);
    expect(duel.isState({ phase: 'nap' })).toBe(false);
    expect(duel.step(s, { 1: 'ready', 2: 'ready' })).toBe(s); // decided rounds stay decided
  });
});

describe('Bomb Defusal', () => {
  // Serial ends 3 (odd); no red wire, so the manual says cut the second wire.
  const base = (o: Partial<BombState> = {}): BombState => ({
    ...bomb.setup(1),
    started: true,
    serial: 'AB-123',
    wires: ['blue', 'yellow', 'white', 'black'],
    symbols: [0, 1, 2, 3], // ★7 ●2 ▲5 ■1, so press 3, 1, 2, 0
    word: 0, // PLUM = 4, +1 for the odd serial
    ...o,
  });
  let n = 0;
  const act = (s: BombState, a: BombInput['a'], other: BombInput | null = null) => bomb.step(s, { 1: { n: ++n, a }, 2: other });

  test('wire rules, first that fits', () => {
    const w = (wires: BombState['wires'], serial = 'AB-123') => wireToCut({ wires, serial });
    expect(w(['blue', 'yellow', 'white', 'black'])).toBe(1);
    expect(w(['red', 'blue', 'black', 'white'])).toBe(3);
    expect(w(['red', 'blue', 'blue', 'black'])).toBe(2);
    expect(w(['red', 'yellow', 'black', 'black'], 'AB-124')).toBe(2);
    expect(w(['red', 'yellow', 'black', 'black'])).toBe(0);
    expect(pressOrder(base())).toEqual([3, 1, 2, 0]);
    expect(dialDigit(base())).toBe(5);
    expect(dialDigit(base({ word: 1, serial: 'AB-121' }))).toBe(0); // FROG = 9, +1 wraps
  });

  test('all three modules solved: both win', () => {
    let s = base();
    s = act(s, { cut: 1 });
    for (const i of [3, 1, 2, 0]) s = act(s, { press: i });
    expect(bomb.outcome(s).status).toBe('playing');
    s = act(s, { dial: 5 });
    expect(bomb.outcome(s)).toEqual({ status: 'team', won: true });
    expect(bomb.step(s, { 1: { n: ++n, a: { cut: 0 } }, 2: null })).toBe(s);
  });

  test('mistakes are strikes; three and it blows', () => {
    let s = act(base(), { cut: 0 });
    expect(s.strikes).toBe(1);
    s = act(act(s, { press: 3 }), { press: 0 });
    expect(s).toMatchObject({ strikes: 2, pressed: 0 });
    s = act(s, { dial: 4 });
    expect(bomb.outcome(s)).toEqual({ status: 'team', won: false });
  });

  test('an input seen every tick acts once', () => {
    const i: BombInput = { n: 1, a: { cut: 0 } };
    let s = base();
    for (let k = 0; k < 5; k++) s = bomb.step(s, { 1: i, 2: null });
    expect(s).toMatchObject({ strikes: 1, cuts: [0], seen: 1, tick: 5 });
  });

  test('the clock waits for Start, then runs out', () => {
    let s = bomb.setup(2);
    s = bomb.step(s, { 1: null, 2: null });
    expect(s.tick).toBe(0);
    s = bomb.step(s, { 1: { n: 1, a: 'start' }, 2: null });
    expect(s).toMatchObject({ started: true, tick: 1 });
    expect(bomb.outcome({ ...s, tick: LIMIT_S * bomb.hz })).toEqual({ status: 'team', won: false });
  });

  test('the manual reader never sees the bomb, and seat 2 cannot act', () => {
    const s = base();
    expect(bomb.view(s, 2)).toEqual({ started: true, tick: s.tick, strikes: 0, done: [false, false, false] });
    expect(bomb.step(s, { 1: null, 2: { n: 1, a: { cut: 0 } } }).strikes).toBe(0);
  });

  test('input from another phone is cleaned', () => {
    expect(bomb.input({ n: 2, a: { cut: 1, press: 9 } })).toEqual({ n: 2, a: { cut: 1 } });
    expect(bomb.input({ n: 2, a: { cut: 4 } })).toBeNull();
    expect(bomb.input({ n: 0, a: 'start' })).toBeNull();
    expect(bomb.input({ n: 1.5, a: 'start' })).toBeNull();
    expect(bomb.input('start')).toBeNull();
  });

  test('every seed makes a valid bomb', () => {
    for (let seed = 1; seed < 50; seed++) expect(bomb.isState(bomb.setup(seed))).toBe(true);
  });
});
