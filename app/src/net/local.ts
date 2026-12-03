// Setting up a local (no internet) match on this phone: host one, or join one.
import { AppState } from 'react-native';
import * as Crypto from 'expo-crypto';
import { PlayableId } from '../engine/registry';
import { Client, inProcess } from './client';
import LocalIp from '../../modules/local-ip/src/LocalIpModule';
import { cleanCode, hostFromCode, makeCode, pickLocalIp, qrValue, readQr, toHex } from './code';
import { Referee } from './referee';
import { Room } from './room';
import { dialTcp, hostTcp } from './tcp';

/** A live two phone match: the Match screen plays through `client`, and calls `stop` when it leaves. */
export type Net = { client: Client; mode: 'local' | 'online'; stop: () => void };

/** Thrown as Error messages so screens can say something useful. */
export type SetupError = 'no-network' | 'bad-code' | 'port-busy' | 'no-internet' | 'busy' | 'server-down';

const newToken = () => toHex(Crypto.getRandomBytes(16));

async function myIp(): Promise<string> {
  const ip = pickLocalIp(LocalIp.addresses());
  if (!ip) throw new Error('no-network' satisfies SetupError);
  return ip;
}

export async function hostLocal(game: PlayableId, name: string): Promise<Net & { code: string; qr: string }> {
  const ip = await myIp();
  const [hi, lo] = Crypto.getRandomBytes(2);
  const code = makeCode(Number(ip.split('.')[3]), ((hi << 8) | lo) & 4095);
  const key = toHex(Crypto.getRandomBytes(16));
  const referee = new Referee(Room.create(game), key, undefined, code);
  const client = new Client(inProcess((l) => referee.connect(l)), { room: key, token: newToken(), name });
  // The host takes seat 1 before the port opens, so nobody else can grab it first.
  await new Promise((r) => setTimeout(r, 0));

  const listen = async () => {
    for (let tries = 0; ; tries++) {
      try {
        return await hostTcp(referee);
      } catch {
        if (tries >= 3) throw new Error('port-busy' satisfies SetupError);
        await new Promise((r) => setTimeout(r, 500)); // the old socket may take a moment to let go of the port
      }
    }
  };
  let server = await listen();

  // iOS stops sockets while the app is in the background. Coming back, listen again; the room is still in memory
  // and the other phone's reconnect loop finds us.
  let wentAway = false;
  const sub = AppState.addEventListener('change', (s) => {
    if (s === 'background') wentAway = true;
    if (s !== 'active' || !wentAway) return;
    wentAway = false;
    server.close();
    listen()
      .then((next) => (server = next))
      .catch((e) => console.warn('Could not listen again after returning to the app', e));
  });

  return {
    client,
    mode: 'local',
    code,
    qr: qrValue(ip, key),
    stop: () => {
      sub.remove();
      client.close();
      server.close();
      referee.close();
    },
  };
}

/** `input` is a typed room code or a scanned QR code. */
export async function joinLocal(input: string, name: string): Promise<Net> {
  const qr = readQr(input.trim());
  const room = qr?.key ?? cleanCode(input);
  const host = qr?.ip ?? hostFromCode(room, await myIp());
  if (!host) throw new Error('bad-code' satisfies SetupError);
  const client = new Client(dialTcp(host), { room, token: newToken(), name });
  return { client, mode: 'local', stop: () => client.close() };
}
