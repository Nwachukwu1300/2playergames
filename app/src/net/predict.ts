// Real-time play on this phone: what a real-time board draws each animation frame, and where its touches go.
// Pure code (no React Native), so tests drive it with a fake clock.
import { Seat } from '../engine/core';
import { RealtimeGame } from '../engine/realtime';
import type { Client } from './client';
import { RtFrame, Room } from './room';

export interface RtPlay {
  /** Advances to `now` (ms) and returns the state to draw, or null before the first frame arrives. */
  frame(now: number): unknown;
  /** A player's latest input (paddle target, tap...) in field units. */
  input(player: Seat, i: unknown): void;
}

/** Inputs each message repeats, so a lost message changes nothing. */
const RESEND = 8;
/** Send inputs every this many ticks (30 a second at 60 ticks). */
const SEND_EVERY = 2;
/** Keep the smallest recent slack (ticks early at the referee) in this range, so inputs beat their tick even with jitter. */
const SLACK_LOW = 2;
const SLACK_HIGH = 6;
/** Frames the smallest slack is taken over: about a second. */
const SLACK_WINDOW = 20;
/** Further out than this, the clock jumps instead of easing. */
const SLACK_JUMP = 10;
/** Start this many ticks ahead of the first frame, before any slack is known. */
const LEAD = 6;
/** Stop predicting this far past the newest frame, so a dropped link freezes the screen instead of flying off. */
const MAX_AHEAD = 60;
/** Corrections fade over about this long. */
const SMOOTH_MS = 100;
/** A correction bigger than this (field units) shows at once: it is a new serve, not a nudge. */
const SNAP = 200;

/** Real ms since the last frame; a long gap (app in the background) counts as a short one. */
const since = (last: number | null, now: number) => (last === null ? 0 : Math.max(0, Math.min(250, now - last)));

/**
 * Two phones: runs this phone ahead of the referee by its own lag, so each input reaches the referee before its tick
 * and your own paddle is judged exactly as you saw it. Every referee frame resets the prediction to the real state and
 * replays this phone's inputs since; the rival is assumed to keep their last input. Corrections are eased out.
 * Games without `pos` (whose view hides parts of the state) are drawn as the referee last sent them.
 */
export class Predictor implements RtPlay {
  /** The predicted state at `tick`, before smoothing. */
  state: unknown = null;
  tick = 0;
  private round = -1;
  private seat: Seat = 1;
  private seen: RtFrame | null = null;
  private baseTick = 0;
  private rival: unknown = null;
  private mine = new Map<number, unknown>();
  private cur: unknown = null;
  private acc = 0;
  private last: number | null = null;
  private rate = 1;
  private slacks: number[] = [];
  private quietUntil = 0;
  private offset: number[] = [];
  /** How far ahead of the newest frame this phone runs, measured while play flows. */
  private lead = LEAD;
  /** Frames in a row whose tick didn't move: the referee is waiting (start of a round, or a resume). */
  private still = 0;

  constructor(
    private game: RealtimeGame<any, any, any>,
    private client: Pick<Client, 'rt' | 'input'>,
  ) {}

  input(_player: Seat, i: unknown) {
    // Clamped here too, so this phone predicts with exactly what the referee will get.
    const v = this.game.input(i);
    if (v !== null) this.cur = v;
  }

  frame(now: number): unknown {
    const f = this.client.rt;
    if (!f) return null;
    const g = this.game;
    if (f.round !== this.round) this.reset(f);
    if (f !== this.seen) this.reconcile(f, now);

    const elapsed = since(this.last, now);
    this.last = now;
    const dt = 1000 / g.hz;
    this.acc += elapsed * this.rate;
    if (this.still >= 2) this.acc = 0;
    while (this.acc >= dt) {
      if (this.tick >= this.baseTick + MAX_AHEAD) {
        this.acc = 0;
        break;
      }
      this.acc -= dt;
      // An input already sent stays as sent, even if the clock jumped back over it.
      if (!this.mine.has(this.tick)) this.mine.set(this.tick, this.cur);
      if (g.pos) this.state = g.step(this.state, this.inputsAt(this.tick));
      this.tick++;
      if (this.tick % SEND_EVERY === 0) this.send();
    }

    if (!g.pos || !g.setPos) return f.state;
    const fade = Math.exp(-elapsed / SMOOTH_MS);
    this.offset = this.offset.map((o) => o * fade);
    return g.setPos(this.state, g.pos(this.state).map((v, k) => v + (this.offset[k] ?? 0)));
  }

