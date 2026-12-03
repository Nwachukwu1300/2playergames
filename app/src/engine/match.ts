import { Outcome, Seat } from './core';

/** Rounds needed to take a match, from the moodboard: "ROUND n · FIRST TO 3". */
export const FIRST_TO = 3;

/**
 * A match is rounds of one game between Player 1 and Player 2.
 * Engine seat 1 always moves first, so players swap seats each round: odd rounds Player 1 is seat 1,
 * even rounds Player 2 is. `wins` is indexed by player, not seat.
 */
export type MatchScore = { wins: [number, number]; round: number; draws: number };

export const newMatch = (): MatchScore => ({ wins: [0, 0], round: 1, draws: 0 });

/** Which player (1 or 2) sits in an engine seat this round. */
export const playerInSeat = (m: MatchScore, seat: Seat): Seat => (m.round % 2 === 1 ? seat : seat === 1 ? 2 : 1);

/** The seat a player holds this round (the swap is its own inverse). */
export const seatOfPlayer = playerInSeat;

/** Adds a finished round. Draws are replayed: the round moves on but nobody gets a win. */
export function recordRound(m: MatchScore, o: Outcome): MatchScore {
  if (o.status === 'playing') return m;
  const wins: [number, number] = [...m.wins];
  if (o.status === 'win') wins[playerInSeat(m, o.winner) - 1]++;
  return { wins, round: m.round + 1, draws: m.draws + (o.status === 'draw' ? 1 : 0) };
}

export function matchWinner(m: MatchScore, firstTo = FIRST_TO): Seat | null {
  if (m.wins[0] >= firstTo) return 1;
  if (m.wins[1] >= firstTo) return 2;
  return null;
}
