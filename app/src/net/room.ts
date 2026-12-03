// The match referee every multiplayer mode shares: the local host phone and the online server both run this.
// Pure code (no React Native), so the server can import it.
import { Game, Outcome, play, Seat } from '../engine/core';
import { matchWinner, MatchScore, newMatch, recordRound, seatOfPlayer } from '../engine/match';
import { firstToOf, playable, PlayableId } from '../engine/registry';

/** Plain JSON, so the online server can save and restore a room. Players are indexed by player (1 = host), not engine seat. */
export type RoomData = {
  game: PlayableId;
  state: unknown;
  match: MatchScore;
  players: [{ token: string; name: string } | null, { token: string; name: string } | null];
  away: [boolean, boolean];
  /** Move ids already handled, so a move resent after a reconnect never counts twice. */
  seen: string[];
  /** Last move id handled from each player, echoed back so their phone stops resending it. */
  ack: [string | null, string | null];
  moves: number;
};

/** Everything one phone needs to draw the match. `state` is only what that player may see. */
export type Snapshot = {
  game: PlayableId;
  names: [string, string];
  /** null on a shared phone, which sees everything. */
  you: Seat | null;
  match: MatchScore;
  state: unknown;
  outcome: Outcome;
  away: [boolean, boolean];
  ack: string | null;
  moves: number;
};

export type MoveError = 'duplicate' | 'game-over' | 'not-your-turn' | 'illegal-move' | 'not-joined';

export class Room {
  constructor(public data: RoomData) {}

  static create(game: PlayableId): Room {
    return new Room({ game, state: playable[game].game.setup(), match: newMatch(), players: [null, null], away: [true, true], seen: [], ack: [null, null], moves: 0 });
  }

  private get game(): Game<any, any, any> {
    return playable[this.data.game].game;
  }

  /** First token in is Player 1 (the host). The same token always gets its seat back. null when the room is full. */
  join(token: string, name: string): Seat | null {
    const d = this.data;
    let i = d.players.findIndex((p) => p?.token === token);
    if (i === -1) i = d.players.findIndex((p) => p === null);
    if (i === -1) return null;
    d.players[i] = { token, name: distinctName(name, d.players[1 - i]?.name, i) };
    d.away[i] = false;
    return (i + 1) as Seat;
  }

  setAway(player: Seat, away: boolean) {
    this.data.away[player - 1] = away;
  }

  /** `move` is untrusted; play() checks it. */
  move(player: Seat, id: string, move: unknown): MoveError | null {
    const d = this.data;
    if (!d.players[player - 1]) return 'not-joined';
    if (d.seen.includes(id)) return 'duplicate';
    const r = play(this.game, d.state, seatOfPlayer(d.match, player), move);
    if (!r.ok) return r.error;
    d.state = r.state;
    d.seen.push(id);
    d.ack[player - 1] = id;
    d.moves++;
    return null;
  }

  /**
   * Starts the next round once this one is over. `round` is the round the phone saw end,
   * so both phones tapping "Next round" only advances once. After the match is won it starts a fresh match.
   */
  next(round: number): boolean {
    const d = this.data;
    const o = this.game.outcome(d.state);
    if (o.status === 'playing' || round !== d.match.round) return false;
    const after = recordRound(d.match, o);
    d.match = matchWinner(after, firstToOf(d.game)) ? newMatch() : after;
    d.state = this.game.setup();
    return true;
  }

  snapshot(you: Seat | null): Snapshot {
    const d = this.data;
    const names: [string, string] = [d.players[0]?.name ?? 'Player 1', d.players[1]?.name ?? 'Player 2'];
    return {
      game: d.game,
      names,
      you,
      match: d.match,
      state: you === null ? d.state : this.game.view(d.state, seatOfPlayer(d.match, you)),
      outcome: this.game.outcome(d.state),
      away: [...d.away],
      ack: you === null ? null : d.ack[you - 1],
      moves: d.moves,
    };
  }
}

/**
 * Both phones start out called "Player 1", so a name the rival already has gets changed:
 * a default name becomes this seat's default ("Player 2"), any other gets " 2" on the end.
 */
export function distinctName(name: string, rival: string | undefined, index: number): string {
  const same = (a: string) => a.toLowerCase() === rival?.toLowerCase();
  if (!same(name)) return name;
  const seatDefault = `Player ${index + 1}`;
  return /^player \d$/i.test(name) && !same(seatDefault) ? seatDefault : `${name.slice(0, 22)} 2`;
}
