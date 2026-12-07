/** @jest-environment node */
import { Game } from '../../src/engine/core';
import { matchWinner, playerInSeat, recordRound } from '../../src/engine/match';
import { isRealtime } from '../../src/engine/realtime';
import { firstToOf, playable, playableIds } from '../../src/engine/registry';
import { BattleshipView, ShipPlacement } from '../../src/engine/games/battleship';
import { Client, inProcess } from '../../src/net/client';
import { encode, lineReader, MAX_MESSAGE, parseClient } from '../../src/net/protocol';
import { cleanCode, hostFromCode, KEY_LENGTH, makeCode, qrValue, readCode, readQr, toHex } from '../../src/net/code';
import { FREE_MISSES, Referee, TYPED_BUDGET } from '../../src/net/referee';
import { distinctName, Room } from '../../src/net/room';

/** Turn-based games; real-time ones have their own tests. */
const turnIds = playableIds.filter((id) => !isRealtime(playable[id].game));

/** A room with both players in. */
function fullRoom(id: (typeof playableIds)[number]) {
  const room = Room.create(id);
  expect(room.join('host-token', 'Ada')).toBe(1);
  expect(room.join('guest-token', 'Bo')).toBe(2);
  return room;
}

/** Plays rounds with seeded random legal moves until someone takes the match. Returns rounds played. */
function playMatch(room: Room): number {
  const game = playable[room.data.game].game as Game<any, any, any>;
  let seed = 11;
  const rand = (k: number) => (seed = (seed * 1103515245 + 12345) % 2 ** 31) % k;
  let id = 0;
  for (let rounds = 1; rounds < 100; rounds++) {
    for (let steps = 0; ; steps++) {
      if (steps > 2000) throw new Error('round never ended'); // random chess can run long
      const o = game.outcome(room.data.state);
      if (o.status !== 'playing') break;
      const seat = o.toMove[rand(o.toMove.length)];
      const player = playerInSeat(room.data.match, seat);
      const ms = game.moves(room.data.state, seat);
      expect(room.move(player, `m${id++}`, ms[rand(ms.length)])).toBeNull();
    }
    const after = recordRound(room.data.match, game.outcome(room.data.state));
    if (matchWinner(after, firstToOf(room.data.game))) return rounds;
    expect(room.next(room.data.match.round)).toBe(true);
  }
  throw new Error('match never ended');
}

test('two players never share a name', () => {
  const room = Room.create('ttt');
  room.join('a', 'Player 1');
  room.join('b', 'Player 1');
  expect(room.snapshot(null).names).toEqual(['Player 1', 'Player 2']);
  room.join('b', 'Player 1'); // rejoining keeps it distinct
  expect(room.snapshot(null).names).toEqual(['Player 1', 'Player 2']);
  expect(distinctName('ada', 'Ada', 1)).toBe('ada 2');
  expect(distinctName('Player 2', 'Player 2', 1)).toBe('Player 2 2');
  expect(distinctName('Bo', 'Ada', 1)).toBe('Bo');
});

