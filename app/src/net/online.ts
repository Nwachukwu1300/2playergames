// Setting up an online match: the game server holds the room and checks every move.
import * as Crypto from 'expo-crypto';
import { PlayableId } from '../engine/registry';
import { Client } from './client';
import { cleanCode, inviteCode, ONLINE_CODE_LENGTH, toHex } from './code';
import type { Net, SetupError } from './local';
import { dialWs } from './ws';

/** The game server. To try a server on your Mac, set EXPO_PUBLIC_SERVER_URL=http://<Mac's IP>:8080. */
export const SERVER = process.env.EXPO_PUBLIC_SERVER_URL ?? 'https://tussle-server-hqqr.onrender.com';
const socketUrl = () => SERVER.replace(/^http/, 'ws');
const newToken = () => toHex(Crypto.getRandomBytes(16));
const fail = (e: SetupError) => new Error(e);

export async function hostOnline(game: PlayableId, name: string): Promise<Net & { code: string; invite: string }> {
  // A plain string body goes as text/plain, a "simple" request, so the web build needs no CORS preflight.
  const res = await fetch(`${SERVER}/rooms`, { method: 'POST', body: JSON.stringify({ game }) }).catch(() => null);
  if (!res) throw fail('no-internet');
  if (res.status === 429) throw fail('busy');
  const room = res.ok ? await res.json().catch(() => null) : null;
  if (typeof room?.key !== 'string' || typeof room?.code !== 'string') throw fail('server-down');
  const client = new Client(dialWs(socketUrl()), { room: room.key, token: newToken(), name });
  return { client, mode: 'online', code: room.code, invite: `${SERVER}/j/${room.code}`, stop: () => client.close() };
}

/** `input` is a typed room code or an invite link. */
export async function joinOnline(input: string, name: string): Promise<Net> {
  const code = inviteCode(input) ?? cleanCode(input);
  if (code.length !== ONLINE_CODE_LENGTH) throw fail('bad-code');
  const client = new Client(dialWs(socketUrl()), { room: code, token: newToken(), name });
  return { client, mode: 'online', stop: () => client.close() };
}
