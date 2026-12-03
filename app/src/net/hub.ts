// The online server's rooms: makes them, and sends each new connection to the room its hello names.
import { PlayableId } from '../engine/registry';
import { ALPHABET, KEY_LENGTH, ONLINE_CODE_LENGTH, toHex } from './code';
import { encode, Link, parseClient } from './protocol';
import { Backoff, Referee } from './referee';
import { Room } from './room';

/** A room nobody has been connected to for this long is deleted. */
export const IDLE_MS = 15 * 60_000;
/** Rooms one address may make per window. */
export const CREATES_PER_WINDOW = 20;
const CREATE_WINDOW_MS = 10 * 60_000;
const MAX_ROOMS = 10_000;

type Entry = { referee: Referee; key: string; code: string; live: number; idleSince: number };

export class Hub {
  private byKey = new Map<string, Entry>();
  private byCode = new Map<string, Entry>();
  private backoff = new Backoff();
  private creates = new Map<string, number[]>();

  constructor(
    private randomBytes: (n: number) => Uint8Array,
    private now = Date.now,
  ) {}

  get size() {
    return this.byKey.size;
  }

  /** The host joins with `key`, the friend types `code`. null when `from` made too many rooms lately or the server is full. */
  create(game: PlayableId, address: string): { key: string; code: string } | null {
    const from = addressGroup(address);
    const t = this.now();
    const recent = (this.creates.get(from) ?? []).filter((x) => t - x < CREATE_WINDOW_MS);
    if (recent.length >= CREATES_PER_WINDOW || this.byKey.size >= MAX_ROOMS) return null;
    this.creates.set(from, [...recent, t]);

    const key = toHex(this.randomBytes(KEY_LENGTH / 2));
    let code: string;
    do code = Array.from(this.randomBytes(ONLINE_CODE_LENGTH), (b) => ALPHABET[b & 31]).join(''); // 32 symbols, so & 31 is unbiased
    while (this.byCode.has(code));

    const entry: Entry = { referee: new Referee(Room.create(game), key, undefined, code), key, code, live: 0, idleSince: t };
    this.byKey.set(key, entry);
    this.byCode.set(code, entry);
    return { key, code };
  }

  /** Call for each new connection, like Referee.connect. `from` is the remote address. */
  connect(link: Link, address: string): { receive: (text: string) => void; closed: () => void } {
    const from = addressGroup(address);
    let entry: Entry | null = null;
    let side: ReturnType<Referee['connect']> | null = null;
    const fail = (code: string) => {
      link.send(encode({ t: 'error', code }));
      link.close();
    };
    return {
      receive: (text) => {
        if (side) return side.receive(text);
        const msg = parseClient(text);
        if (msg?.t !== 'hello') return;
        const t = this.now();
        if (this.backoff.waiting(from, t)) return fail('slow-down');
        const e = this.byKey.get(msg.room) ?? this.byCode.get(msg.room);
        if (!e) {
          this.backoff.miss(from, t);
          return fail('wrong-room');
        }
        entry = e;
        e.live++;
        // No `from`: the hub already checked the code, so the referee's own guess counting stays out of it.
        side = e.referee.connect(link);
        side.receive(text);
      },
      closed: () => {
        if (!entry || !side) return;
        side.closed();
        if (--entry.live === 0) entry.idleSince = this.now();
      },
    };
  }

  /** Run every minute or so: deletes idle rooms and old rate limit records. */
  sweep() {
    const t = this.now();
    for (const e of this.byKey.values()) {
      if (e.live > 0 || t - e.idleSince < IDLE_MS) continue;
      e.referee.close();
      this.byKey.delete(e.key);
      this.byCode.delete(e.code);
    }
    for (const [from, ts] of this.creates) if (ts.every((x) => t - x >= CREATE_WINDOW_MS)) this.creates.delete(from);
    this.backoff.forget(t);
  }
}

/** Limits count per caller. One IPv6 connection owns a whole /64, so every address in it counts as one caller. */
export function addressGroup(ip: string): string {
  const v4 = ip.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/i);
  if (v4) return v4[1];
  if (!ip.includes(':')) return ip;
  const [left, right = ''] = ip.toLowerCase().split('::');
  const head = left ? left.split(':') : [];
  const tail = right ? right.split(':') : [];
  const full = ip.includes('::') ? [...head, ...Array(Math.max(0, 8 - head.length - tail.length)).fill('0'), ...tail] : head;
  return full.slice(0, 4).map((h) => h.replace(/^0+(?=.)/, '')).join(':') + '::/64';
}