describe('Room', () => {
  it.each(turnIds)('plays a whole match of %s', (id) => {
    const room = fullRoom(id);
    expect(playMatch(room)).toBeGreaterThanOrEqual(firstToOf(id));
    // After the match is won, next starts a fresh one.
    expect(room.next(room.data.match.round)).toBe(true);
    expect(room.data.match).toEqual({ wins: [0, 0], round: 1, draws: 0 });
  });

  it('rejects out of turn and illegal moves', () => {
    const room = fullRoom('ttt');
    // Round 1: Player 1 holds seat 1 and moves first.
    expect(room.move(2, 'a', 0)).toBe('not-your-turn');
    expect(room.move(1, 'b', 9)).toBe('illegal-move');
    expect(room.move(1, 'c', { evil: true })).toBe('illegal-move');
    expect(room.move(1, 'd', 4)).toBeNull();
    expect(room.move(2, 'e', 4)).toBe('illegal-move');
  });

  it('counts a move sent twice only once', () => {
    const room = fullRoom('c4');
    expect(room.move(1, 'x', 3)).toBeNull();
    expect(room.move(1, 'x', 3)).toBe('duplicate');
    expect(room.data.moves).toBe(1);
    expect(room.snapshot(1).ack).toBe('x');
  });

  it('advances only once when both phones tap next', () => {
    const room = fullRoom('ttt');
    expect(room.next(1)).toBe(false); // round not over yet
    for (const [p, cell] of [[1, 0], [2, 3], [1, 1], [2, 4], [1, 2]] as const) room.move(p, `${cell}`, cell);
    expect(room.next(1)).toBe(true);
    expect(room.next(1)).toBe(false);
    expect(room.data.match.round).toBe(2);
    expect(room.data.match.wins).toEqual([1, 0]);
  });

  it('never shows a Rock Paper Scissors pick to the rival before both are in', () => {
    const room = fullRoom('rps');
    room.move(1, 'p1', 'rock');
    expect(JSON.stringify(room.snapshot(2))).not.toContain('rock');
    expect(room.snapshot(2).state).toEqual({ mine: null, theirs: null, rivalLockedIn: true });
    room.move(2, 'p2', 'paper');
    expect(room.snapshot(2).state).toEqual({ mine: 'paper', theirs: 'rock', rivalLockedIn: true });
  });

  it('never shows an Auction bid to the rival before both are in', () => {
    const room = fullRoom('auction');
    room.move(1, 'p1', 13);
    expect(JSON.stringify(room.snapshot(2))).not.toContain('13');
    expect(room.snapshot(2).state).toMatchObject({ mine: null, rivalIn: true });
    room.move(2, 'p2', 4);
    expect(room.snapshot(2).state).toMatchObject({ last: { bids: { 1: 13, 2: 4 }, winner: 1 }, mine: null });
  });

  it('gives a returning token its seat back and turns away a third phone', () => {
    const room = fullRoom('ttt');
    expect(room.join('guest-token', 'Bo again')).toBe(2);
    expect(room.join('stranger', 'Cy')).toBeNull();
    expect(room.snapshot(1).names).toEqual(['Ada', 'Bo again']);
  });

  it('survives a save and restore as plain JSON (what the online server does)', () => {
    const room = fullRoom('dots');
    room.move(1, 'a', 0);
    const back = new Room(JSON.parse(JSON.stringify(room.data)));
    expect(back.move(1, 'a', 0)).toBe('duplicate');
    expect(back.snapshot(2)).toEqual(room.snapshot(2));
  });
});

describe('protocol', () => {
  it('drops junk and oversized messages', () => {
    expect(parseClient('not json')).toBeNull();
    expect(parseClient('{"t":"hello","room":"","token":"x","name":"a"}')).toBeNull();
    expect(parseClient(encode({ t: 'next', round: 1.5 }))).toBeNull();
    expect(parseClient(encode({ t: 'hello', room: 'r', token: 't', name: '  ' + 'z'.repeat(40) }))).toEqual({ t: 'hello', room: 'r', token: 't', name: 'z'.repeat(24) });
    const got: string[] = [];
    const read = lineReader((l) => got.push(l));
    read('{"a":');
    read('1}\n{"b":2}\n');
    read('x'.repeat(MAX_MESSAGE + 1));
    read('\n{"c":3}\n');
    expect(got).toEqual(['{"a":1}', '{"b":2}', '{"c":3}']);
  });
});

