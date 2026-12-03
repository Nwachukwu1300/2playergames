/** @jest-environment node */
// Real TCP sockets on this machine: the app's transport code, with Node's `net` standing in for react-native-tcp-socket.
import { PongState } from '../../src/engine/games/pong';
import { Client } from '../../src/net/client';
import { Referee } from '../../src/net/referee';
import { Room } from '../../src/net/room';
import { dialTcp, hostTcp } from '../../src/net/tcp';

jest.mock('react-native-tcp-socket', () => jest.requireActual('net'));

const until = async (ok: () => boolean, ms = 3000) => {
  const end = Date.now() + ms;
  while (!ok()) {
    if (Date.now() > end) throw new Error('timed out');
    await new Promise((r) => setTimeout(r, 10));
  }
};

it('two phones finish a Tic Tac Toe round over TCP, surviving a dropped socket', async () => {
  const PORT = 47999;
  const referee = new Referee(Room.create('ttt'), 'ROOM42');
  const server = await hostTcp(referee, PORT);
  const opts = { retryMs: 20, giveUpMs: 2000 };

  const sockets: { close: () => void }[] = [];
  const dial = dialTcp('127.0.0.1', PORT);
  const tracked: typeof dial = (h) => {
    const l = dial(h);
    sockets.push(l);
    return l;
  };
  const a = new Client(tracked, { room: 'ROOM42', token: 'tok-a', name: 'Ada' }, () => {}, opts);
  await until(() => a.snap !== null);
  const b = new Client(tracked, { room: 'ROOM42', token: 'tok-b', name: 'Bo' }, () => {}, opts);
  await until(() => a.snap?.away[1] === false && b.snap !== null);
  expect(b.snap!.you).toBe(2);

  // Ada (seat 1 in round 1) goes for the top row; Bo plays the middle row.
  const moves: [Client, number][] = [[a, 0], [b, 3], [a, 1], [b, 4]];
  for (const [c, cell] of moves) {
    const n = referee.room.data.moves;
    c.move(cell);
    await until(() => referee.room.data.moves === n + 1 && a.snap!.moves === n + 1 && b.snap!.moves === n + 1);
  }

  // Bo's connection dies; Ada sees it, Bo reconnects with the same token and gets seat 2 back.
  sockets[sockets.length - 1].close();
  await until(() => a.snap!.away[1] === true);
  await until(() => b.status === 'connected' && a.snap!.away[1] === false);
  expect(b.snap!.you).toBe(2);

  a.move(2);
  await until(() => b.snap!.outcome.status === 'win');
  expect(b.snap!.outcome).toEqual({ status: 'win', winner: 1 });
  expect(referee.room.data.moves).toBe(5);

  a.close();
  b.close();
  server.close();
});

it('Pong frames and inputs flow over TCP, with the host phone as referee', async () => {
  const PORT = 47998;
  const referee = new Referee(Room.create('pong'), 'PONG42');
  const server = await hostTcp(referee, PORT);
  const dial = dialTcp('127.0.0.1', PORT);
  const a = new Client(dial, { room: 'PONG42', token: 'tok-a', name: 'Ada' });
  const b = new Client(dial, { room: 'PONG42', token: 'tok-b', name: 'Bo' });
  await until(() => (b.rt?.tick ?? 0) > 0 && a.rt !== null, 5000); // ticking starts a second after both are in
  const seat = a.rt!.seat;
  a.input(1, a.rt!.tick + 3, [100]);
  await until(() => (b.rt!.state as PongState).paddles[seat] === 100, 3000);
  a.close();
  b.close();
  referee.close();
  server.close();
});
