import { ReactNode, useEffect, useRef, useState } from 'react';
import { GestureResponderEvent, HostInstance, View, ViewStyle } from 'react-native';
import * as Haptics from 'expo-haptics';
import Animated from 'react-native-reanimated';
import { sfx } from '../sound';
import { pop } from '../theme/motion';
import { Outcome, Seat } from '../engine/core';
import type { RtPlay } from '../net/predict';
import { colors, Player, playerSwatch } from '../theme/tokens';

/** What the match screen hands every board. */
export type BoardProps<S> = {
  /** What this phone may see: the whole state on a shared phone, this player's view on two phones. */
  state: S;
  /** From the referee, since a view can hide what decides it (Rock Paper Scissors). */
  outcome: Outcome;
  /** The player on this phone, or null when both share it. */
  me: Player | null;
  /** Which player (colour and shape) holds an engine seat this round. */
  playerOf: (seat: Seat) => Player;
  onMove: (seat: Seat, move: unknown) => void;
  /** Board width in px. */
  size: number;
  names: [string, string];
  faceToFace: boolean;
  /** Real-time games: what to draw each frame and where touches go. */
  rt?: RtPlay;
};

/** Redraws a real-time board every animation frame with what `rt` says to draw (null before the first frame). */
export function useFrames<S>(rt: RtPlay | undefined): S | null {
  const [state, setState] = useState<S | null>(null);
  useEffect(() => {
    if (!rt) return;
    let id = 0;
    const loop = () => {
      setState(rt.frame(performance.now()) as S | null);
      id = requestAnimationFrame(loop);
    };
    loop();
    return () => cancelAnimationFrame(id);
  }, [rt]);
  return state;
}

/** Web only (phones ignore it): stops the browser from turning two fingers into a pinch zoom or a drag into a scroll. */
export const noBrowserGestures = { touchAction: 'none' } as ViewStyle;

/**
 * Every finger on a real-time board at once: the responder system has one responder, and it sees all the touches.
 * `ownerAt` names the player a new finger belongs to from where it lands. The finger keeps that player for its whole
 * drag, even across the middle; with two fingers for one player, the newest counts. Positions are board pixels from
 * the top left. Spread the result on the board's touch area.
 */
export function useTouches(ownerAt: (x: number, y: number) => Player, on: { move?: (p: Player, x: number, y: number) => void; down?: (p: Player) => void }) {
  const ref = useRef<HostInstance>(null);
  const origin = useRef({ x: 0, y: 0 });
  const owners = useRef(new Map<number, Player>());
  const newest = useRef(new Map<Player, number>());
  const measure = () => ref.current?.measure((_x, _y, _w, _h, x, y) => (origin.current = { x, y }));

  const handle = (e: GestureResponderEvent) => {
    const live = new Set<number>();
    for (const t of e.nativeEvent.touches) {
      const id = Number(t.identifier);
      live.add(id);
      const x = t.pageX - origin.current.x;
      const y = t.pageY - origin.current.y;
      let p = owners.current.get(id);
      if (p === undefined) {
        p = ownerAt(x, y);
        owners.current.set(id, p);
        newest.current.set(p, id);
        on.down?.(p);
      }
      if (newest.current.get(p) === id) on.move?.(p, x, y);
    }
    // Lifted fingers: forget them, and hand their player to another of their fingers still down.
    for (const [id, p] of owners.current) {
      if (live.has(id)) continue;
      owners.current.delete(id);
      if (newest.current.get(p) !== id) continue;
      const other = [...owners.current].find(([, q]) => q === p);
      if (other) newest.current.set(p, other[0]);
      else newest.current.delete(p);
    }
  };

  return {
    ref,
    onLayout: measure,
    onStartShouldSetResponder: () => true,
    onMoveShouldSetResponder: () => true,
    onResponderTerminationRequest: () => false,
    onResponderGrant: (e: GestureResponderEvent) => {
      measure(); // the board may have moved since its last layout (a status line appeared above it)
      handle(e);
    },
    onResponderStart: handle,
    onResponderMove: handle,
    onResponderEnd: handle,
    onResponderRelease: handle,
  };
}

export const tick = () => {
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  sfx('tap');
};

/** A player's piece: circle for Player 1, rounded square for Player 2, so shape backs up colour. */
export function Mark({ player, size }: { player: Player; size: number }) {
  return (
    <Animated.View
      entering={pop}
      testID={player === 1 ? 'mark-circle' : 'mark-square'}
      style={{
        width: size,
        height: size,
        borderRadius: player === 1 ? size / 2 : Math.round(size * 0.28),
        backgroundColor: playerSwatch(player).fill,
        borderWidth: 3,
        borderColor: colors.ink,
      }}
    />
  );
}

/** White board card with ink outline and a solid ink lip. */
export function BoardFrame({ children, style, color = colors.white }: { children: ReactNode; style?: ViewStyle; color?: string }) {
  return (
    <View style={[{ backgroundColor: color, borderRadius: 34, borderWidth: 3, borderBottomWidth: 9, borderColor: colors.ink, overflow: 'hidden' }, style]}>
      {children}
    </View>
  );
}
