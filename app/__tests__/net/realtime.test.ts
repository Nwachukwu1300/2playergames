/** @jest-environment node */
// Real-time play over poor networks: a fake link delays, reorders and drops messages, and the game must stay fair and in sync.
import { Seat } from '../../src/engine/core';
import { face, H, pong, PongState, POINTS, W } from '../../src/engine/games/pong';
import { rand } from '../../src/engine/realtime';
import { Client, Dial, inProcess } from '../../src/net/client';
import { Predictor } from '../../src/net/predict';
import { Link } from '../../src/net/protocol';
import { Referee, RESUME_MS } from '../../src/net/referee';
import { Room } from '../../src/net/room';

// Real microtasks, so the in-process links open; everything timed runs on the fake clock.
beforeEach(() => jest.useFakeTimers({ doNotFake: ['queueMicrotask', 'nextTick'] }));
afterEach(() => jest.useRealTimers());

type Profile = { min: number; max: number; drop: number };
const WIFI: Profile = { min: 10, max: 40, drop: 0.1 };
const MOBILE: Profile = { min: 80, max: 220, drop: 0.1 };

/**
 * A poor network between one phone and the referee. Every message waits a random time in [min, max] ms, so they
 * arrive out of order, and real-time messages (`in`, `rt`) are lost with chance `drop`. Setup messages are never lost:
 * TCP and WebSockets don't lose messages, so a real loss shows up as delay or a dropped connection (`cut`).
 */
function badLink(referee: Referee, p: Profile, seed: number) {
  let r = seed;
  const roll = () => {
    let x: number;
    [x, r] = rand(r);
    return x;
  };
  const lossy = (t: string) => t.startsWith('{"t":"in"') || t.startsWith('{"t":"rt"');
  const live: Link[] = [];
  const dial: Dial = (h) => {
    let open = true;
    const later = (t: string, deliver: (t: string) => void) => {
      if (lossy(t) && roll() < p.drop) return;
      setTimeout(() => open && deliver(t), p.min + roll() * (p.max - p.min));
    };
    const close = () => {
      open = false;
      h.onClose();
    };
    const l = inProcess((x) => referee.connect(x))({ onOpen: h.onOpen, onMessage: (t) => later(t, h.onMessage), onClose: close });
    live.push(l);
    return { send: (t) => later(t, l.send), close: l.close };
  };
  return { dial, cut: () => live.splice(0).forEach((l) => l.close()) };
}

/** A Pong referee that logs the real state at every tick. */
function pongReferee() {
  const referee = new Referee(Room.create('pong', () => 0.25), 'K');
  const room = referee.room;
  const log: PongState[] = [room.data.state as PongState];
  const step = room.step.bind(room);
  room.step = () => {
    step();
    log[room.data.rt!.tick] = room.data.state as PongState;
  };
  return { referee, log };
}

type Aim = (s: PongState, seat: Seat) => number;

/** Chases the ball when it comes its way, off by a set amount each approach, so some points are lost. */
const bot =
  (salt: number): Aim =>
  (s, seat) => {
    if (s.serve > 0 || s.ball.vy * face(seat).dir <= 0) return W / 2;
    const [e] = rand(s.seed ^ salt ^ Math.round(Math.abs(s.ball.vx) * 1000));
    return s.ball.x + (e * 2 - 1) * 170;
  };

/**
 * A phone: a Client over `dial`, and a Predictor its "board" reads every animation frame, logging what it showed.
 * `live` says whether the game was running then (frames drawn while it was paused or cut off are frozen, not played).
 */
function phone(dial: Dial, token: string, aim: Aim, live: () => boolean) {
  const client = new Client(dial, { room: 'K', token, name: token });
  const pred = new Predictor(pong, client);
  const log: { tick: number; state: PongState; live: boolean }[] = [];
  const timer = setInterval(() => {
    if (pred.frame(Date.now()) === null) return;
    const s = pred.state as PongState;
    log.push({ tick: pred.tick, state: s, live: live() && client.status === 'connected' });
    pred.input(client.rt!.seat, aim(s, client.rt!.seat));
  }, 16);
  return {
    client,
    log,
    seat: () => client.rt!.seat,
    stop: () => {
      clearInterval(timer);
      client.close();
    },
  };
}

