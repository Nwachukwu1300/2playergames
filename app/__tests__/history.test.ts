/** @jest-environment node */
import { emptyHistory, History, MatchRecord, parseHistory, rivalry, teamRecord } from '../src/store/history';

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
