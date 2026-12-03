/** @jest-environment node */
// Real-time play over poor networks: a fake link delays, reorders and drops messages, and the game must stay fair and in sync.
import { Seat } from '../../src/engine/core';
import { airHockey, HockeyState, MALLET_R, PUCK_R } from '../../src/engine/games/airHockey';
import { face, H, pong, PongState, POINTS, W } from '../../src/engine/games/pong';
import { DuelState, DuelView, reactionDuel } from '../../src/engine/games/reactionDuel';
import { rand, RealtimeGame } from '../../src/engine/realtime';
import { PlayableId } from '../../src/engine/registry';
import { Client, Dial, inProcess } from '../../src/net/client';
import { Predictor } from '../../src/net/predict';
import { Link } from '../../src/net/protocol';
import { Referee, RESUME_MS } from '../../src/net/referee';
import { MAX_LAG, Room } from '../../src/net/room';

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

/** A referee that logs the real state at every tick. */
function loggedReferee<S>(id: PlayableId) {
  const referee = new Referee(Room.create(id, () => 0.25), 'K');
  const room = referee.room;
  const log: S[] = [room.data.state as S];
  const step = room.step.bind(room);
  room.step = () => {
    step();
    log[room.data.rt!.tick] = room.data.state as S;
  };
  return { referee, log };
}

type Aim<S> = (s: S, seat: Seat) => unknown;

/** Chases the ball when it comes its way, off by a set amount each approach, so some points are lost. */
const bot =
  (salt: number): Aim<PongState> =>
  (s, seat) => {
    if (s.serve > 0 || s.ball.vy * face(seat).dir <= 0) return W / 2;
    const [e] = rand(s.seed ^ salt ^ Math.round(Math.abs(s.ball.vx) * 1000));
    return s.ball.x + (e * 2 - 1) * 170;
  };

/**
 * A phone: a Client over `dial`, and a Predictor its "board" reads every animation frame, logging what it showed.
 * `live` says whether the game was running then (frames drawn while it was paused or cut off are frozen, not played).
 */
