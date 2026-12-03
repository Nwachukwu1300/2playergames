// A phone's side of a match: talks to the referee, reconnects after drops, resends the move it is unsure about.
import { encode, Hello, Link, parseServer } from './protocol';
import { RtFrame, Snapshot } from './room';

/** Opens one connection. Must call onClose exactly once, whether the connection fails or drops later. */
export type Dial = (h: { onOpen: () => void; onMessage: (text: string) => void; onClose: () => void }) => Link;

export type ClientStatus = 'connecting' | 'connected' | 'reconnecting' | 'lost' | 'rejected';

export class Client {
  snap: Snapshot | null = null;
  status: ClientStatus = 'connecting';
  /** Why the referee turned us away ('full', 'wrong-room', 'slow-down', 'typed-off'), or why the last move was refused. */
  error: string | null = null;
  /**
   * The newest real-time frame. Boards read it every animation frame; it doesn't call the listener,
   * which would re-render the whole match screen 20 times a second.
   */
  rt: RtFrame | null = null;

  private link: Link | null = null;
  private pending: { id: string; move: unknown } | null = null;
  private retry: ReturnType<typeof setTimeout> | null = null;
  private giveUp: ReturnType<typeof setTimeout> | null = null;
  private n = 0;
  private stopped = false;
  // Random per client, so move ids never repeat after an app restart.
  private tag = Math.random().toString(36).slice(2, 8);

  constructor(
    private dial: Dial,
    private hello: Omit<Hello, 't'>,
    private onUpdate: () => void = () => {},
    private opts = { retryMs: 2000, giveUpMs: 30000 },
  ) {
    this.open();
  }

  /** The screen showing this match calls this to re-render on every change; returns a function that stops it. */
  listen(fn: () => void) {
    this.onUpdate = fn;
    return () => {
      if (this.onUpdate === fn) this.onUpdate = () => {};
    };
  }

  move(move: unknown) {
    this.pending = { id: `${this.tag}-${++this.n}`, move };
    this.link?.send(encode({ t: 'move', ...this.pending }));
  }

  /** Real-time inputs. Not resent after a drop: the next message carries the current ones. `seen`: the newest frame tick here. */
  input(round: number, tick: number, i: unknown[], seen?: number) {
    this.link?.send(encode({ t: 'in', round, tick, i, seen }));
  }

  next() {
    if (this.snap) this.link?.send(encode({ t: 'next', round: this.snap.match.round }));
  }

  close() {
    this.stopped = true;
    this.clearTimers();
    const l = this.link;
    this.link = null;
    l?.close();
  }

  private open() {
    let link: Link | null = null;
    let open = false;
    link = this.dial({
      onOpen: () => {
        open = true;
        link!.send(encode({ t: 'hello', ...this.hello }));
        // Resend the last move we never saw counted; the referee ignores it if it already was.
        if (this.pending) link!.send(encode({ t: 'move', ...this.pending }));
      },
      onMessage: (text) => this.receive(text),
      onClose: () => this.dropped(link!, open),
    });
    this.link = link;
  }

  private receive(text: string) {
    const m = parseServer(text);
    if (!m) return;
    if (m.t === 'rt') {
      // Only this round's frames, newest first: late ones from the network are ignored.
      if (m.round === this.snap?.match.round && (!this.rt || m.round !== this.rt.round || m.tick >= this.rt.tick)) this.rt = m;
      return;
    }
    if (m.t === 'snap') {
      this.snap = m.snap;
      if (this.rt && this.rt.round !== m.snap.match.round) this.rt = null;
      this.status = 'connected';
      if (this.giveUp) clearTimeout(this.giveUp);
      this.giveUp = null;
      if (this.pending && m.snap.ack === this.pending.id) this.pending = null;
    } else if (m.code === 'full' || m.code === 'wrong-room' || m.code === 'slow-down' || m.code === 'typed-off') {
      this.status = 'rejected';
      this.error = m.code;
      this.close();
    } else {
      this.error = m.code;
      if (m.id === this.pending?.id) this.pending = null;
    }
    this.onUpdate();
  }

  private dropped(link: Link, wasOpen: boolean) {
    if (this.stopped || link !== this.link) return;
    this.link = null;
    if (this.status !== 'lost') this.status = this.snap || wasOpen ? 'reconnecting' : 'connecting';
    // Keep retrying after giving up too: "lost" only changes what the screen says.
    this.giveUp ??= setTimeout(() => {
      this.status = 'lost';
      this.onUpdate();
    }, this.opts.giveUpMs);
    this.retry = setTimeout(() => this.open(), this.opts.retryMs);
    this.onUpdate();
  }

  private clearTimers() {
    if (this.retry) clearTimeout(this.retry);
    if (this.giveUp) clearTimeout(this.giveUp);
    this.retry = this.giveUp = null;
  }
}

/** A connection that never leaves the phone: how the host phone plays in its own room. */
export function inProcess(connect: (link: Link) => { receive: (text: string) => void; closed: () => void }): Dial {
  return ({ onOpen, onMessage, onClose }) => {
    let live = true;
    const end = () => {
      if (!live) return;
      live = false;
      side.closed();
      onClose();
    };
    const side = connect({ send: (t) => live && onMessage(t), close: end });
    queueMicrotask(onOpen);
    return { send: (t) => live && side.receive(t), close: end };
  };
}
