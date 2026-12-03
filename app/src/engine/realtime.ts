// Real-time games: a fixed timestep simulation the referee ticks, fed by each player's latest input.
// Pure code like core.ts. Step code uses only + - * / and Math.sqrt, so every JS engine gets the same numbers.
import { Outcome, Seat } from './core';

/** State, inputs and views are plain JSON, like turn-based games. */
export interface RealtimeGame<S, I, V = S> {
  id: string;
  /** Bump when the state shape changes. */
  version: number;
  /** Fixed ticks per second. */
  hz: number;
  /** `seed` makes each round's random parts (serve direction, Go delay) different. */
  setup(seed: number): S;
  /** One tick. `inputs` is each seat's latest input, null before its first. Must not mutate `state`; returns it unchanged once the game is over. */
  step(state: S, inputs: Record<Seat, I | null>): S;
  outcome(state: S): Outcome;
  /** What this seat may see. */
  view(state: S, seat: Seat): V;
  isState(data: unknown): data is S;
  /** Shape check and clamp for an input that may come from another phone; null for junk. */
  input(data: unknown): I | null;
  /**
   * Optional referee check when an input arrives, against the state then and `lag`: how many ticks behind the referee
   * this phone's view runs. Returns the input to use, or null to drop it.
   */
  received?(state: S, seat: Seat, input: I, lag: number): I | null;
  /** The drawn positions, so a phone can predict ahead and ease out corrections. Games without them are drawn as the referee sent them. */
  pos?(state: S): number[];
  setPos?(state: S, pos: number[]): S;
}

export const isRealtime = (g: object): g is RealtimeGame<any, any, any> => 'step' in g;

/** Seeded random number in [0, 1) and the next seed (mulberry32). Integer maths, so the same on every engine. */
export function rand(seed: number): [number, number] {
  const next = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(next ^ (next >>> 15), 1 | next);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return [((t ^ (t >>> 14)) >>> 0) / 4294967296, next];
}

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
export const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
