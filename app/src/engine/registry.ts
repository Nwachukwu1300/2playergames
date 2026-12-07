import { Game } from './core';
import { auction, BUDGET } from './games/auction';
import { bomb, LIMIT_S } from './games/bomb';
import { lightVsShadow, MAX_PLY } from './games/lightVsShadow';
import { MAX_STEPS, monster, NEED } from './games/monster';
import { battleship } from './games/battleship';
import { checkers } from './games/checkers';
import { chess } from './games/chess';
import { FIRST_TO } from './match';
import { airHockey } from './games/airHockey';
import { pong } from './games/pong';
import { reactionDuel } from './games/reactionDuel';
import { isRealtime, RealtimeGame } from './realtime';
import { connect4 } from './games/connect4';
import { dotsAndBoxes } from './games/dotsAndBoxes';
import { rockPaperScissors } from './games/rockPaperScissors';
import { territory } from './games/territory';
import { ticTacToe } from './games/ticTacToe';

/** The games you can play today, in Home grid order. */
export const playable = {
  c4: { game: connect4, rules: 'Drop discs. Line up four before your rival does.' },
  ttt: { game: ticTacToe, rules: 'Three in a row, across, down or diagonal.' },
  dots: { game: dotsAndBoxes, rules: 'Draw lines. Close a box to score and go again.' },
  rps: { game: rockPaperScissors, rules: 'Pick in secret. Rock, paper or scissors.' },
  chess: { game: chess, rules: 'Standard chess. Checkmate the king to win.', firstTo: 1 },
  ship: { game: battleship, rules: 'Hide your fleet, then take turns firing. Sink every ship to win.', firstTo: 1, faceToFace: false },
  checkers: { game: checkers, rules: 'Move diagonally forward. Jump to capture, and you must when you can. Reach the far side to crown a king.', firstTo: 1 },
  territory: { game: territory, rules: 'Place tiles. Surround a rival group to flip it. Most tiles after 20 each wins.' },
  pong: { game: pong, rules: 'Slide your paddle to bounce the ball back. First to 7 points wins.', firstTo: 1 },
  hockey: { game: airHockey, rules: 'Drag your mallet to hit the puck into the far goal. First to 7 goals wins.', firstTo: 1 },
  auction: { game: auction, rules: `Eight lots worth 1 to 8 points. You each get ${BUDGET} coins. Bid in secret; the higher bid pays and takes the lot, a tie sells nothing. Most points wins.`, firstTo: 1 },
  light: {
    game: lightVsShadow,
    rules: `Take turns setting or flipping one mirror. Bend your beam into your rival's diamond before theirs reaches yours. Rocks stop light. ${MAX_PLY} mirrors with no hit is a draw.`,
  },
  monster: {
    game: monster,
    rules: `One sneaks, one sleeps. The thief needs ${NEED} treasures before dawn (${MAX_STEPS} steps). Creaky boards and grabbing treasure make noise; then the monster pounces while the thief steps, both in secret. Swap roles each round.`,
  },
  bomb: {
    game: bomb,
    rules: `Play together. One of you holds the bomb, the other reads the manual; neither can solve it alone. Clear the wires, symbols and code dial in ${LIMIT_S / 60} minutes. Three mistakes and it blows.`,
    firstTo: 1,
    team: true,
  },
  react: { game: reactionDuel, rules: 'Tap Ready, wait for GO, then tap faster than your rival. Tap too soon and you lose the round. First to 5.', firstTo: 5 },
} satisfies Record<string, Entry>;

type Entry = {
  game: Game<any, any, any> | RealtimeGame<any, any, any>;
  rules: string;
  /** Round wins that take the match; long games are one game a match. Default FIRST_TO. */
  firstTo?: number;
  /** false when both players can't share a view of the board (hidden boards), so a shared phone uses pass and play only. */
  faceToFace?: false;
  /** Cooperative: both win or lose together, so it has no winner to count in a Game Night. */
  team?: true;
};

export type PlayableId = keyof typeof playable;
export const playableIds = Object.keys(playable) as PlayableId[];
const entry = (id: PlayableId): Entry => playable[id];
export const firstToOf = (id: PlayableId) => entry(id).firstTo ?? FIRST_TO;
export const faceToFaceOk = (id: PlayableId) => entry(id).faceToFace !== false;
export const teamGame = (id: PlayableId) => entry(id).team === true;
/** Real-time games need both players on the screen at once, so a shared phone can't pass and play. */
export const passOk = (id: PlayableId) => !isRealtime(entry(id).game);
