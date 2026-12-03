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
/** A live real-time room wakes this often to run the ticks that are due and send each phone a frame. */
export const WAKE_MS = 50;
/** Most ticks one wake runs. If the phone or server stalled longer, that time is dropped rather than fast-forwarded. */
const MAX_CATCH_UP = 10;
/** After a real-time round starts or resumes, the ball waits this long so both phones can catch up first. */
export const RESUME_MS = 1000;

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
  private loop: ReturnType<typeof setInterval> | null = null;
  /** Game time already run, in Date.now() ms. */
  private ran = 0;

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
        // While the clock is held, inputs are for ticks the phone will choose again once it sees play start.
        if (msg.t === 'in') return this.waiting ? undefined : this.room.input(me, msg.round, msg.tick, msg.i, msg.seen);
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

  /** True while a real-time round is about to start or resume and the clock is held. */
  get waiting() {
    return this.loop !== null && Date.now() < this.ran;
  }

  /** True while the real-time loop runs. */
  get ticking() {
    return this.loop !== null;
  }

  close() {
    this.links.forEach((l) => l?.close());
    this.links = [null, null];
    this.stopLoop();
  }

  private broadcast() {
    this.sendTo(1);
    this.sendTo(2);
    this.onChange?.();
    this.sync();
  }

  /** Runs the real-time loop only while a round is live, so an idle room costs no CPU. */
  private sync() {
    if (!this.room.running()) return this.stopLoop();
    if (this.loop) return;
    this.room.resume();
    this.ran = Date.now() + RESUME_MS;
    this.loop = setInterval(() => this.wake(), WAKE_MS);
  }

  private stopLoop() {
    if (this.loop) clearInterval(this.loop);
    this.loop = null;
  }

  private wake() {
    const dt = 1000 / this.room.realtime!.hz;
    const now = Date.now();
    let n = Math.floor((now - this.ran) / dt);
    if (n > MAX_CATCH_UP) {
      this.ran = now - MAX_CATCH_UP * dt;
      n = MAX_CATCH_UP;
    }
    for (let k = 0; k < n && this.room.running(); k++) {
      this.room.step();
      this.ran += dt;
    }
    for (const p of [1, 2] as const) this.links[p - 1]?.send(encode({ t: 'rt', ...this.room.frame(p, this.waiting) }));
    if (!this.room.running()) this.broadcast(); // round over: the full snapshot shows it, and sync stops the loop
  }

  private sendTo(p: Seat) {
    this.links[p - 1]?.send(encode({ t: 'snap', snap: this.room.snapshot(p) }));
  }
}
