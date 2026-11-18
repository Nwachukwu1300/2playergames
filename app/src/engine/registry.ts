import { Game } from './core';
import { connect4 } from './games/connect4';
import { dotsAndBoxes } from './games/dotsAndBoxes';
import { rockPaperScissors } from './games/rockPaperScissors';
import { ticTacToe } from './games/ticTacToe';

/** The games you can play today, in Home grid order. */
export const playable = {
  c4: { game: connect4, rules: 'Drop discs. Line up four before your rival does.' },
  ttt: { game: ticTacToe, rules: 'Three in a row, across, down or diagonal.' },
  dots: { game: dotsAndBoxes, rules: 'Draw lines. Close a box to score and go again.' },
  rps: { game: rockPaperScissors, rules: 'Pick in secret. Rock, paper or scissors.' },
} satisfies Record<string, { game: Game<any, any, any>; rules: string }>;

export type PlayableId = keyof typeof playable;
export const playableIds = Object.keys(playable) as PlayableId[];
