import { Outcome } from '../core';
import { isNum, rand, RealtimeGame } from '../realtime';

const HZ = 10;
export const LIMIT_S = 180;
export const MAX_STRIKES = 3;

export const COLORS = ['red', 'blue', 'yellow', 'white', 'black'] as const;
export type WireColor = (typeof COLORS)[number];
export const WIRES = 4;

/** The manual gives every symbol a number; press the bomb's four from lowest to highest. */
export const SYMBOLS = ['★', '●', '▲', '■', '◆', '✚', '☾', '♥'];
export const SYMBOL_VALUES = [7, 2, 5, 1, 8, 4, 6, 3];
export const SHOWN = 4;

/** The manual's code table: the word on the bomb's screen gives the dial digit. */
export const WORDS = ['PLUM', 'FROG', 'MINT', 'DUSK', 'KITE', 'BOLT', 'WREN', 'GLOW', 'HUSK', 'JADE'];
export const WORD_DIGITS = [4, 9, 0, 7, 2, 5, 8, 1, 6, 3];

/**
 * One player holds the bomb, the other the manual, and neither can solve it alone. Seat 1 sees the bomb; seat 2 sees
 * only the clock, strikes and which modules are done. The manual is fixed (BombBoard draws it from the tables above),
 * so it can be read from another phone or a printout. Clear all three modules before time or strikes run out.
 */
export type BombState = {
  started: boolean;
  /** Ticks since Start. */
  tick: number;
  serial: string;
  wires: WireColor[];
  cuts: number[];
  /** Indices into SYMBOLS, in the order the bomb shows them. */
  symbols: number[];
  /** How many symbols are pressed in the right order so far. */
  pressed: number;
  /** Index into WORDS. */
  word: number;
  dialed: boolean;
  strikes: number;
  /** The last action number done, so an input the referee sees every tick acts once. */
  seen: number;
};
export type BombAction = 'start' | { cut: number } | { press: number } | { dial: number };
export type BombInput = { n: number; a: BombAction };
/** The manual reader's view. */
export type ReaderView = Pick<BombState, 'started' | 'tick' | 'strikes'> & { done: [boolean, boolean, boolean] };

export const lastDigit = (serial: string) => Number(serial.at(-1));

/** The manual's wire rules, first that fits. */
export function wireToCut(s: Pick<BombState, 'wires' | 'serial'>): number {
  const w = s.wires;
  if (!w.includes('red')) return 1;
  if (w.at(-1) === 'white') return w.length - 1;
  if (w.filter((c) => c === 'blue').length > 1) return w.lastIndexOf('blue');
  if (lastDigit(s.serial) % 2 === 0) return 2;
  return 0;
}

/** Bomb positions (0-3) in the order to press them. */
export const pressOrder = (s: Pick<BombState, 'symbols'>) => s.symbols.map((_, i) => i).sort((a, b) => SYMBOL_VALUES[s.symbols[a]] - SYMBOL_VALUES[s.symbols[b]]);

/** The table's digit, plus one if the serial ends odd (9 wraps to 0). */
export const dialDigit = (s: Pick<BombState, 'word' | 'serial'>) => (WORD_DIGITS[s.word] + (lastDigit(s.serial) % 2)) % 10;

const done = (s: BombState): [boolean, boolean, boolean] => [s.cuts.includes(wireToCut(s)), s.pressed === SHOWN, s.dialed];

function act(s: BombState, a: BombAction): BombState {
  if (a === 'start') return { ...s, started: true };
  if (!s.started) return s;
  const strike = { ...s, strikes: s.strikes + 1 };
  if ('cut' in a) {
    if (s.cuts.includes(a.cut)) return s;
    const cuts = [...s.cuts, a.cut];
    return a.cut === wireToCut(s) || done(s)[0] ? { ...s, cuts } : { ...strike, cuts };
  }
  if ('press' in a) {
    if (s.pressed === SHOWN) return s;
    return a.press === pressOrder(s)[s.pressed] ? { ...s, pressed: s.pressed + 1 } : { ...strike, pressed: 0 };
  }
  if (s.dialed) return s;
  return a.dial === dialDigit(s) ? { ...s, dialed: true } : strike;
}

