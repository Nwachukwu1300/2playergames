// The Match screen on the joining phone of a two phone match, with a real referee behind it.
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Client, inProcess } from '../../src/net/client';
import { Referee } from '../../src/net/referee';
import { Room } from '../../src/net/room';
import { Match } from '../../src/screens/Match';

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
const flush = () => act(() => new Promise((r) => setTimeout(r, 0)));

test('joiner plays Rock Paper Scissors without seeing the host pick, and hears when the host drops', async () => {
  const referee = new Referee(Room.create('rps'), 'K7QZ');
  const dial = inProcess((l) => referee.connect(l));
  const host = new Client(dial, { room: 'K7QZ', token: 'host-token', name: 'Ada' });
  const guest = new Client(dial, { room: 'K7QZ', token: 'guest-token', name: 'Bo' });
  await flush();

  await render(
    <SafeAreaProvider initialMetrics={metrics}>
      <Match id="ttt" seating="face" names={['Me', 'Rival']} net={{ client: guest, mode: 'local', stop: () => {} }} onFinish={() => {}} onQuit={() => {}} />
    </SafeAreaProvider>,
  );
  // The host's game wins, and the names come from the room, not this phone.
  expect(screen.getByLabelText('Connection: Local · no internet')).toBeTruthy();
  expect(screen.getByText('Pick in secret, Bo')).toBeTruthy(); // no cover screen on your own phone

  await act(async () => host.move('rock'));
  expect(screen.queryByText('Rock')).toBeTruthy(); // the button label, not the host's pick
  expect(screen.queryByText(/✊/)).toBeTruthy();
  expect(JSON.stringify(guest.snap)).not.toContain('rock');

  await fireEvent.press(screen.getByRole('button', { name: 'Paper' }));
  await flush();
  expect(referee.room.data.state).toEqual({ picks: { 1: 'rock', 2: 'paper' } });
  expect(screen.getByText('Bo takes round 1!'.toUpperCase())).toBeTruthy();

  await act(async () => host.close());
  expect(screen.getByText('Ada dropped. Waiting for them…')).toBeTruthy();
  guest.close();
});
