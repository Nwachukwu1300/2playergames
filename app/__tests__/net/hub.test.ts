/** @jest-environment node */
import { Client, inProcess } from '../../src/net/client';
import { inviteCode, ONLINE_CODE_LENGTH } from '../../src/net/code';
import { addressGroup, CREATES_PER_WINDOW, Hub, IDLE_MS } from '../../src/net/hub';
import { FREE_MISSES } from '../../src/net/referee';

const flush = () => new Promise((r) => setTimeout(r, 0));
let seed = 1;
const bytes = (n: number) => Uint8Array.from({ length: n }, () => (seed = (seed * 1103515245 + 12345) % 2 ** 31) & 255);

function setup() {
  let t = 0;
  const hub = new Hub(bytes, () => t);
  const dial = (from: string) => inProcess((l) => hub.connect(l, from));
  const join = (room: string, from: string, token = `${from}-tok`) => new Client(dial(from), { room, token, name: from });
  return { hub, join, tick: (ms: number) => (t += ms) };
}

describe('Hub', () => {
  it('puts the host in by key and the friend in by code, and plays the match', async () => {
    const { hub, join } = setup();
    const room = hub.create('ttt', 'host-ip')!;
    expect(room.key).toMatch(/^[0-9a-f]{32}$/);
    expect(room.code).toHaveLength(ONLINE_CODE_LENGTH);
    const host = join(room.key, 'host-ip');
    const guest = join(room.code, 'guest-ip');
    await flush();
    expect([host.snap?.you, guest.snap?.you]).toEqual([1, 2]);
    expect(guest.snap?.game).toBe('ttt');

    for (const [c, cell] of [[host, 0], [guest, 3], [host, 1], [guest, 4], [host, 2]] as const) {
      c.move(cell);
      await flush();
    }
    expect(guest.snap?.outcome).toMatchObject({ status: 'win', winner: 1 });
    expect(guest.snap?.match.round).toBe(1);
    host.close();
    guest.close();
  });

  it('keeps rooms apart and turns away a third phone', async () => {
    const { hub, join } = setup();
    const a = hub.create('ttt', 'x')!;
    const b = hub.create('c4', 'x')!;
    const [a1, a2, a3, b1] = [join(a.code, 'p1'), join(a.code, 'p2'), join(a.code, 'p3'), join(b.code, 'p4')];
    await flush();
    expect([a3.status, a3.error]).toEqual(['rejected', 'full']);
    expect([a1.snap?.game, b1.snap?.game]).toEqual(['ttt', 'c4']);
    expect(b1.snap?.names[0]).toBe('p4');
    [a1, a2, b1].forEach((c) => c.close());
  });

  it('slows down one address guessing codes, without blocking anyone else', async () => {
    const { hub, join, tick } = setup();
    const room = hub.create('ttt', 'host-ip')!;
    for (let i = 0; i < FREE_MISSES + 1; i++) join(`WRONG${i}`, 'guesser');
    await flush();
    const blocked = join(room.code, 'guesser');
    const friend = join(room.code, 'friend');
    await flush();
    expect([blocked.status, blocked.error]).toEqual(['rejected', 'slow-down']);
    expect(friend.status).toBe('connected');
    tick(1000);
    const later = join('NOPE12', 'guesser');
    await flush();
    expect(later.error).toBe('wrong-room');
    friend.close();
  });

  it('deletes a room once nobody has been in it for a while, and its code stops working', async () => {
    const { hub, join, tick } = setup();
    const room = hub.create('ttt', 'host-ip')!;
    const host = join(room.key, 'host-ip');
    await flush();
    tick(IDLE_MS * 2);
    hub.sweep();
    expect(hub.size).toBe(1); // someone is still connected
    host.close();
    tick(IDLE_MS - 1);
    hub.sweep();
    expect(hub.size).toBe(1); // not idle long enough yet
    tick(1);
    hub.sweep();
    expect(hub.size).toBe(0);
    const late = join(room.code, 'friend');
    await flush();
    expect(late.error).toBe('wrong-room');
  });

  it('limits how many rooms one address can open', () => {
    const { hub, tick } = setup();
    for (let i = 0; i < CREATES_PER_WINDOW; i++) expect(hub.create('ttt', 'spammer')).not.toBeNull();
    expect(hub.create('ttt', 'spammer')).toBeNull();
    expect(hub.create('ttt', 'someone-else')).not.toBeNull();
    tick(10 * 60_000);
    expect(hub.create('ttt', 'spammer')).not.toBeNull();
  });
});

test('reads the code from an invite link', () => {
  expect(inviteCode('https://tussle-server-hqqr.onrender.com/j/K7QZ2X')).toBe('K7QZ2X');
  expect(inviteCode(' twoplayergames://online/k7qz2x ')).toBe('K7QZ2X');
  expect(inviteCode('K7QZ2X')).toBeNull();
  expect(inviteCode('https://evil.example/j/K7QZ2X/extra')).toBeNull();
});

test('one IPv6 connection counts as one caller, so switching addresses inside it does not reset the slowdown', () => {
  expect(addressGroup('2001:db8:aa:1::5')).toBe('2001:db8:aa:1::/64');
  expect(addressGroup('2001:0db8:00aa:0001:ffff:1:2:3')).toBe('2001:db8:aa:1::/64');
  expect(addressGroup('2001:db8::1')).toBe('2001:db8:0:0::/64');
  expect(addressGroup('::ffff:10.0.0.7')).toBe('10.0.0.7');
  expect(addressGroup('10.0.0.7')).toBe('10.0.0.7');
  expect(() => addressGroup('1:2:3:4:5:6:7::8:9')).not.toThrow(); // malformed input must never crash the server

  const hub = new Hub(bytes, () => 0);
  for (let i = 0; i < CREATES_PER_WINDOW; i++) expect(hub.create('ttt', `2001:db8:aa:1::${i.toString(16)}`)).not.toBeNull();
  expect(hub.create('ttt', '2001:db8:aa:1:9999::1')).toBeNull();
  expect(hub.create('ttt', '2001:db8:aa:2::1')).not.toBeNull();
});
