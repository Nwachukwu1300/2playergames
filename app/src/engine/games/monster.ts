import { Game, Outcome, Seat } from '../core';
import { rand } from '../realtime';

export const N = 5;
/** The thief walks in at the bottom middle. */
export const DOOR = (N - 1) * N + 2;
export const LOOT = 4;
export const NEED = 3;
export const CREAKS = 5;
/** The monster wakes at dawn: the thief loses if it has not got NEED treasures in this many steps. */
export const MAX_STEPS = 24;

/** Seat 1 is the thief, seat 2 the monster; the match swaps who sits where each round. */
export const THIEF: Seat = 1;
export const MONSTER: Seat = 2;

/**
 * The thief sees the creaky boards; the monster does not. Stepping onto a creak or grabbing a treasure makes a noise
 * that tells the monster exactly where the thief is. Then both choose in secret: the thief steps (or stands still)
 * and the monster pounces on the noise or a cell next to it. Same cell and the thief is caught.
 */
export type MonsterState = {
  creaks: number[];
  /** Treasures still in the room. */
  loot: number[];
  got: number;
  thief: number;
  /** Where the last noise came from; the monster may pounce only while this is set. */
  noise: number | null;
  steps: number;
  step: number | null;
  pounce: number | null;
  caught: boolean;
  /** The last pounce, so both see how close it was. */
  last: { pounce: number; hit: boolean } | null;
};
export type MonsterMove = number;

/** The monster never sees creaks or where the thief is (until the round ends); neither sees the other's pending choice. */
export type MonsterView = Omit<MonsterState, 'thief'> & { thief: number | null; rivalIn: boolean };

/** The cell and its orthogonal neighbours. */
export function around(cell: number): number[] {
  const r = Math.floor(cell / N);
  const c = cell % N;
  return [cell, ...[[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]].filter(([y, x]) => y >= 0 && y < N && x >= 0 && x < N).map(([y, x]) => y * N + x)];
}

const corner = (i: number) => (i % N === 0 || i % N === N - 1) && (i < N || i >= N * (N - 1));
const over = (s: MonsterState) => s.caught || s.got >= NEED || s.steps >= MAX_STEPS;

export const monster: Game<MonsterState, MonsterMove, MonsterView> = {
  id: 'monster',
  version: 1,

  setup(seed = 1) {
    const taken = new Set(around(DOOR));
    const pick = (ok: (i: number) => boolean) => {
      for (;;) {
        let x;
        [x, seed] = rand(seed);
        const i = Math.floor(x * N * N);
        if (!taken.has(i) && ok(i)) {
          taken.add(i);
          return i;
        }
      }
    };
    // Treasures stay out of corners, where a pounce would have too few cells to guess between.
    const loot = Array.from({ length: LOOT }, () => pick((i) => !corner(i)));
    const creaks = Array.from({ length: CREAKS }, () => pick(() => true));
    return { creaks, loot, got: 0, thief: DOOR, noise: null, steps: 0, step: null, pounce: null, caught: false, last: null };
  },

  moves(s, seat) {
    if (over(s)) return [];
    if (seat === THIEF) return s.step === null ? around(s.thief) : [];
    return s.noise !== null && s.pounce === null ? around(s.noise) : [];
  },

  apply(s, seat, move) {
    const t = seat === THIEF ? { ...s, step: move } : { ...s, pounce: move };
    if (t.step === null || (t.noise !== null && t.pounce === null)) return t;
    const step = t.step;
    const last = t.pounce === null ? null : { pounce: t.pounce, hit: t.pounce === step };
    const base = { ...t, step: null, pounce: null, steps: t.steps + 1, last };
    if (last?.hit) return { ...base, thief: step, caught: true };
    const moved = step !== t.thief;
    const grabbed = moved && t.loot.includes(step);
    return {
      ...base,
      thief: step,
      loot: grabbed ? t.loot.filter((i) => i !== step) : t.loot,
      got: t.got + (grabbed ? 1 : 0),
      // Standing still is silent, even on a creak.
      noise: moved && (grabbed || t.creaks.includes(step)) ? step : null,
    };
  },

  outcome(s): Outcome {
    if (s.caught) return { status: 'win', winner: MONSTER };
    if (s.got >= NEED) return { status: 'win', winner: THIEF };
    if (s.steps >= MAX_STEPS) return { status: 'win', winner: MONSTER };
    const toMove: Seat[] = [];
    if (s.step === null) toMove.push(THIEF);
    if (s.noise !== null && s.pounce === null) toMove.push(MONSTER);
    return { status: 'playing', toMove };
  },

  view(s, seat) {
    if (over(s)) return { ...s, rivalIn: false };
    if (seat === THIEF) return { ...s, pounce: null, rivalIn: s.pounce !== null };
    return { ...s, creaks: [], thief: null, step: null, rivalIn: s.step !== null };
  },

  isState(d): d is MonsterState {
    const s = d as MonsterState;
    const cell = (v: unknown) => Number.isInteger(v) && (v as number) >= 0 && (v as number) < N * N;
    const cells = (a: unknown, len: number) => Array.isArray(a) && a.length === len && a.every(cell) && new Set(a).size === len;
    return (
      !!s &&
      cells(s.creaks, CREAKS) &&
      Number.isInteger(s.got) &&
      s.got >= 0 &&
      s.got <= NEED &&
      cells(s.loot, LOOT - s.got) &&
      cell(s.thief) &&
      (s.noise === null || cell(s.noise)) &&
      Number.isInteger(s.steps) &&
      s.steps >= 0 &&
      s.steps <= MAX_STEPS &&
      (s.step === null || cell(s.step)) &&
      (s.pounce === null || cell(s.pounce)) &&
      typeof s.caught === 'boolean' &&
      (s.last === null || (!!s.last && cell(s.last.pounce) && typeof s.last.hit === 'boolean'))
    );
  },
};
