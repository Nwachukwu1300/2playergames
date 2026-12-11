// End to end: the app's real Client plays a match through this server over WebSockets.
// Runs against a local server, or against a deployed one with SERVER_URL=https://….
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { WebSocket } from 'ws';
import { Client } from '../../app/src/net/client';
import { dialWs } from '../../app/src/net/ws';
import { start } from './index';

let base = process.env.SERVER_URL ?? '';
const web = (process.env.WEB_APP_URL ??= 'https://web.example'); // against a deployed server, pass its WEB_APP_URL
let stop = async () => {};

before(async () => {
  if (base) return;
  const s = await start(0);
  base = `http://127.0.0.1:${s.port}`;
  stop = s.stop;
});
const opened: Client[] = [];
// Close every client even when a test fails, or their reconnect timers keep the run from exiting.
after(() => {
  opened.forEach((c) => c.close());
  return stop();
});

const until = async (what: string, ok: () => boolean, ms = 10_000) => {
  for (const end = Date.now() + ms; !ok(); await new Promise((r) => setTimeout(r, 20))) if (Date.now() > end) throw new Error(`timed out waiting for ${what}`);
};
const player = (room: string, token: string, name: string) => {
  const c = new Client(dialWs(base.replace(/^http/, 'ws')), { room, token, name });
  opened.push(c);
  return c;
};
const newRoom = async (game: string) => {
  const res = await fetch(`${base}/rooms`, { method: 'POST', body: JSON.stringify({ game }) });
  return { status: res.status, body: await res.json() };
};

test('health check and bad requests', async () => {
  assert.equal((await fetch(`${base}/health`)).status, 200);
  assert.equal((await newRoom('not-a-game')).status, 400);
  assert.equal((await fetch(`${base}/rooms`, { method: 'POST', body: 'not json' })).status, 400);
  assert.equal((await fetch(`${base}/nope`)).status, 404);
});

test('two players finish a match, and a dropped player rejoins without a move counting twice', async () => {
  const { status, body: room } = await newRoom('ttt');
  assert.equal(status, 200);
  const host = player(room.key, 'host-token', 'Ada');
  let guest = player(room.code, 'guest-token', 'Bo');
  await until('both players in', () => host.snap?.away[1] === false && guest.snap?.you === 2);

  host.move(0);
  await until('host move', () => guest.snap?.moves === 1);
  guest.move(4);
  await until('guest move', () => host.snap?.moves === 2);

  // The guest's phone drops off; the host sees it, then the guest comes back with the same token.
  guest.close();
  // On Render the proxy holds a closed socket open ~10 s (20 s if the phone just vanishes), so allow for it.
  await until('host sees guest gone', () => host.snap?.away[1] === true, 30_000);
  guest = player(room.code, 'guest-token', 'Bo');
  await until('guest back', () => guest.snap?.you === 2 && host.snap?.away[1] === false);
  assert.equal(guest.snap?.moves, 2);

  for (const [c, cell, n] of [[host, 1, 3], [guest, 5, 4], [host, 2, 5]] as const) {
    c.move(cell);
    await until(`move ${n}`, () => host.snap?.moves === n && guest.snap?.moves === n);
  }
  assert.deepEqual(guest.snap?.outcome, { status: 'win', winner: 1 });
  host.close();
  guest.close();
});

test('a wrong code is turned away, and the invite page shows the code', async () => {
  const stranger = player('ZZZZZZ', 'x-token', 'X');
  await until('rejected', () => stranger.status === 'rejected');
  assert.equal(stranger.error, 'wrong-room');

  const { body: room } = await newRoom('rps');
  const page = await (await fetch(`${base}/j/${room.code}`)).text();
  assert.match(page, new RegExp(`twoplayergames://online/${room.code}`));
});

test('only the web app and the phone apps may make rooms or open sockets', async () => {
  const post = (origin: string) => fetch(`${base}/rooms`, { method: 'POST', headers: { origin }, body: '{"game":"ttt"}' });
  const ok = await post(web);
  assert.equal(ok.status, 200);
  assert.equal(ok.headers.get('access-control-allow-origin'), web);
  const other = await post('https://other.example');
  assert.equal(other.status, 403);
  assert.equal(other.headers.get('access-control-allow-origin'), null);

  const opens = (origin?: string) =>
    new Promise<boolean>((resolve) => {
      const ws = new WebSocket(base.replace(/^http/, 'ws'), origin ? { origin } : {});
      ws.on('open', () => (ws.close(), resolve(true)));
      ws.on('error', () => resolve(false));
    });
  assert.equal(await opens(web), true);
  assert.equal(await opens(), true); // no Origin: tests and other tools
  assert.equal(await opens(base), true); // the phone apps send the server's own address
  assert.equal(await opens('https://other.example'), false);
  assert.equal(await opens('null'), false);

  const { body: room } = await newRoom('rps');
  assert.match(await (await fetch(`${base}/j/${room.code}`)).text(), new RegExp(`${web}/j/${room.code}`));
});

test('chess is bundled: moves are checked by chess.js on the server', async () => {
  const { body: room } = await newRoom('chess');
  const host = player(room.key, 'chess-host', 'Ada');
  const guest = player(room.code, 'chess-guest', 'Bo');
  await until('both players in', () => host.snap?.away[1] === false && guest.snap?.you === 2);
  host.move({ from: 'e2', to: 'e5' }); // illegal: pawns can't move three squares
  await until('illegal move refused', () => host.error === 'illegal-move');
  assert.equal(host.snap?.moves, 0);
  host.move({ from: 'e2', to: 'e4' });
  await until('guest sees e4', () => guest.snap?.moves === 1);
  assert.match((guest.snap?.state as { fen: string }).fen, /4P3/);
});

test('pong runs on the server: frames flow and a paddle input lands where the server put it', async () => {
  const { body: room } = await newRoom('pong');
  const host = player(room.key, 'pong-host', 'Ada');
  const guest = player(room.code, 'pong-guest', 'Bo');
  await until('ticking', () => (guest.rt?.tick ?? 0) > 0 && host.rt !== null); // a second after both are in
  const seat = host.rt!.seat;
  host.input(1, host.rt!.tick + 3, [120]);
  await until('guest sees the host paddle move', () => (guest.rt!.state as { paddles: Record<number, number> }).paddles[seat] === 120);
  host.close();
  guest.close();
});
