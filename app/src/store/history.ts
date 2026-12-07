import AsyncStorage from '@react-native-async-storage/async-storage';
import { Seat } from '../engine/core';
import { playable, PlayableId } from '../engine/registry';

/** One finished match. Names are stored, so the rivalry follows the people, not the seat. */
export type MatchRecord = {
  game: PlayableId;
  p1: string;
  p2: string;
  /** Round wins, indexed like p1/p2. */
  wins: [number, number];
  moves: number;
  ms: number;
  at: number;
  /** Rounds drawn (and replayed) in the match. Missing in records saved before Stage 9: read as 0. */
  draws?: number;
  /** The Game Night this match was part of: its start time and how many games it was planned to have. */
  night?: { id: number; of: number };
} & (
  | { winner: Seat; team?: undefined }
  /** A cooperative game: both won (true) or both lost. Kept out of the rivalry. */
  | { team: boolean; winner?: undefined }
);

export type History = { names: [string, string]; matches: MatchRecord[] };

const KEY = 'history.v1';
export const emptyHistory = (): History => ({ names: ['Player 1', 'Player 2'], matches: [] });

const isRecord = (m: any): m is MatchRecord =>
  !!m &&
  m.game in playable &&
  typeof m.p1 === 'string' &&
  typeof m.p2 === 'string' &&
  (m.winner === 1 || m.winner === 2 || (m.winner === undefined && typeof m.team === 'boolean')) &&
  Array.isArray(m.wins) &&
  m.wins.length === 2 &&
  m.wins.every(Number.isFinite) &&
  [m.moves, m.ms, m.at].every(Number.isFinite) &&
  (m.draws === undefined || Number.isFinite(m.draws)) &&
  (m.night === undefined || (Number.isFinite(m.night?.id) && Number.isFinite(m.night?.of)));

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
      if (m.winner === undefined) return [];
      const winnerName = m.winner === 1 ? m.p1 : m.p2;
      if ((same(m.p1, a) && same(m.p2, b)) || (same(m.p1, b) && same(m.p2, a))) return [{ ...m, winnerName }];
      return [];
    })
    .sort((x, y) => x.at - y.at);
}

export type Streak = { player: Seat; count: number };
/** One head to head record. Indexed like (a, b): a is Player 1. */
export type Line = { played: number; wins: [number, number]; draws: number; streak: Streak | null; best: [number, number] };

function line(ms: ReturnType<typeof between>, a: string): Line {
  const wins: [number, number] = [0, 0];
  const best: [number, number] = [0, 0];
  let streak = null as Streak | null;
  for (const m of ms) {
    const p: Seat = same(m.winnerName, a) ? 1 : 2;
    wins[p - 1]++;
    streak = { player: p, count: streak?.player === p ? streak.count + 1 : 1 };
    best[p - 1] = Math.max(best[p - 1], streak.count);
  }
  return { played: ms.length, wins, draws: ms.reduce((n, m) => n + (m.draws ?? 0), 0), streak, best };
}

/** Cooperative games this pair played together: [won, played]. */
export function teamRecord(h: History, a: string, b: string, game: PlayableId): [number, number] {
  const ms = h.matches.filter((m) => m.game === game && m.team !== undefined && ((same(m.p1, a) && same(m.p2, b)) || (same(m.p1, b) && same(m.p2, a))));
  return [ms.filter((m) => m.team).length, ms.length];
}

export type Rivalry = { score: [number, number]; streak: Streak | null };

/** Match wins for the current pair (a = Player 1 name) and who is on a run. */
export function rivalry(h: History, a: string, b: string, game?: PlayableId): Rivalry {
  const l = line(between(h, a, b, game), a);
  return { score: l.wins, streak: l.streak };
}

/** A Game Night's overall result: one point per match won; null winner is a tie. */
export function nightScore(records: MatchRecord[], a: string): { score: [number, number]; winner: Seat | null } {
  const score: [number, number] = [0, 0];
  for (const m of records) score[same(m.winner === 1 ? m.p1 : m.p2, a) ? 0 : 1]++;
  return { score, winner: score[0] === score[1] ? null : score[0] > score[1] ? 1 : 2 };
}

export type Stats = {
  overall: Line;
  games: Partial<Record<PlayableId, Line>>;
  /** Finished Game Nights only; a night quit early doesn't count. */
  nights: { played: number; wins: [number, number]; draws: number };
};

/** Full head to head for one pair (a = Player 1 name). */
export function stats(h: History, a: string, b: string): Stats {
  const ms = between(h, a, b);
  const games: Stats['games'] = {};
  for (const id of new Set(ms.map((m) => m.game))) games[id] = line(ms.filter((m) => m.game === id), a);
  const byNight = new Map<number, MatchRecord[]>();
  for (const m of ms) if (m.night) byNight.set(m.night.id, [...(byNight.get(m.night.id) ?? []), m]);
  const nights = { played: 0, wins: [0, 0] as [number, number], draws: 0 };
  for (const rs of byNight.values()) {
    if (rs.length < rs[0].night!.of) continue;
    const { winner } = nightScore(rs, a);
    nights.played++;
    if (winner) nights.wins[winner - 1]++;
    else nights.draws++;
  }
  return { overall: line(ms, a), games, nights };
}

/** Every pair of names that has played, most recent first. */
export function pairs(h: History): [string, string][] {
  const out: [string, string][] = [];
  for (const m of [...h.matches].sort((x, y) => y.at - x.at)) {
    if (!out.some(([a, b]) => (same(a, m.p1) && same(b, m.p2)) || (same(a, m.p2) && same(b, m.p1)))) out.push([m.p1, m.p2]);
  }
  return out;
}
