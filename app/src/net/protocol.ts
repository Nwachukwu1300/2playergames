// Messages between a phone and the referee (host phone or online server). JSON text; TCP adds a newline after each.
import { playable } from '../engine/registry';
import { Snapshot } from './room';

export type Hello = { t: 'hello'; room: string; token: string; name: string };
export type ClientMsg = Hello | { t: 'move'; id: string; move: unknown } | { t: 'next'; round: number };
export type ServerMsg = { t: 'snap'; snap: Snapshot } | { t: 'error'; code: string; id?: string };

/** Longest message we accept. A whole Dots and Boxes snapshot is about 1 KB. */
export const MAX_MESSAGE = 64 * 1024;

export const encode = (m: ClientMsg | ServerMsg) => JSON.stringify(m);

const str = (x: unknown, max: number): x is string => typeof x === 'string' && x.length > 0 && x.length <= max;

function parse(text: string): any {
  if (text.length > MAX_MESSAGE) return null;
  try {
    const m = JSON.parse(text);
    return m && typeof m === 'object' ? m : null;
  } catch {
    return null;
  }
}

/** Shape check for anything a phone sends. Returns null for junk. The move itself is checked later by play(). */
export function parseClient(text: string): ClientMsg | null {
  const m = parse(text);
  if (m?.t === 'hello' && str(m.room, 32) && str(m.token, 64) && typeof m.name === 'string') {
    return { t: 'hello', room: m.room, token: m.token, name: m.name.trim().slice(0, 24) || 'Player' };
  }
  if (m?.t === 'move' && str(m.id, 64) && 'move' in m) return { t: 'move', id: m.id, move: m.move };
  if (m?.t === 'next' && Number.isInteger(m.round)) return { t: 'next', round: m.round };
  return null;
}

/** Shape check for what the referee sends, enough that a bad message can't crash the screen. */
export function parseServer(text: string): ServerMsg | null {
  const m = parse(text);
  const s = m?.snap;
  if (m?.t === 'snap' && s && s.game in playable && s.match && s.outcome && Array.isArray(s.names) && Array.isArray(s.away)) return m;
  if (m?.t === 'error' && typeof m.code === 'string') return m;
  return null;
}

/** Splits a TCP byte stream into lines. Drops anything that grows past MAX_MESSAGE without a newline. */
export function lineReader(onLine: (line: string) => void): (chunk: string) => void {
  let buf = '';
  return (chunk) => {
    buf += chunk;
    let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i);
      buf = buf.slice(i + 1);
      if (line) onLine(line);
    }
    if (buf.length > MAX_MESSAGE) buf = '';
  };
}

/** One open connection, whatever carries it (TCP, WebSocket or in-process). */
export type Link = { send(text: string): void; close(): void };
