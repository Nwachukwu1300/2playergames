/** @jest-environment node */
import { emptyHistory, History, MatchRecord, nightScore, pairs, parseHistory, rivalry, stats, teamRecord } from '../src/store/history';

let t = 0;
const m = (p1: string, p2: string, winner: 1 | 2, game: MatchRecord['game'] = 'c4'): MatchRecord => ({
  game, p1, p2, winner, wins: winner === 1 ? [3, 1] : [1, 3], moves: 10, ms: 1000, at: ++t,
});
const h = (...matches: MatchRecord[]): History => ({ names: ['Sam', 'Alex'], matches });

describe('rivalry', () => {
  test('no matches: 0 : 0, no streak', () => {
    expect(rivalry(h(), 'Sam', 'Alex')).toEqual({ score: [0, 0], streak: null });
  });

  test('counts wins by name even when the pair swapped seats', () => {
    const r = rivalry(h(m('Sam', 'Alex', 1), m('Alex', 'Sam', 1), m('Alex', 'Sam', 2)), 'Sam', 'Alex');
    expect(r.score).toEqual([2, 1]);
  });

  test('streak is the run of the latest winner', () => {
    const r = rivalry(h(m('Sam', 'Alex', 2), m('Sam', 'Alex', 1), m('Alex', 'Sam', 2), m('Sam', 'Alex', 1)), 'Sam', 'Alex');
    expect(r.streak).toEqual({ player: 1, count: 3 });
  });

  test('ignores other pairs and matches names loosely', () => {
    const r = rivalry(h(m('Sam', 'Kofi', 1), m(' sam ', 'ALEX', 1)), 'Sam', 'Alex');
    expect(r.score).toEqual([1, 0]);
  });

  test('can filter to one game', () => {
    const r = rivalry(h(m('Sam', 'Alex', 1, 'c4'), m('Sam', 'Alex', 2, 'ttt')), 'Sam', 'Alex', 'ttt');
    expect(r.score).toEqual([0, 1]);
  });
});

describe('parseHistory', () => {
  test('round trips', () => {
    const x = h(m('Sam', 'Alex', 1));
    expect(parseHistory(JSON.stringify(x))).toEqual(x);
  });

  test.each([[null], [''], ['{oops'], ['null'], ['[]'], ['{"names":[1,2]}']])('falls back to empty for %p', (text) => {
    expect(parseHistory(text)).toEqual(emptyHistory());
  });

  test('drops bad rows but keeps good ones', () => {
    const good = m('Sam', 'Alex', 1);
    const text = JSON.stringify({ names: ['Sam', 'Alex'], matches: [good, { game: 'chess' }, { ...good, winner: 3 }, null] });
    expect(parseHistory(text).matches).toEqual([good]);
  });
});

describe('parseHistory, Stage 9 fields', () => {
  test('rows saved before Stage 9 (no draws, no night) still load', () => {
    const old = { game: 'c4', p1: 'Sam', p2: 'Alex', winner: 1, wins: [3, 0], moves: 9, ms: 5, at: 1 };
    expect(parseHistory(JSON.stringify({ names: ['Sam', 'Alex'], matches: [old] })).matches).toEqual([old]);
  });

  test('rows with draws and night round trip; malformed ones are dropped', () => {
    const good = { ...m('Sam', 'Alex', 1), draws: 2, night: { id: 7, of: 3 } };
    const text = JSON.stringify({ names: ['Sam', 'Alex'], matches: [good, { ...good, draws: 'x' }, { ...good, night: { id: 7 } }, { ...good, night: 5 }] });
    expect(parseHistory(text).matches).toEqual([good]);
  });
});