/** Rebuilds an action from another phone's data, keeping only one well-formed key. */
function toAction(a: unknown): BombAction | null {
  if (a === 'start') return a;
  if (!a || typeof a !== 'object') return null;
  const o = a as Record<string, unknown>;
  const int = (v: unknown, hi: number) => Number.isInteger(v) && (v as number) >= 0 && (v as number) < hi;
  if (int(o.cut, WIRES)) return { cut: o.cut as number };
  if (int(o.press, SHOWN)) return { press: o.press as number };
  if (int(o.dial, 10)) return { dial: o.dial as number };
  return null;
}

export const bomb: RealtimeGame<BombState, BombInput, BombState | ReaderView> = {
  id: 'bomb',
  version: 1,
  hz: HZ,

  setup(seed) {
    const next = () => {
      let x;
      [x, seed] = rand(seed);
      return x;
    };
    const int = (n: number) => Math.floor(next() * n);
    const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
    const serial = `${letters[int(letters.length)]}${letters[int(letters.length)]}-${int(10)}${int(10)}${int(10)}`;
    const symbols: number[] = [];
    while (symbols.length < SHOWN) {
      const k = int(SYMBOLS.length);
      if (!symbols.includes(k)) symbols.push(k);
    }
    return {
      started: false,
      tick: 0,
      serial,
      wires: Array.from({ length: WIRES }, () => COLORS[int(COLORS.length)]),
      cuts: [],
      symbols,
      pressed: 0,
      word: int(WORDS.length),
      dialed: false,
      strikes: 0,
      seen: 0,
    };
  },

  step(s, inputs) {
    if (bomb.outcome(s).status !== 'playing') return s;
    const i = inputs[1];
    const t = i && i.n > s.seen ? { ...act(s, i.a), seen: i.n } : s;
    return t.started ? { ...t, tick: t.tick + 1 } : t;
  },

  outcome(s): Outcome {
    if (done(s).every(Boolean)) return { status: 'team', won: true };
    if (s.strikes >= MAX_STRIKES || s.tick >= LIMIT_S * HZ) return { status: 'team', won: false };
    return { status: 'playing', toMove: [1] };
  },

  view(s, seat) {
    if (seat === 1 || bomb.outcome(s).status !== 'playing') return s;
    return { started: s.started, tick: s.tick, strikes: s.strikes, done: done(s) };
  },

  isState(d): d is BombState {
    const s = d as BombState;
    const ints = (a: unknown, hi: number) => Array.isArray(a) && a.every((v) => Number.isInteger(v) && v >= 0 && v < hi);
    return (
      !!s &&
      typeof s.started === 'boolean' &&
      [s.tick, s.pressed, s.word, s.strikes, s.seen].every(Number.isInteger) &&
      typeof s.serial === 'string' &&
      /^[A-Z]{2}-\d{3}$/.test(s.serial) &&
      Array.isArray(s.wires) &&
      s.wires.length === WIRES &&
      s.wires.every((c) => COLORS.includes(c)) &&
      ints(s.cuts, WIRES) &&
      ints(s.symbols, SYMBOLS.length) &&
      s.symbols.length === SHOWN &&
      s.pressed >= 0 &&
      s.pressed <= SHOWN &&
      s.word >= 0 &&
      s.word < WORDS.length &&
      typeof s.dialed === 'boolean'
    );
  },

  input(d) {
    const i = d as BombInput;
    const a = i && typeof i === 'object' && isNum(i.n) && Number.isInteger(i.n) && i.n > 0 ? toAction(i.a) : null;
    return a ? { n: i.n, a } : null;
  },
};
