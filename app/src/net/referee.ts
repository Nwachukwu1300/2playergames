// Runs a Room for connected phones: the host phone (Stage 4) and the online server (Stage 5) wrap this.
import { Seat } from '../engine/core';
import { encode, Link, parseClient } from './protocol';
import { Room } from './room';

/** Wrong codes one address may try before it has to wait. */
export const FREE_MISSES = 5;
/** After the free tries, each wrong code doubles the wait, up to this. */
const MAX_WAIT_MS = 60_000;
/**
 * Wrong codes from everyone before the short typed code stops working (about a 2% chance to have hit a 12 bit code).
 * Someone switching addresses can burn it, but the long key in the QR code still works, so the friend can always join.
 */
export const TYPED_BUDGET = 100;

/** Wrong codes per remote address. Per address, so someone guessing can't lock the real friend out. */
export class Backoff {
  private misses = new Map<string, { count: number; until: number }>();

  /** True while `from` must wait before its next try. */
  waiting(from: string, now: number) {
    const m = this.misses.get(from);
    return !!m && now < m.until;
  }

  miss(from: string, now: number) {
    const count = (this.misses.get(from)?.count ?? 0) + 1;
    const wait = count > FREE_MISSES ? Math.min(MAX_WAIT_MS, 1000 * 2 ** (count - FREE_MISSES - 1)) : 0;
    this.misses.set(from, { count, until: now + wait });
  }

  /** Drops addresses that stopped guessing a while ago, so a long running server doesn't fill up. */
  forget(now: number) {
    for (const [from, m] of this.misses) if (now - m.until > 10 * MAX_WAIT_MS) this.misses.delete(from);
  }
}

export class Referee {
  private links: [Link | null, Link | null] = [null, null];
  private backoff = new Backoff();
  private totalMisses = 0;

  /**
   * Each hello must carry `key` (long, unguessable) or, until too many wrong guesses, the short `typedCode`.
   */
  constructor(
    public room: Room,
    private key: string,
    private onChange?: () => void,
    private typedCode?: string,
  ) {}

  /**
   * Call for each new connection; feed it every incoming message and tell it when the connection ends.
   * `from` is the remote address (none for the host's own in-process connection).
   */
  connect(link: Link, from?: string, now = Date.now): { receive: (text: string) => void; closed: () => void } {
    let me: Seat | null = null;
    const fail = (code: string) => {
      link.send(encode({ t: 'error', code }));
      link.close();
    };

    return {
      receive: (text) => {
        const msg = parseClient(text);
        if (!msg) return;
        if (msg.t === 'hello') {
          if (from !== undefined && this.backoff.waiting(from, now())) return fail('slow-down');
          const typedOff = this.totalMisses >= TYPED_BUDGET;
          if (msg.room === this.typedCode && typedOff) return fail('typed-off');
          if (msg.room !== this.key && msg.room !== this.typedCode) {
            this.totalMisses++;
            if (from !== undefined) this.backoff.miss(from, now());
            return fail('wrong-room');
          }
          const p = this.room.join(msg.token, msg.name);
          if (p === null) return fail('full');
          const old = this.links[p - 1];
          this.links[p - 1] = link;
          me = p;
          if (old && old !== link) old.close(); // a reconnect replaces the dead connection
          return this.broadcast();
        }
        if (me === null) return;
        if (msg.t === 'move') {
          const err = this.room.move(me, msg.id, msg.move);
          if (err === null) return this.broadcast();
          // Duplicate: already counted, just resend the current state. Anything else: say no, then resync.
          if (err !== 'duplicate') link.send(encode({ t: 'error', code: err, id: msg.id }));
          return this.sendTo(me);
        }
        if (msg.t === 'next' && this.room.next(msg.round)) this.broadcast();
      },
      closed: () => {
        if (me === null || this.links[me - 1] !== link) return;
        this.links[me - 1] = null;
        this.room.setAway(me, true);
        this.broadcast();
      },
    };
  }

  close() {
    this.links.forEach((l) => l?.close());
    this.links = [null, null];
  }

  private broadcast() {
    this.sendTo(1);
    this.sendTo(2);
    this.onChange?.();
  }

  private sendTo(p: Seat) {
    this.links[p - 1]?.send(encode({ t: 'snap', snap: this.room.snapshot(p) }));
  }
}
