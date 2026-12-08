import { AudioPlayer, createAudioPlayer } from 'expo-audio';
import { Platform } from 'react-native';

// Made by scripts/make-sounds.py. iOS keeps them quiet when the silent switch is on (expo-audio's default).
const sources = {
  tap: require('../assets/sounds/tap.wav'),
  place: require('../assets/sounds/place.wav'),
  win: require('../assets/sounds/win.wav'),
  lose: require('../assets/sounds/lose.wav'),
  boom: require('../assets/sounds/boom.wav'),
};
export type Sfx = keyof typeof sources;

const players: Partial<Record<Sfx, AudioPlayer>> = {};
const player = (name: Sfx) => (players[name] ??= createAudioPlayer(sources[name]));

// iPhone Safari only lets a sound play on its own (a win, the bomb) once it has played during a tap,
// so the first tap anywhere plays every sound silently.
if (Platform.OS === 'web' && typeof document !== 'undefined') {
  const unlock = () => {
    document.removeEventListener('touchend', unlock, true);
    document.removeEventListener('click', unlock, true);
    for (const name of Object.keys(sources) as Sfx[]) {
      const p = player(name);
      p.muted = true;
      p.play();
      p.pause();
      p.muted = false;
    }
  };
  document.addEventListener('touchend', unlock, true);
  document.addEventListener('click', unlock, true);
}

/** Plays a short effect from the start. Like haptics, a sound that fails to play is skipped. */
export function sfx(name: Sfx) {
  try {
    const p = player(name);
    p.seekTo(0).catch(() => {});
    p.play();
  } catch {
    // no audio on this device right now
  }
}
