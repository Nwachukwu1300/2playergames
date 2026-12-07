import { fireEvent, render, screen } from '@testing-library/react-native';
import { GameNightSetup, NightResult } from '../src/screens/GameNight';
import { Stats } from '../src/screens/Stats';
import { MatchRecord } from '../src/store/history';

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));

const m = (p1: string, p2: string, winner: 1 | 2, game: MatchRecord['game'], at: number, night?: MatchRecord['night']): MatchRecord => ({
  game, p1, p2, winner, wins: [1, 0], moves: 5, ms: 1000, at, night,
});

test('Game Night setup plays games in tap order and needs at least 2', async () => {
  const onStart = jest.fn();
  await render(<GameNightSetup onBack={() => {}} onStart={onStart} />);
  await fireEvent.press(screen.getByRole('checkbox', { name: 'Chess' }));
  expect(screen.getByRole('button', { name: 'Pick at least 2 games' })).toBeDisabled();
  await fireEvent.press(screen.getByRole('checkbox', { name: 'Connect 4' }));
  await fireEvent.press(screen.getByRole('checkbox', { name: 'Tic Tac Toe' }));
  await fireEvent.press(screen.getByRole('checkbox', { name: 'Connect 4, game 2' })); // untick
  expect(screen.getByRole('checkbox', { name: 'Tic Tac Toe, game 2' })).toBeChecked();
  await fireEvent.press(screen.getByRole('button', { name: 'Start 2 game night!' }));
  expect(onStart).toHaveBeenCalledWith(['chess', 'ttt']);
  // Re-renders every SVG logo on each tap: slow on a cold jest cache, not a hang (like the showcase test).
}, 30000);

test('night result names the overall winner and each game in order', async () => {
  const night = { id: 9, of: 3 };
  const matches = [m('Sam', 'Alex', 2, 'ttt', 2, night), m('Sam', 'Alex', 1, 'c4', 1, night), m('Alex', 'Sam', 2, 'rps', 3, night), m('Sam', 'Alex', 2, 'c4', 4)];
  await render(<NightResult night={{ id: 9, games: ['c4', 'ttt', 'rps'], at: 2 }} history={{ names: ['Sam', 'Alex'], matches }} onHome={() => {}} />);
  expect(screen.getByText('Sam wins Game Night!')).toBeTruthy();
  expect(screen.getByLabelText('Sam 2, Alex 1')).toBeTruthy();
  expect(screen.getByText('1. Connect 4')).toBeTruthy();
  expect(screen.getByText('3. Rock Paper Scissors')).toBeTruthy();
});

test('stats shows an empty state, then per game lines for the chosen pair', async () => {
  const history = { names: ['Sam', 'Alex'] as [string, string], matches: [m('Kofi', 'Ama', 1, 'chess', 1)] };
  await render(<Stats history={history} onBack={() => {}} />);
  expect(screen.getByText(/No matches yet/)).toBeTruthy();
  await fireEvent.press(screen.getByRole('radio', { name: 'Kofi vs Ama' }));
  expect(screen.getByLabelText('Chess: Kofi 1, Ama 0, best streaks 1 and 0')).toBeTruthy();
});

test('Game Night leaves out team games, which have no winner to score', async () => {
  await render(<GameNightSetup onBack={() => {}} onStart={() => {}} />);
  expect(screen.queryByRole('checkbox', { name: 'Bomb Defusal' })).toBeNull();
  expect(screen.getByRole('checkbox', { name: 'The Auction' })).toBeTruthy();
}, 30_000);
