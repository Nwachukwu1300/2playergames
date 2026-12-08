// shortcut: Reanimated 4's bundled mock loads native init code and crashes in jest; this covers only
// what Chunky uses. Upgrade to 'react-native-reanimated/mock' once it works under jest-expo.
jest.mock('react-native-reanimated', () => {
  const { View } = jest.requireActual('react-native');
  const anim: Record<string, () => unknown> = {};
  for (const k of ['duration', 'delay', 'springify', 'reduceMotion']) anim[k] = () => anim;
  return {
    __esModule: true,
    default: { View },
    useSharedValue: (v: number) => ({ value: v }),
    useAnimatedStyle: (fn: () => object) => fn(),
    withSpring: (v: number) => v,
    useReducedMotion: () => false,
    ZoomIn: anim,
    FadeInDown: anim,
    ReduceMotion: { System: 'system' },
  };
});
jest.mock('expo-audio', () => ({
  createAudioPlayer: jest.fn(() => ({ seekTo: jest.fn(() => Promise.resolve()), play: jest.fn() })),
}));
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light' },
}));
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
