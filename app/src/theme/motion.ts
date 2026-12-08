import { FadeInDown, ReduceMotion, ZoomIn } from 'react-native-reanimated';

/** Entrance animations. ReduceMotion.System skips them when the phone asks for less motion. */
export const pop = ZoomIn.duration(180).reduceMotion(ReduceMotion.System);
export const rise = FadeInDown.duration(260).reduceMotion(ReduceMotion.System);
