// What the Match screen plays through, whether both players share this phone or the match runs over a connection.
import { useEffect, useReducer, useState } from 'react';
import { Seat } from '../engine/core';
import { playerInSeat } from '../engine/match';
import { isRealtime } from '../engine/realtime';
import { playable, PlayableId } from '../engine/registry';
import type { ClientStatus } from './client';
import type { Net } from './local';
import { LocalPlay, Predictor, RtPlay } from './predict';
import { Room, Snapshot } from './room';

export type Session = {
  snap: Snapshot;
  /** The player on this phone; null when both share it. */
  me: Seat | null;
  /** null on a shared phone. */
  status: ClientStatus | null;
  move: (seat: Seat, move: unknown) => void;
  next: () => void;
  /** Real-time games: what the board draws each frame and where its touches go. */
  rt?: RtPlay;
};

/** Same device when `net` is missing. `net` must not change for the life of the screen. */
export function useSession(id: PlayableId, names: [string, string], net?: Net): Session {
  const [, bump] = useReducer((n: number) => n + 1, 0);
  // A shared phone runs its own room, so it goes through the same referee as two phones do.
  const [room] = useState(() => {
    if (net) return null;
    const r = Room.create(id);
    r.join('player-1', names[0]);
    r.join('player-2', names[1]);
    return r;
  });
  // The joiner plays the host's game, which the first snapshot names.
  const [rt] = useState(() => {
    const g = playable[net ? net.client.snap!.game : id].game;
    if (!isRealtime(g)) return undefined;
    return net ? new Predictor(g, net.client) : new LocalPlay(room!, bump);
  });

  useEffect(() => {
    if (!net) return;
    const stop = net.client.listen(bump);
    bump(); // catch anything that arrived before we subscribed
    return stop;
  }, [net]);

  if (room) {
    return {
      snap: room.snapshot(null),
      me: null,
      status: null,
      rt,
      move: (seat, move) => {
        if (room.move(playerInSeat(room.data.match, seat), String(room.data.moves), move) === null) bump();
      },
      next: () => {
        if (room.next(room.data.match.round)) bump();
      },
    };
  }

  const c = net!.client;
  // The lobby only opens the match once the first snapshot is in.
  const snap = c.snap!;
  return { snap, me: snap.you, status: c.status, rt, move: (_seat, move) => c.move(move), next: () => c.next() };
}