describe('Referee + Client', () => {
  const flush = () => new Promise((r) => setTimeout(r, 0));

  it("Battleship: each phone only ever receives its own fleet", async () => {
    const referee = new Referee(Room.create('ship'), 'SECRET');
    const got: Record<string, BattleshipView[]> = { host: [], guest: [] };
    const phone = (token: string, name: string) => {
      const c: Client = new Client(inProcess((l) => referee.connect(l)), { room: 'SECRET', token, name }, () => {
        if (c?.snap) got[token].push(c.snap.state as BattleshipView);
      });
      return c;
    };
    const host = phone('host', 'Ada');
    const guest = phone('guest', 'Bo');
    await flush();
    const across: ShipPlacement[] = [0, 2, 4, 6, 8].map((r) => ({ r, c: 0, across: true }));
    const down: ShipPlacement[] = [1, 3, 5, 7, 9].map((c) => ({ r: 0, c, across: false }));
    host.move({ fleet: across });
    guest.move({ fleet: down });
    // Fire at the next untried cell in turn until someone wins; the in-process link delivers straight away.
    for (let i = 0; referee.room.snapshot(null).outcome.status === 'playing'; i++) {
      if (i > 400) throw new Error('never ended');
      const c = (referee.room.data.state as { turn: number }).turn === 1 ? host : guest;
      const tried = new Set((c.snap!.state as BattleshipView).myShots.map((s) => s.cell));
      c.move({ shot: [...Array(100).keys()].find((x) => !tried.has(x))! });
    }
    const fleets = (referee.room.data.state as { fleets: Record<number, number[][]> }).fleets;
    for (const [token, rivalSeat] of [['host', 2], ['guest', 1]] as const) {
      expect(got[token].length).toBeGreaterThan(50);
      const rivalCells = fleets[rivalSeat].flat();
      got[token].forEach((v, k) => {
        const last = k === got[token].length - 1;
        if (!last) expect(v.rival).toBeNull(); // the whole fleet only shows once the game is over
        const fired = new Set(v.myShots.map((s) => s.cell));
        const shown = new Set([...v.sunk.flat(), ...v.myShots.filter((s) => s.hit).map((s) => s.cell)]);
        // A rival ship cell may only appear once this player has fired at it.
        for (const cell of rivalCells) if (!fired.has(cell)) expect(shown.has(cell)).toBe(false);
        expect(JSON.stringify(v)).not.toContain('fleets');
      });
    }
    host.close();
    guest.close();
  });

  it('plays through the referee and resends an unconfirmed move after a drop', async () => {
    const referee = new Referee(Room.create('ttt'), 'SECRET');
    const host = new Client(inProcess((l) => referee.connect(l)), { room: 'SECRET', token: 'host-token', name: 'Ada' }, () => {}, { retryMs: 1, giveUpMs: 1000 });
    // The guest's link loses everything it sends while `cut` is set, like a dead WiFi.
    let cut = false;
    let guestLink: { close: () => void } | null = null;
    const guest = new Client(
      (h) => {
        const l = inProcess((x) => referee.connect(x))(h);
        guestLink = l;
        return { send: (t) => !cut && l.send(t), close: l.close };
      },
      { room: 'SECRET', token: 'guest-token', name: 'Bo' },
      () => {},
      { retryMs: 1, giveUpMs: 1000 },
    );
    await flush();
    expect(guest.snap?.you).toBe(2);
    expect(guest.snap?.names).toEqual(['Ada', 'Bo']);

    host.move(4);
    cut = true;
    guest.move(0); // lost on the wire
    expect(referee.room.data.moves).toBe(1);
    guestLink!.close();
    expect(host.snap?.away).toEqual([false, true]);
    cut = false;
    await flush();
    await flush();
    expect(guest.status).toBe('connected');
    expect(referee.room.data.moves).toBe(2); // the resent move counted once
    expect(host.snap?.away).toEqual([false, false]);

    const before = referee.room.data.moves;
    guest.move(1); // host's turn now, so refused
    expect(guest.error).toBe('not-your-turn');
    expect(referee.room.data.moves).toBe(before);
    host.close();
    guest.close();
  });

  it('turns away a wrong room code and a third phone', async () => {
    const referee = new Referee(Room.create('ttt'), 'SECRET');
    const dial = inProcess((l) => referee.connect(l));
    const wrong = new Client(dial, { room: 'NOPE', token: 'a-token', name: 'A' }, () => {});
    const a = new Client(dial, { room: 'SECRET', token: 'a-token', name: 'A' }, () => {});
    const b = new Client(dial, { room: 'SECRET', token: 'b-token', name: 'B' }, () => {});
    const c = new Client(dial, { room: 'SECRET', token: 'c-token', name: 'C' }, () => {});
    await flush();
    expect([wrong.status, wrong.error]).toEqual(['rejected', 'wrong-room']);
    expect([c.status, c.error]).toEqual(['rejected', 'full']);
    expect([a.status, b.status]).toEqual(['connected', 'connected']);
    [a, b].forEach((x) => x.close());
  });

  it('slows down an address guessing codes without locking out anyone else', async () => {
    let t = 0;
    const referee = new Referee(Room.create('ttt'), 'SECRET');
    const from = (addr: string) => inProcess((l) => referee.connect(l, addr, () => t));
    const guess = (room: string) => new Client(from('10.0.0.66'), { room, token: 'guess-tok', name: 'G' });
    for (let i = 0; i < FREE_MISSES + 1; i++) guess(`G${i}`);
    await flush();
    // Out of free tries: even the right code waits now, so guessing can't go fast.
    const blocked = guess('SECRET');
    await flush();
    expect([blocked.status, blocked.error]).toEqual(['rejected', 'slow-down']);
    // The real friend on another address gets straight in.
    const real = new Client(from('10.0.0.7'), { room: 'SECRET', token: 'real-tok', name: 'R' });
    await flush();
    expect(real.status).toBe('connected');
    // After the wait, the guesser may try again.
    t += 1000;
    const later = guess('NOPE');
    await flush();
    expect(later.error).toBe('wrong-room');
    real.close();
  });

  it('turns the typed code off after too many wrong guesses, but the QR key still gets in', async () => {
    const referee = new Referee(Room.create('ttt'), 'long-qr-key', undefined, 'K7QZ');
    // One guess per address, so the per address wait never kicks in: only the room wide budget stops this.
    const from = (addr: string) => inProcess((l) => referee.connect(l, addr));
    for (let i = 0; i < TYPED_BUDGET; i++) new Client(from(`10.0.${i >> 8}.${i & 255}`), { room: `G${i}`, token: `g${i}`, name: 'G' });
    await flush();
    const typed = new Client(from('10.9.9.1'), { room: 'K7QZ', token: 'typed-tok', name: 'T' });
    const scanned = new Client(from('10.9.9.2'), { room: 'long-qr-key', token: 'scan-tok', name: 'S' });
    await flush();
    expect([typed.status, typed.error]).toEqual(['rejected', 'typed-off']);
    expect(scanned.status).toBe('connected');
    scanned.close();
  });

  it('lets a phone in with the typed code before any guessing', async () => {
    const referee = new Referee(Room.create('ttt'), 'long-qr-key', undefined, 'K7QZ');
    const c = new Client(inProcess((l) => referee.connect(l, '10.0.0.5')), { room: 'K7QZ', token: 'tok-x', name: 'X' });
    await flush();
    expect(c.status).toBe('connected');
    c.close();
  });

  it('says the connection is lost when the referee stays gone', async () => {
    let up = true;
    const referee = new Referee(Room.create('ttt'), 'S');
    const dial = inProcess((l) => referee.connect(l));
    const seen: string[] = [];
    let link: { close: () => void } | null = null;
    const c = new Client(
      (h) => {
        if (!up) {
          queueMicrotask(h.onClose);
          return { send: () => {}, close: () => {} };
        }
        return (link = dial(h));
      },
      { room: 'S', token: 'tok-1', name: 'A' },
      () => seen.push(c.status),
      { retryMs: 5, giveUpMs: 30 },
    );
    await flush();
    up = false;
    link!.close();
    await new Promise((r) => setTimeout(r, 60));
    expect(seen).toContain('reconnecting');
    expect(c.status).toBe('lost');
    up = true;
    await new Promise((r) => setTimeout(r, 20));
    expect(c.status).toBe('connected'); // it kept trying and came back
    c.close();
  });
});