type Call = 'save' | 'goal';
/** What happened at `seat`'s paddle line between two states: a save, a goal against, or nothing. */
function call(a: PongState, b: PongState, seat: Seat): Call | null {
  const other = seat === 1 ? 2 : 1;
  const sameScore = a.score[1] === b.score[1] && a.score[2] === b.score[2];
  if (b.score[other] === a.score[other] + 1 && b.score[seat] === a.score[seat]) return 'goal';
  const f = face(seat);
  // Only near the line: a correction about the rival's end can also turn the ball around.
  if (sameScore && a.serve === 0 && Math.abs(a.ball.y - f.y) < 120 && a.ball.vy * f.dir > 0 && b.ball.vy * f.dir < 0) return 'save';
  return null;
}
/** The calls at `seat`'s line through a run of states, with the tick each showed at. */
const calls = (run: { tick: number; state: PongState }[], seat: Seat) =>
  run.flatMap((e, i) => {
    const kind = i > 0 && call(run[i - 1].state, e.state, seat);
    return kind ? [{ tick: e.tick, kind }] : [];
  });

describe('Pong over poor networks', () => {
  it('stays fair and in sync on WiFi and mobile, through a dropped connection', async () => {
    const { referee, log: truth } = pongReferee();
    const live = () => referee.ticking;
    const host = phone(badLink(referee, WIFI, 1).dial, 'host', bot(0x1234), live);
    const guestLink = badLink(referee, MOBILE, 2);
    const guest = phone(guestLink.dial, 'guest', bot(0x9876), live);

    await jest.advanceTimersByTimeAsync(20_000);
    expect(referee.ticking).toBe(true);
    // The mobile phone drops off: the game pauses until it reconnects on its own.
    guestLink.cut();
    expect(referee.ticking).toBe(false);
    const pausedAt = referee.room.data.rt!.tick;
    await jest.advanceTimersByTimeAsync(1500);
    expect(referee.room.data.rt!.tick).toBe(pausedAt);
    for (let s = 0; referee.room.running() || !referee.ticking; s++) {
      if (s > 600) throw new Error('round never ended');
      if (pong.outcome(referee.room.data.state as PongState).status !== 'playing') break;
      await jest.advanceTimersByTimeAsync(1000);
    }
    await jest.advanceTimersByTimeAsync(2000); // the last messages land
    expect(referee.ticking).toBe(false);

    const end = referee.room.data.state as PongState;
    expect(pong.outcome(end).status).toBe('win');
    for (const p of [host, guest]) expect(p.client.snap!.state).toEqual(end);

    for (const p of [host, guest]) {
      const seat = p.seat();
      const played = p.log.filter((e) => e.live && truth[e.tick]);
      // Fair: every save and goal at your own line happened on the referee exactly when your screen showed it.
      const real = calls(truth.map((state, tick) => ({ tick, state })), seat);
      const seen = calls(played, seat);
      expect(seen.map((c) => c.kind)).toEqual(real.map((c) => c.kind));
      seen.forEach((c, i) => expect(Math.abs(c.tick - real[i].tick)).toBeLessThanOrEqual(2));
      expect(real.filter((c) => c.kind === 'save').length).toBeGreaterThan(10);
      // In sync: your paddle, and the ball coming at you in your half, are where the referee had them at that tick.
      // (A few frames miss by a little: the first second, before the clock has measured the lag, and inputs that beat jitter by less than a tick.)
      const paddle = played.filter((e) => truth[e.tick].paddles[seat] === e.state.paddles[seat]).length / played.length;
      const incoming = played.filter((e) => {
        const t = truth[e.tick];
        return t.serve === 0 && t.ball.vy * face(seat).dir > 0 && (t.ball.y - H / 2) * face(seat).dir > 0;
      });
      const ball = incoming.filter((e) => e.state.ball.x === truth[e.tick].ball.x && e.state.ball.y === truth[e.tick].ball.y).length / incoming.length;
      expect(paddle).toBeGreaterThan(0.99);
      expect(incoming.length).toBeGreaterThan(500);
      expect(ball).toBeGreaterThan(0.99);
    }
    host.stop();
    guest.stop();
    referee.close();
  }, 120_000);
});