  private reset(f: RtFrame) {
    this.round = f.round;
    this.seat = f.seat;
    this.mine.clear();
    this.cur = null;
    this.tick = f.tick + LEAD;
    this.rate = 1;
    this.slacks = [];
    this.offset = [];
    this.state = null;
    this.seen = null;
    this.still = 0;
  }

  private reconcile(f: RtFrame, now: number) {
    const g = this.game;
    const wasStill = this.still >= 2;
    this.still = this.seen && f.tick === this.seen.tick ? this.still + 1 : 0;
    // Play just started or resumed: slack already on its way was measured while the referee waited.
    if (wasStill && this.still === 0) this.quietUntil = now + 1000;
    this.seen = f;
    this.baseTick = f.tick;
    this.rival = f.held?.[this.seat === 1 ? 2 : 1] ?? null;

    if (this.still >= 2) {
      // The referee is waiting to start or resume. Sit as far ahead of it as play needs, and tell it where the finger
      // is now, so both sides start from the same input instead of ones queued before a drop.
      this.tick = f.tick + this.lead;
      this.mine.clear();
      for (let t = f.tick; t < this.tick; t++) this.mine.set(t, this.cur);
      if (this.cur !== null) this.client.input(this.round, f.tick, [this.cur]);
      this.slacks = [];
      this.rate = 1;
    } else if (f.slack !== null && now >= this.quietUntil) {
      // The referee says how early our latest input arrived. Ease the clock so the worst recent one is just in time.
      this.slacks.push(f.slack);
      if (this.slacks.length > SLACK_WINDOW) this.slacks.shift();
      const low = Math.min(...this.slacks);
      if (low < SLACK_LOW - SLACK_JUMP || low > SLACK_HIGH + SLACK_JUMP) {
        this.tick += SLACK_LOW + 1 - low;
        this.slacks = [];
        this.quietUntil = now + 1000; // slack already on its way still describes the old clock
      } else this.rate = low < SLACK_LOW ? 1.06 : low > SLACK_HIGH ? 0.94 : 1;
      this.lead = this.tick - f.tick;
    }
    if (this.tick < f.tick) this.tick = f.tick + this.lead; // this phone fell behind the referee
    for (const t of this.mine.keys()) if (t < f.tick - RESEND) this.mine.delete(t);

    if (!g.pos) return;
    const old = this.state;
    let s = f.state;
    for (let t = f.tick; t < this.tick; t++) s = g.step(s, this.inputsAt(t));
    this.state = s;
    if (old === null) return;
    const a = g.pos(old);
    const off = g.pos(s).map((v, k) => a[k] - v + (this.offset[k] ?? 0));
    this.offset = off.some((o) => Math.abs(o) > SNAP) ? [] : off;
  }

  private inputsAt(t: number): Record<Seat, unknown> {
    const mine = this.mine.has(t) ? this.mine.get(t) : this.cur;
    return this.seat === 1 ? { 1: mine, 2: this.rival } : { 1: this.rival, 2: mine };
  }

  private send() {
    const last = this.tick - 1;
    const list: unknown[] = [];
    for (let t = last - RESEND + 1; t <= last; t++) list.push(this.mine.get(t) ?? null);
    if (list.some((x) => x !== null)) this.client.input(this.round, last, list);
  }
}

/** One phone: steps the shared room itself, on the same fixed timestep, from the board's animation frames. */
export class LocalPlay implements RtPlay {
  private acc = 0;
  private last: number | null = null;

  constructor(
    private room: Room,
    private onEnd: () => void,
  ) {}

  input(player: Seat, i: unknown) {
    const d = this.room.data;
    if (d.rt) this.room.input(player, d.match.round, d.rt.tick, [i]);
  }

  frame(now: number): unknown {
    const elapsed = since(this.last, now);
    this.last = now;
    if (!this.room.running()) {
      this.acc = 0;
      return this.room.data.state;
    }
    const dt = 1000 / this.room.realtime!.hz;
    for (this.acc += elapsed; this.acc >= dt; this.acc -= dt) {
      this.room.step();
      if (!this.room.running()) {
        this.acc = 0;
        this.onEnd();
        break;
      }
    }
    return this.room.data.state;
  }
}