describe('room codes', () => {
  it('round trips the host address through the 4 character code', () => {
    for (const last of [0, 1, 37, 128, 255]) {
      const code = makeCode(last, 2345);
      expect(code).toMatch(/^[A-HJ-NP-Z2-9]{4}$/);
      expect(readCode(code)).toBe(last);
      expect(hostFromCode(code, '192.168.1.20')).toBe(`192.168.1.${last}`);
    }
    expect(hostFromCode(makeCode(1, 0), '172.20.10.3')).toBe('172.20.10.1'); // iPhone hotspot
    expect(readCode('ABC')).toBeNull();
    expect(readCode('AB0D')).toBeNull(); // 0 is never used
    expect(hostFromCode('ABCD', '0.0.0.0')).toBeNull();
    expect(cleanCode(' ab c-d ')).toBe('ABCD');
  });

  it('reads only well formed QR codes', () => {
    const key = toHex(new Uint8Array(16).fill(171));
    expect(key).toHaveLength(KEY_LENGTH);
    expect(readQr(qrValue('10.0.0.7', key))).toEqual({ ip: '10.0.0.7', key });
    expect(readQr(qrValue('10.0.0.999', key))).toBeNull();
    expect(readQr(qrValue('10.0.0.7', 'K7QZ'))).toBeNull(); // the short code never goes in the QR
    expect(readQr(`https://evil.example/${key}`)).toBeNull();
  });
});
