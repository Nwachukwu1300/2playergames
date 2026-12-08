import { AudioPlayer, createAudioPlayer } from 'expo-audio';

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

/** Plays a short effect from the start. Like haptics, a sound that fails to play is skipped. */
export function sfx(name: Sfx) {
  try {
    const p = (players[name] ??= createAudioPlayer(sources[name]));
    p.seekTo(0).catch(() => {});
    p.play();
  } catch {
    // no audio on this device right now
  }
}
