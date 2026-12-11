import { fireEvent, render, screen } from '@testing-library/react-native';
import * as Haptics from 'expo-haptics';
import { Button } from '../src/components/Button';
import { GameId, games, logoXml } from '../src/components/GameLogo';
import { InstallHint, inIosBrowser } from '../src/components/InstallHint';
import { ModePicker } from '../src/components/ModePicker';
import { PlayerBadge } from '../src/components/PlayerBadge';
import { ComponentShowcase } from '../src/screens/ComponentShowcase';

test('button fires onPress and a light haptic', async () => {
  const onPress = jest.fn();
  await render(<Button label="Start match!" onPress={onPress} />);
  const btn = screen.getByRole('button', { name: 'Start match!' });
  await fireEvent(btn, 'pressIn');
  await fireEvent.press(btn);
  expect(onPress).toHaveBeenCalledTimes(1);
  expect(Haptics.impactAsync).toHaveBeenCalledWith('light');
});

test('disabled button does not fire', async () => {
  const onPress = jest.fn();
  await render(<Button label="Rematch!" variant="sunny" onPress={onPress} disabled />);
  const btn = screen.getByRole('button', { name: 'Rematch!' });
  await fireEvent.press(btn);
  expect(onPress).not.toHaveBeenCalled();
  expect(btn).toBeDisabled();
});

test('mode picker selects one mode at a time', async () => {
  const onChange = jest.fn();
  const { rerender } = await render(<ModePicker value="same" onChange={onChange} />);
  expect(screen.getByRole('radio', { name: /Same device/ })).toBeSelected();
  await fireEvent.press(screen.getByRole('radio', { name: /Online/ }));
  expect(onChange).toHaveBeenCalledWith('online');
  await rerender(<ModePicker value="online" onChange={onChange} />);
  expect(screen.getByRole('radio', { name: /Online/ })).toBeSelected();
  expect(screen.getByRole('radio', { name: /Same device/ })).not.toBeSelected();
});

test('the web app offers no Local play: a browser has no sockets or camera for it', async () => {
  let WebPicker: typeof ModePicker = ModePicker;
  jest.isolateModules(() => {
    require('react-native').Platform.OS = 'web'; // only this isolated copy of react-native
    WebPicker = require('../src/components/ModePicker').ModePicker;
  });
  await render(<WebPicker value="same" />);
  expect(screen.queryByRole('radio', { name: /Local/ })).toBeNull();
  expect(screen.getByRole('radio', { name: /Online/ })).toBeTruthy();
});

test('player 1 is a circle, player 2 is a square', async () => {
  await render(
    <>
      <PlayerBadge player={1} name="Ada" />
      <PlayerBadge player={2} name="Kofi" />
    </>,
  );
  expect(screen.getByTestId('token-circle')).toBeTruthy();
  expect(screen.getByTestId('token-square')).toBeTruthy();
});

test('every game logo fills all placeholders', async () => {
  for (const id of Object.keys(games) as GameId[]) {
    const xml = logoXml(id);
    expect(xml).not.toMatch(/\{\{|undefined/);
    expect(xml).toContain(`>${games[id].name}</text>`);
  }
});

test('showcase renders every component', async () => {
  await render(<ComponentShowcase />);
  expect(screen.getAllByRole('button', { name: 'Start match!' })).toHaveLength(3);
  expect(screen.getAllByRole('image', { name: / logo$/ })).toHaveLength(Object.keys(games).length);
  expect(screen.getAllByText('Local · no internet').length).toBeGreaterThan(0);
  // Whole screen with 10 SVG logos: slow on a cold jest cache, not a hang.
}, 30000);

test('the add to home screen hint is for iPhone and iPad browser tabs only, never the home screen app', () => {
  const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile Safari/604.1';
  const ipad = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15';
  expect(inIosBrowser({ userAgent: iphone, maxTouchPoints: 5 }, false)).toBe(true);
  expect(inIosBrowser({ userAgent: ipad, maxTouchPoints: 5 }, false)).toBe(true);
  expect(inIosBrowser({ userAgent: ipad, maxTouchPoints: 0 }, false)).toBe(false); // a real Mac
  expect(inIosBrowser({ userAgent: 'Mozilla/5.0 (Linux; Android 15) Chrome/130 Mobile', maxTouchPoints: 5 }, false)).toBe(false);
  expect(inIosBrowser({ userAgent: iphone, maxTouchPoints: 5, standalone: true }, false)).toBe(false);
  expect(inIosBrowser({ userAgent: iphone, maxTouchPoints: 5 }, true)).toBe(false);
});

test('the add to home screen hint closes with Maybe later', async () => {
  const onClose = jest.fn();
  await render(<InstallHint onClose={onClose} />);
  expect(screen.getByText(/Add to Home Screen/)).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Maybe later' }));
  expect(onClose).toHaveBeenCalledTimes(1);
});
