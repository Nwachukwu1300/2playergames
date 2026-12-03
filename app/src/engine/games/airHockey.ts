import { Outcome, Seat } from '../core';
import { clamp, isNum, rand, RealtimeGame } from '../realtime';

/** Rink size in field units, the same shape as Pong. Seat 1 defends the bottom goal (y = H), seat 2 the top (y = 0). */
export const W = 900;
export const H = 1300;
export const GOAL_W = 320;
export const PUCK_R = 36;
export const MALLET_R = 56;
export const GOALS = 7;

// Speeds are per tick at 60 ticks a second.
const MALLET_SPEED = 50;
// About one rink length in 0.8 s: quick, but a finger can still follow it. Faster also means a hard shot spends more
// of its flight unseen on a laggy link, since a phone hears of the rival's shot one round trip after it happens.
const PUCK_MAX = 1600 / 60;
const FRICTION = 0.995;
const WALL_BOUNCE = 0.9;
const HIT_BOUNCE = 0.9;
/** Sub-steps per tick, so the puck and a mallet can't pass through each other in one move. */
const SUB = 2;
/** Ticks the puck waits before each face-off. */
const SERVE_TICKS = 60;

type Body = { x: number; y: number; vx: number; vy: number };
export type HockeyState = {
  puck: Body;
  /** Each seat's mallet; v is how far it moved last tick. */
  mallets: { 1: Body; 2: Body };
  score: { 1: number; 2: number };
  /** Ticks until the puck can be hit. */
  serve: number;
  seed: number;
};
/** Where this player wants their mallet. */
export type HockeyInput = { x: number; y: number };

/** The y range a seat's mallet may use: its own half. */
export const half = (seat: Seat): [number, number] => (seat === 1 ? [H / 2 + MALLET_R, H - MALLET_R] : [MALLET_R, H / 2 - MALLET_R]);

/** The puck waits, still, in the middle of `to`'s half. */
const faceOff = (to: Seat): Pick<HockeyState, 'puck' | 'serve'> => ({ puck: { x: W / 2, y: to === 1 ? (H * 3) / 4 : H / 4, vx: 0, vy: 0 }, serve: SERVE_TICKS });

/** Moves a mallet towards its target at capped speed, inside its own half. */
function moveMallet(m: Body, to: HockeyInput | null, seat: Seat): Body {
  if (!to) return { ...m, vx: 0, vy: 0 };
  const [lo, hi] = half(seat);
  const tx = clamp(to.x, MALLET_R, W - MALLET_R);
  const ty = clamp(to.y, lo, hi);
  let dx = tx - m.x;
  let dy = ty - m.y;
  const len = Math.sqrt(dx * dx + dy * dy);
  if (len > MALLET_SPEED) [dx, dy] = [(dx * MALLET_SPEED) / len, (dy * MALLET_SPEED) / len];
  return { x: m.x + dx, y: m.y + dy, vx: dx, vy: dy };
}

/** Pushes the puck out of a mallet and bounces it off, adding the mallet's speed. */
function hit(p: Body, m: Body): Body {
  const dx = p.x - m.x;
  const dy = p.y - m.y;
  const dist = Math.sqrt(dx * dx + dy * dy);
  const min = PUCK_R + MALLET_R;
  if (dist >= min || dist === 0) return p;
  const nx = dx / dist;
  const ny = dy / dist;
  let { vx, vy } = p;
  const vn = (vx - m.vx) * nx + (vy - m.vy) * ny;
  if (vn < 0) [vx, vy] = [vx - (1 + HIT_BOUNCE) * vn * nx, vy - (1 + HIT_BOUNCE) * vn * ny];
  const speed = Math.sqrt(vx * vx + vy * vy);
  if (speed > PUCK_MAX) [vx, vy] = [(vx * PUCK_MAX) / speed, (vy * PUCK_MAX) / speed];
  return { x: m.x + nx * min, y: m.y + ny * min, vx, vy };
}