function phone<S>(game: RealtimeGame<S, any>, dial: Dial, token: string, aim: Aim<S>, live: () => boolean) {
  const client = new Client(dial, { room: 'K', token, name: token });
  const pred = new Predictor(game, client);
  const log: { tick: number; state: S; live: boolean }[] = [];
  const timer = setInterval(() => {
    const shown = pred.frame(Date.now());
    if (shown === null) return;
    // The unsmoothed prediction where there is one; games without prediction show the referee's view.
    const s = (pred.state ?? shown) as S;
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
    const { referee, log: truth } = loggedReferee<PongState>('pong');
    const live = () => referee.ticking && !referee.waiting;
    const host = phone(pong, badLink(referee, WIFI, 1).dial, 'host', bot(0x1234), live);
    const guestLink = badLink(referee, MOBILE, 2);
    const guest = phone(pong, guestLink.dial, 'guest', bot(0x9876), live);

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
      // (The few misses are mostly the inputs still on the wire when the mobile connection was cut.)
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

/** Plays until the referee's round is over, then lets the last messages land. */
async function untilOver(referee: Referee) {
  for (let s = 0; referee.room.realtime!.outcome(referee.room.data.state).status === 'playing'; s++) {
    if (s > 900) throw new Error('round never ended');
    await jest.advanceTimersByTimeAsync(1000);
  }
  await jest.advanceTimersByTimeAsync(2000);
}

/** Hockey bot: strikes the puck from behind when it is in its half, else guards its goal. Misjudges by a set amount. */
const striker =
  (salt: number): Aim<HockeyState> =>
  (s, seat) => {
    const dir = seat === 1 ? 1 : -1; // towards this seat's own goal
    const mine = (s.puck.y - H / 2) * dir > 0;
    if (!mine || s.serve > 0) return { x: W / 2, y: seat === 1 ? H - 140 : 140 };
    const [e] = rand(s.seed ^ salt ^ Math.round(s.puck.y));
    return { x: s.puck.x + (e * 2 - 1) * 60, y: s.puck.y + dir * (PUCK_R + MALLET_R - 20) };
  };

describe('Air Hockey over poor networks', () => {
  it('stays in sync on WiFi and mobile, with your own mallet exactly where you put it', async () => {
    const { referee, log: truth } = loggedReferee<HockeyState>('hockey');
    const live = () => referee.ticking && !referee.waiting;
    const host = phone(airHockey, badLink(referee, WIFI, 3).dial, 'host', striker(0x55), live);
    const guest = phone(airHockey, badLink(referee, MOBILE, 4).dial, 'guest', striker(0x77), live);
    await untilOver(referee);
    expect(referee.ticking).toBe(false);

    const end = referee.room.data.state as HockeyState;
    expect(airHockey.outcome(end).status).toBe('win');
    for (const p of [host, guest]) expect(p.client.snap!.state).toEqual(end);
    for (const p of [host, guest]) {
      const seat = p.seat();
      const played = p.log.filter((e) => e.live && truth[e.tick]);
      const same = (a: { x: number; y: number }, b: { x: number; y: number }) => a.x === b.x && a.y === b.y;
      // Your mallet is where the referee had it at that tick. (The puck after a hard rival shot can't be: on a laggy
      // link the shot is only heard about one round trip later, and is shown from then on.)
      const mallet = played.filter((e) => same(truth[e.tick].mallets[seat], e.state.mallets[seat])).length / played.length;
      expect(played.length).toBeGreaterThan(3000);
      expect(mallet).toBeGreaterThan(0.99);
    }
    host.stop();
    guest.stop();
    referee.close();
  }, 300_000);
});

/**
 * A Reaction Duel player: taps Ready, then taps `reaction` ms after its own phone shows GO, reporting `claim` instead
 * of the real time if given (a modified app).
 */
const duelist = (reaction: number, claim?: number): Aim<DuelView> => {
  let shownAt: number | null = null;
  let tap: { tap: number } | null = null;
  return (s) => {
    if (s.phase !== 'go') return 'ready';
    shownAt ??= Date.now();
    if (!tap && Date.now() - shownAt >= reaction) tap = { tap: claim ?? Date.now() - shownAt };
    return tap ?? 'ready';
  };
};

/**
 * Plays one Duel round between two phones, each on its own link. Whoever's hello lands first is Player 1, so results
 * come back by phone: `a` is the first phone given, `b` the second.
 */
async function duelRound(a: [Profile, Aim<DuelView>], b: [Profile, Aim<DuelView>], referee = new Referee(Room.create('react', () => 0.25), 'K')) {
  const live = () => true;
  const pa = phone(reactionDuel, badLink(referee, a[0], 5).dial, 'a', a[1], live);
  const pb = phone(reactionDuel, badLink(referee, b[0], 6).dial, 'b', b[1], live);
  await untilOver(referee);
  const end = referee.room.data.state as DuelState;
  for (const p of [pa, pb]) expect(p.client.snap!.state).toEqual(reactionDuel.view(end, p.seat())); // both phones got the result
  const o = reactionDuel.outcome(end);
  const [sa, sb] = [pa.seat(), pb.seat()];
  const lagMs = (seat: Seat) => (referee.room.data.rt!.lag[referee.room.data.players.findIndex((x) => x?.token === (seat === sa ? 'a' : 'b'))] * 1000) / reactionDuel.hz;
  pa.stop();
  pb.stop();
  referee.close();
  return {
    a: end.result[sa],
    b: end.result[sb],
    winner: o.status === 'win' ? (o.winner === sa ? 'a' : 'b') : o.status,
    lagA: lagMs(sa),
  };
}

describe('Reaction Duel over poor networks', () => {
  it('the faster player wins whichever of them has the worse link', async () => {
    const fastOnMobile = await duelRound([MOBILE, duelist(230)], [WIFI, duelist(280)]);
    const fastOnWifi = await duelRound([WIFI, duelist(230)], [MOBILE, duelist(280)]);
    for (const r of [fastOnMobile, fastOnWifi]) {
      expect(r.winner).toBe('a');
      // Each phone timed its own reaction, so lag added nothing (one 16 ms frame of rounding at most).
      expect(r.a).toBeGreaterThanOrEqual(230);
      expect(r.a).toBeLessThan(230 + 20);
      expect(r.b).toBeGreaterThanOrEqual(280);
      expect(r.b).toBeLessThan(280 + 20);
    }
  }, 120_000);

  it('a tap after the referee sent GO but before this phone showed it is a false start', async () => {
    const referee = new Referee(Room.create('react', () => 0.25), 'K');
    let tappedAt = -1;
    // On mobile, GO reaches this phone a while after the referee sends it. This player jumps the moment the referee
    // has sent it, while their own screen still says wait.
    const jumpy: Aim<DuelView> = (s) => {
      const real = referee.room.data.state as DuelState;
      if (s.phase === 'wait' && real.phase === 'go') {
        if (tappedAt < 0) tappedAt = real.tick;
        return 'early';
      }
      return 'ready';
    };
    const r = await duelRound([MOBILE, jumpy], [WIFI, duelist(400)], referee);
    expect(tappedAt).toBeGreaterThan(0);
    expect(r.a).toBe('early');
    expect(r.winner).toBe('b');
  }, 120_000);

  it('a modified app claiming a faster time than it took gains no more than its own lag', async () => {
    // Really takes 600 ms but says 150. The referee knows when GO went and how far behind that phone runs.
    const r = await duelRound([MOBILE, duelist(600, 150)], [WIFI, duelist(300)]);
    expect(r.a).toBeGreaterThanOrEqual(600 - r.lagA - 120);
    expect(r.winner).toBe('b');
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
    // Late inputs count from now on, unless the referee already has one for that tick or later.
    r.input(1, 1, 2, [500]);
    r.input(1, 1, 5, [600]); // tick 5 already played as 300: the first copy wins
    expect(rt.held[0]).toBe(300);
    expect(rt.slack[0]).toBe(5); // and a resent message doesn't change how early the first copy was
    r.step(); // tick 6 plays with nothing new
    r.input(1, 1, 7, [100, 650]); // tick 6 is late but newer than what was held, so it counts now; tick 7 waits for its turn
    expect([rt.held[0], rt.queue[0][7]]).toEqual([100, 650]);
    r.input(1, 1, 8, [610]);
    expect([rt.slack[0], rt.stamp[0]]).toEqual([1, 8]);
    // The tick the phone had last seen measures its lag.
    r.input(1, 1, 9, [620], 2);
    expect(rt.lag[0]).toBe(5);
    // A phone claiming to have seen nothing for ages can't make its lag look bigger than the cap.
    for (let i = 0; i < 200; i++) r.step();
    r.input(1, 1, rt.tick + 1, [630], 0);
    expect(rt.lag[0]).toBe(MAX_LAG);
    expect(r.move(1, 'x', 3)).toBe('illegal-move');
  });

  it('Reaction Duel: a tap sent during the wait, aimed at a tick after GO, is a false start', () => {
    const r = Room.create('react', () => 0.5);
    r.join('a', 'A');
    r.join('b', 'B');
    const rt = r.data.rt!;
    for (const p of [1, 2] as const) r.input(p, 1, rt.tick, ['ready']);
    r.step();
    expect((r.data.state as DuelState).phase).toBe('wait');
    // A modified app can't know when GO comes, but it can aim far enough ahead (the wait is at most 4.5 s). Here it
    // lands 5 ticks after GO, sent while the referee is still waiting, with a fake 101 ms.
    const goAt = (r.data.state as DuelState).goAt;
    while (rt.tick < goAt - 10) r.step();
    r.input(1, 1, goAt + 5, [{ tap: 101 }]);
    for (let i = 0; i < 400 && reactionDuel.outcome(r.data.state as DuelState).status === 'playing'; i++) r.step();
    expect((r.data.state as DuelState).result[1]).toBe('early');
    expect(reactionDuel.outcome(r.data.state as DuelState)).toEqual({ status: 'win', winner: 2 });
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
