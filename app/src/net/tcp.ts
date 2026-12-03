// Local play over WiFi or a hotspot: the host phone runs a TCP server, the other phone connects to it.
// Written against the Node `net` API that react-native-tcp-socket copies, so tests run it on Node's real sockets.
import TcpSocket from 'react-native-tcp-socket';
import { Dial } from './client';
import { lineReader } from './protocol';
import { Referee } from './referee';

export const PORT = 47231;

type Sock = {
  setEncoding(e: 'utf8'): unknown;
  setNoDelay(on: boolean): unknown;
  on(event: string, cb: (...args: any[]) => void): unknown;
  write(s: string): unknown;
  destroy(): unknown;
  remoteAddress?: string;
};

/** Starts listening. Resolves once the port is open; rejects if it can't be (port taken, no network). */
export function hostTcp(referee: Referee, port = PORT): Promise<{ close: () => void }> {
  const socks = new Set<Sock>();
  const server = TcpSocket.createServer((raw) => {
    const s = raw as unknown as Sock;
    socks.add(s);
    s.setEncoding('utf8');
    s.setNoDelay(true); // real-time frames are small: don't let TCP hold them back to batch them
    const side = referee.connect({ send: (t) => s.write(t + '\n'), close: () => s.destroy() }, s.remoteAddress ?? 'unknown');
    let done = false;
    const end = () => {
      if (done) return;
      done = true;
      socks.delete(s);
      side.closed();
    };
    s.on('data', lineReader(side.receive));
    s.on('error', end);
    s.on('close', end);
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen({ port, host: '0.0.0.0' }, () =>
      resolve({
        close: () => {
          socks.forEach((s) => s.destroy());
          server.close();
        },
      }),
    );
  });
}

export function dialTcp(host: string, port = PORT): Dial {
  return ({ onOpen, onMessage, onClose }) => {
    const s = TcpSocket.createConnection({ host, port }, onOpen) as unknown as Sock;
    s.setEncoding('utf8');
    s.setNoDelay(true);
    let done = false;
    const end = () => {
      if (done) return;
      done = true;
      onClose();
    };
    s.on('data', lineReader(onMessage));
    s.on('error', end);
    s.on('close', end);
    return { send: (t) => s.write(t + '\n'), close: () => s.destroy() };
  };
}