/** Bounces the puck off the side and end walls; returns the seat that scored, if the puck went into a goal. */
function walls(p: Body): [Body, Seat | null] {
  let { x, y, vx, vy } = p;
  if (x < PUCK_R) [x, vx] = [2 * PUCK_R - x, -vx * WALL_BOUNCE];
  else if (x > W - PUCK_R) [x, vx] = [2 * (W - PUCK_R) - x, -vx * WALL_BOUNCE];
  const inMouth = Math.abs(x - W / 2) <= GOAL_W / 2 - PUCK_R;
  if (inMouth && y < 0) return [p, 1];
  if (inMouth && y > H) return [p, 2];
  if (!inMouth && y < PUCK_R) [y, vy] = [2 * PUCK_R - y, -vy * WALL_BOUNCE];
  else if (!inMouth && y > H - PUCK_R) [y, vy] = [2 * (H - PUCK_R) - y, -vy * WALL_BOUNCE];
  return [{ x, y, vx, vy }, null];
}

export const airHockey: RealtimeGame<HockeyState, HockeyInput> = {
  id: 'hockey',
  version: 1,
  hz: 60,

  setup(seed) {
    const [r, next] = rand(seed);
    return {
      ...faceOff(r < 0.5 ? 1 : 2),
      mallets: { 1: { x: W / 2, y: H - 160, vx: 0, vy: 0 }, 2: { x: W / 2, y: 160, vx: 0, vy: 0 } },
      score: { 1: 0, 2: 0 },
      seed: next,
    };
  },

  step(s, inputs) {
    if (airHockey.outcome(s).status !== 'playing') return s;
    const mallets = { 1: moveMallet(s.mallets[1], inputs[1] ?? null, 1), 2: moveMallet(s.mallets[2], inputs[2] ?? null, 2) };
    if (s.serve > 0) return { ...s, mallets, serve: s.serve - 1 };

    let p = s.puck;
    for (let k = 1; k <= SUB; k++) {
      p = { ...p, x: p.x + p.vx / SUB, y: p.y + p.vy / SUB };
      // Each mallet where it is part way through its move this tick.
      for (const seat of [1, 2] as const) {
        const m = mallets[seat];
        const back = (SUB - k) / SUB;
        p = hit(p, { x: m.x - m.vx * back, y: m.y - m.vy * back, vx: m.vx, vy: m.vy });
      }
      let scorer: Seat | null;
      [p, scorer] = walls(p);
      if (scorer) return { ...s, mallets, score: { ...s.score, [scorer]: s.score[scorer] + 1 }, ...faceOff(scorer === 1 ? 2 : 1) };
    }
    return { ...s, mallets, puck: { ...p, vx: p.vx * FRICTION, vy: p.vy * FRICTION } };
  },

  outcome(s): Outcome {
    if (s.score[1] >= GOALS) return { status: 'win', winner: 1 };
    if (s.score[2] >= GOALS) return { status: 'win', winner: 2 };
    return { status: 'playing', toMove: [1, 2] };
  },

  view: (s) => s,

  isState(d): d is HockeyState {
    const s = d as HockeyState;
    const body = (b: Body | undefined) => !!b && [b.x, b.y, b.vx, b.vy].every(isNum);
    return !!s && body(s.puck) && body(s.mallets?.[1]) && body(s.mallets?.[2]) && [s.score?.[1], s.score?.[2], s.serve, s.seed].every(Number.isInteger);
  },

  input(d) {
    const v = d as HockeyInput;
    if (!v || typeof v !== 'object' || !isNum(v.x) || !isNum(v.y)) return null;
    return { x: Math.round(clamp(v.x, 0, W)), y: Math.round(clamp(v.y, 0, H)) };
  },

  pos: (s) => [s.puck.x, s.puck.y, s.mallets[1].x, s.mallets[1].y, s.mallets[2].x, s.mallets[2].y],
  setPos: (s, [px, py, ax, ay, bx, by]) => ({
    ...s,
    puck: { ...s.puck, x: px, y: py },
    mallets: { 1: { ...s.mallets[1], x: ax, y: ay }, 2: { ...s.mallets[2], x: bx, y: by } },
  }),
};
