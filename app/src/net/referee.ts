// Runs a Room for connected phones: the host phone (Stage 4) and the online server (Stage 5) wrap this.
import { Seat } from '../engine/core';
import { encode, Link, parseClient } from './protocol';
import { Room } from './room';

/** 20 guesses at a 12 bit local code is a 0.5% chance; the host makes a new room after that. */
export const MAX_MISSES = 20;

export class Referee {
  private links: [Link | null, Link | null] = [null, null];
  /** Wrong room codes so far. The typed local code is short, so stop guessing early. */
  private misses = 0;

  /** `secret` must match the room in each hello, so a phone can't wander into the wrong room. */
  constructor(
    public room: Room,
    private secret: string,
    private onChange?: () => void,
  ) {}

  /** Call for each new connection; feed it every incoming message and tell it when the connection ends. */
  connect(link: Link): { receive: (text: string) => void; closed: () => void } {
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
          const seated = this.room.data.players.some((p) => p?.token === msg.token);
          if (this.misses >= MAX_MISSES && !seated) return fail('locked'); // players already in can still reconnect
          if (msg.room !== this.secret) {
            this.misses++;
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