describe('stats', () => {
  test('empty pair', () => {
    const s = stats(h(), 'Sam', 'Alex');
    expect(s.overall).toEqual({ played: 0, wins: [0, 0], draws: 0, streak: null, best: [0, 0] });
    expect(s.games).toEqual({});
    expect(s.nights).toEqual({ played: 0, wins: [0, 0], draws: 0 });
  });

  test('wins by name across seat swaps, per game and overall, with draws summed', () => {
    const s = stats(
      h({ ...m('Sam', 'Alex', 1, 'ttt'), draws: 2 }, m('Alex', 'Sam', 1, 'ttt'), { ...m('Alex', 'Sam', 2, 'c4'), draws: 1 }, m('Sam', 'Kofi', 1)),
      'Sam',
      'Alex',
    );
    expect(s.overall.played).toBe(3);
    expect(s.overall.wins).toEqual([2, 1]);
    expect(s.overall.draws).toBe(3);
    expect(s.games.ttt).toMatchObject({ played: 2, wins: [1, 1], draws: 2 });
    expect(s.games.c4).toMatchObject({ played: 1, wins: [1, 0], draws: 1 });
  });

  test('current and best streaks', () => {
    // Sam W W W, Alex W W, Sam W
    const s = stats(h(m('Sam', 'Alex', 1), m('Alex', 'Sam', 2), m('Sam', 'Alex', 1), m('Sam', 'Alex', 2), m('Alex', 'Sam', 1), m('Sam', 'Alex', 1)), 'Sam', 'Alex');
    expect(s.overall.best).toEqual([3, 2]);
    expect(s.overall.streak).toEqual({ player: 1, count: 1 });
    // a is Player 1 even when asked the other way round
    expect(stats(h(m('Sam', 'Alex', 1)), 'Alex', 'Sam').overall.wins).toEqual([0, 1]);
  });

  test('counts only finished Game Nights, with wins and draws', () => {
    const n = (id: number, of: number, r: MatchRecord): MatchRecord => ({ ...r, night: { id, of } });
    const s = stats(
      h(
        n(1, 3, m('Sam', 'Alex', 1)), n(1, 3, m('Sam', 'Alex', 2)), n(1, 3, m('Alex', 'Sam', 2)), // Sam 2 : 1
        n(2, 2, m('Sam', 'Alex', 1)), n(2, 2, m('Sam', 'Alex', 2)), // tie
        n(3, 3, m('Sam', 'Alex', 2)), // quit early
      ),
      'Sam',
      'Alex',
    );
    expect(s.nights).toEqual({ played: 2, wins: [1, 0], draws: 1 });
  });
});

describe('nightScore', () => {
  test('most match wins takes the night, by name', () => {
    expect(nightScore([m('Sam', 'Alex', 2), m('Alex', 'Sam', 2), m('Sam', 'Alex', 2)], 'Sam')).toEqual({ score: [1, 2], winner: 2 });
  });

  test('level score is a tie', () => {
    expect(nightScore([m('Sam', 'Alex', 1), m('Sam', 'Alex', 2)], 'Sam')).toEqual({ score: [1, 1], winner: null });
    expect(nightScore([], 'Sam')).toEqual({ score: [0, 0], winner: null });
  });
});

describe('pairs', () => {
  test('distinct pairs, loose names, most recent first', () => {
    expect(pairs(h(m('Sam', 'Alex', 1), m('Sam', 'Kofi', 1), m('alex', 'SAM', 1)))).toEqual([
      ['alex', 'SAM'],
      ['Sam', 'Kofi'],
    ]);
  });
});

describe('team games', () => {
  const team = (p1: string, p2: string, won: boolean): MatchRecord => ({ game: 'bomb', p1, p2, team: won, wins: [0, 0], moves: 0, ms: 1000, at: ++t });

  test('count together, stay out of the rivalry, and survive a reload', () => {
    const hist = h(m('Sam', 'Alex', 1), team('Sam', 'Alex', true), team('Alex', 'Sam', false), team('Sam', 'Bo', true));
    expect(teamRecord(hist, 'Sam', 'Alex', 'bomb')).toEqual([1, 2]);
    expect(rivalry(hist, 'Sam', 'Alex')).toEqual({ score: [1, 0], streak: { player: 1, count: 1 } });
    expect(parseHistory(JSON.stringify(hist)).matches).toHaveLength(4);
    expect(parseHistory(JSON.stringify(h({ ...team('A', 'B', true), team: 'yes' } as never))).matches).toHaveLength(0);
  });
});
