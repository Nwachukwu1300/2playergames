import AsyncStorage from '@react-native-async-storage/async-storage';
import { Seat } from '../engine/core';
import { playable, PlayableId } from '../engine/registry';

/** One finished match. Names are stored, so the rivalry follows the people, not the seat. */
export type MatchRecord = {
  game: PlayableId;
  p1: string;
  p2: string;
  winner: Seat;
  /** Round wins, indexed like p1/p2. */
  wins: [number, number];
  moves: number;
  ms: number;
  at: number;
};

export type History = { names: [string, string]; matches: MatchRecord[] };

const KEY = 'history.v1';
export const emptyHistory = (): History => ({ names: ['Player 1', 'Player 2'], matches: [] });

const isRecord = (m: any): m is MatchRecord =>
  !!m &&
  m.game in playable &&
  typeof m.p1 === 'string' &&
  typeof m.p2 === 'string' &&
  (m.winner === 1 || m.winner === 2) &&
  Array.isArray(m.wins) &&
  m.wins.length === 2 &&
  m.wins.every(Number.isFinite) &&
  [m.moves, m.ms, m.at].every(Number.isFinite);

/** Parses stored text. Anything unreadable becomes empty history; bad rows are dropped, good ones kept. */
export function parseHistory(text: string | null): History {
  try {
    const d = text ? JSON.parse(text) : null;
    const names = Array.isArray(d?.names) && d.names.length === 2 && d.names.every((n: unknown) => typeof n === 'string' && n.trim())
      ? (d.names as [string, string])
      : emptyHistory().names;
    const matches = Array.isArray(d?.matches) ? d.matches.filter(isRecord) : [];
    return { names, matches };
  } catch {
    return emptyHistory();
  }
}

export async function loadHistory(): Promise<History> {
  try {
    return parseHistory(await AsyncStorage.getItem(KEY));
  } catch {
    return emptyHistory();
  }
}

export const saveHistory = (h: History) => AsyncStorage.setItem(KEY, JSON.stringify(h));

/** Same person, ignoring case and stray spaces. */
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Matches between these two people, in either seating, with the winner given by name. */
function between(h: History, a: string, b: string, game?: PlayableId) {
  return h.matches
    .filter((m) => (game ? m.game === game : true))
    .flatMap((m) => {
      const winnerName = m.winner === 1 ? m.p1 : m.p2;
      if ((same(m.p1, a) && same(m.p2, b)) || (same(m.p1, b) && same(m.p2, a))) return [{ ...m, winnerName }];
      return [];
    })
    .sort((x, y) => x.at - y.at);
}

export type Rivalry = { score: [number, number]; streak: { player: Seat; count: number } | null };

/** Match wins for the current pair (a = Player 1 name) and who is on a run. */
export function rivalry(h: History, a: string, b: string, game?: PlayableId): Rivalry {
  const ms = between(h, a, b, game);
  const score: [number, number] = [ms.filter((m) => same(m.winnerName, a)).length, ms.filter((m) => same(m.winnerName, b)).length];
  const last = ms.at(-1);
  if (!last) return { score, streak: null };
  let count = 0;
  for (let i = ms.length - 1; i >= 0 && same(ms[i].winnerName, last.winnerName); i--) count++;
  return { score, streak: { player: same(last.winnerName, a) ? 1 : 2, count } };
}