describe('the real-time loop', () => {
  it('ticks only while a round is live, and stops for good on close', async () => {
    const referee = new Referee(Room.create('pong'), 'K');
    const dial = inProcess((l) => referee.connect(l));
    const tick = () => referee.room.data.rt!.tick;
    const a = new Client(dial, { room: 'K', token: 'a', name: 'A' });
    await jest.advanceTimersByTimeAsync(10);
    expect(referee.ticking).toBe(false); // waiting for the rival
    let b = new Client(dial, { room: 'K', token: 'b', name: 'B' });
    await jest.advanceTimersByTimeAsync(10);
    expect(referee.ticking).toBe(true);
    await jest.advanceTimersByTimeAsync(RESUME_MS - 100);
    expect(tick()).toBe(0); // both phones get a moment to catch up first
    await jest.advanceTimersByTimeAsync(1100);
    expect(tick()).toBeGreaterThan(50);
    expect(a.rt?.tick).toBeGreaterThan(50);

    b.close();
    await jest.advanceTimersByTimeAsync(10);
    expect(referee.ticking).toBe(false); // a player away pauses the game
    const paused = tick();
    await jest.advanceTimersByTimeAsync(5000);
    expect(tick()).toBe(paused);
    b = new Client(dial, { room: 'K', token: 'b', name: 'B' });
    await jest.advanceTimersByTimeAsync(10);
    expect(referee.ticking).toBe(true);

    // Someone reaches 7: the loop stops itself and both phones get the result.
    referee.room.data.state = { ...(referee.room.data.state as PongState), score: { 1: POINTS, 2: 0 } };
    await jest.advanceTimersByTimeAsync(100);
    expect(referee.ticking).toBe(false);
    expect(b.snap?.outcome).toEqual({ status: 'win', winner: 1 });
    a.next(); // a fresh match starts ticking again
    await jest.advanceTimersByTimeAsync(10);
    expect(referee.ticking).toBe(true);
    referee.close();
    expect(referee.ticking).toBe(false);
    a.close();
    b.close();
  });
});

describe('Room real-time inputs', () => {
  const room = () => {
    const r = Room.create('pong', () => 0.5);
    r.join('a', 'A');
    r.join('b', 'B');
    return r;
  };

  it('applies each input at its own tick, skips junk, other rounds and the far future, and never moves in the past', () => {
    const r = room();
    const rt = r.data.rt!;
    r.input(1, 1, 5, [100, 'junk', 300]); // ticks 3, 4, 5
    r.input(1, 2, 0, [700]); // another round
    r.input(1, 1, 10_000, [700]); // too far ahead
    for (let i = 0; i < 3; i++) r.step();
    expect(rt.held[0]).toBeNull();
    r.step();
    expect(rt.held[0]).toBe(100);
    r.step();
    r.step();
    expect(rt.held[0]).toBe(300);
    // Late inputs count from now on, unless a newer one already does.
    r.input(1, 1, 2, [500]);
    expect(rt.held[0]).toBe(300);
    r.input(1, 1, 5, [600]);
    expect(rt.held[0]).toBe(600);
    expect(rt.slack[0]).toBe(-1);
    expect(r.move(1, 'x', 3)).toBe('illegal-move');
  });

  it('survives a save and restore as plain JSON mid-game (what the online server does)', () => {
    const r = room();
    r.input(2, 1, 40, [200]);
    for (let i = 0; i < 20; i++) r.step();
    const back = new Room(JSON.parse(JSON.stringify(r.data)));
    for (let i = 0; i < 60; i++) {
      r.step();
      back.step();
    }
    expect(back.data).toEqual(r.data);
    expect((back.data.state as PongState).paddles).not.toEqual({ 1: W / 2, 2: W / 2 });
  });
});
