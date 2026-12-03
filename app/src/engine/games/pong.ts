import { Outcome, Seat } from '../core';
import { clamp, isNum, rand, RealtimeGame } from '../realtime';

/** Field size in field units. Seat 1 defends the bottom edge (y = H), seat 2 the top (y = 0). */
export const W = 900;
export const H = 1300;
export const PADDLE_W = 180;
export const PADDLE_H = 26;
/** Paddle centre's distance from its own end. */
export const PADDLE_GAP = 70;
export const BALL_R = 18;
export const POINTS = 7;

// Speeds are per tick at 60 ticks a second.
const PADDLE_SPEED = 40;
const START_SPEED = 700 / 60;
const MAX_SPEED = 1400 / 60;
const SPEED_UP = 1.06;
/** Ticks the ball waits in the middle before each serve. */
const SERVE_TICKS = 60;

export type PongState = {
  ball: { x: number; y: number; vx: number; vy: number };
  /** Paddle centre x, by seat. */
  paddles: { 1: number; 2: number };
  score: { 1: number; 2: number };
  /** Ticks until the ball moves. */
  serve: number;
  seed: number;
};
/** The paddle centre x this player wants. */
export type PongInput = number;

/** The face of a seat's paddle that the ball hits, and the direction the ball travels towards that seat. */
export const face = (seat: Seat) => (seat === 1 ? { y: H - PADDLE_GAP - PADDLE_H / 2, dir: 1 } : { y: PADDLE_GAP + PADDLE_H / 2, dir: -1 });

function serveTo(to: Seat, seed: number): Pick<PongState, 'ball' | 'serve' | 'seed'> {
  const [r, next] = rand(seed);
  const vx = (r * 2 - 1) * 0.5 * START_SPEED;
  const vy = (to === 1 ? 1 : -1) * Math.sqrt(START_SPEED * START_SPEED - vx * vx);
  return { ball: { x: W / 2, y: H / 2, vx, vy }, serve: SERVE_TICKS, seed: next };
}

const slide = (at: number, to: number | null) => (to === null ? at : at + clamp(to - at, -PADDLE_SPEED, PADDLE_SPEED));

export const pong: RealtimeGame<PongState, PongInput> = {
  id: 'pong',
  version: 1,
  hz: 60,

  setup(seed) {
    const [r, next] = rand(seed);
    return { ...serveTo(r < 0.5 ? 1 : 2, next), paddles: { 1: W / 2, 2: W / 2 }, score: { 1: 0, 2: 0 } };
  },

  step(s, inputs) {
    if (pong.outcome(s).status !== 'playing') return s;
    const paddles = { 1: slide(s.paddles[1], inputs[1] ?? null), 2: slide(s.paddles[2], inputs[2] ?? null) };
    if (s.serve > 0) return { ...s, paddles, serve: s.serve - 1 };

    const { x, y } = s.ball;
    let { vx, vy } = s.ball;
    let nx = x + vx;
    let ny = y + vy;
    if (nx < BALL_R) [nx, vx] = [2 * BALL_R - nx, -vx];
    else if (nx > W - BALL_R) [nx, vx] = [2 * (W - BALL_R) - nx, -vx];

    // A hit is checked where the ball's path crosses the paddle face, so a fast ball can't skip through it.
    for (const seat of [1, 2] as const) {
      const f = face(seat);
      const lead = y + f.dir * BALL_R;
      if (vy * f.dir <= 0 || (f.y - lead) * f.dir < 0 || (ny + f.dir * BALL_R - f.y) * f.dir <= 0) continue;
      const cx = clamp(x + (nx - x) * ((f.y - lead) / vy), BALL_R, W - BALL_R);
      const off = (cx - paddles[seat]) / (PADDLE_W / 2 + BALL_R);
      if (Math.abs(off) > 1) continue;
      // Where it hits sets the angle: the middle sends it straight back, the ends at a slant.
      const speed = Math.min(MAX_SPEED, Math.sqrt(vx * vx + vy * vy) * SPEED_UP);
      vx = speed * 0.75 * off;
      vy = -f.dir * Math.sqrt(speed * speed - vx * vx);
      nx = cx;
      ny = f.y - f.dir * BALL_R;
    }

    const scorer: Seat | null = ny - BALL_R > H ? 2 : ny + BALL_R < 0 ? 1 : null;
    if (scorer) {
      const score = { ...s.score, [scorer]: s.score[scorer] + 1 };
      return { ...s, paddles, score, ...serveTo(scorer === 1 ? 2 : 1, s.seed) };
    }
    return { ...s, paddles, ball: { x: nx, y: ny, vx, vy } };
  },

  outcome(s): Outcome {
    if (s.score[1] >= POINTS) return { status: 'win', winner: 1 };
    if (s.score[2] >= POINTS) return { status: 'win', winner: 2 };
    return { status: 'playing', toMove: [1, 2] };
  },

  view: (s) => s,

  isState(d): d is PongState {
    const s = d as PongState;
    return !!s && [s.ball?.x, s.ball?.y, s.ball?.vx, s.ball?.vy, s.paddles?.[1], s.paddles?.[2]].every(isNum) && [s.score?.[1], s.score?.[2], s.serve, s.seed].every(Number.isInteger);
  },

  input: (d) => (isNum(d) ? Math.round(clamp(d, PADDLE_W / 2, W - PADDLE_W / 2)) : null),

  pos: (s) => [s.ball.x, s.ball.y, s.paddles[1], s.paddles[2]],
  setPos: (s, [x, y, a, b]) => ({ ...s, ball: { ...s.ball, x, y }, paddles: { 1: a, 2: b } }),
};
