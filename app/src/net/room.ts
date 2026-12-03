// The match referee every multiplayer mode shares: the local host phone and the online server both run this.
// Pure code (no React Native), so the server can import it.
import { Game, Outcome, play, Seat } from '../engine/core';
import { matchWinner, MatchScore, newMatch, recordRound, seatOfPlayer } from '../engine/match';
import { isRealtime, RealtimeGame } from '../engine/realtime';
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
  /** Real-time games only: the clock and each player's inputs, indexed by player. */
  rt?: RtData;
};

type RtData = {
  /** Ticks run this round. */
  tick: number;
  /** The input each player's paddle follows now, and the tick it was meant for (-1 before any). */
  held: [unknown, unknown];
  heldAt: [number, number];
  /** Inputs that arrived early, waiting for their tick. */
  queue: [Record<number, unknown>, Record<number, unknown>];
  /** How many ticks early each player's latest message arrived (null before any). */
  slack: [number | null, number | null];
  /** The tick stamp of each player's newest message, the one `slack` is about (-1 before any). */
  stamp: [number, number];
  /** How many ticks behind the referee each phone's view runs: its worst recent round trip, fading slowly. */
  lag: [number, number];
};

/** Inputs more than this many ticks ahead of the referee are dropped, so nobody can fill its memory. */
export const MAX_AHEAD = 120;
/**
 * The most lag (ticks, a 500 ms round trip) a phone is believed to have. A phone can make its lag look bigger by
 * reporting old frames, and games trust lag to bound claims (Reaction Duel), so this caps what faking it gains.
 */
export const MAX_LAG = 30;

/** What a real-time phone gets 20 times a second. `held` is each seat's input now (null for games that don't predict). */
export type RtFrame = { round: number; tick: number; seat: Seat; state: unknown; held: Record<Seat, unknown> | null; slack: number | null; stamp: number; wait: boolean };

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
  /** `random` seeds each real-time round. */
  constructor(
    public data: RoomData,
    private random = Math.random,
  ) {}

  static create(game: PlayableId, random = Math.random): Room {
    const room = new Room({ game, state: null, match: newMatch(), players: [null, null], away: [true, true], seen: [], ack: [null, null], moves: 0 }, random);
    room.fresh();
    return room;
  }

  private get game(): Game<any, any, any> | RealtimeGame<any, any, any> {
    return playable[this.data.game].game;
  }

  /** The real-time game this room runs, or null for a turn-based one. */
  get realtime(): RealtimeGame<any, any, any> | null {
    const g = this.game;
    return isRealtime(g) ? g : null;
  }

  /** Starts a new round's state. */
  private fresh() {
    const d = this.data;
    const g = this.game;
    if (!isRealtime(g)) {
      d.state = g.setup();
      return;
    }
    d.state = g.setup(Math.floor(this.random() * 2 ** 31));
    d.rt = { tick: 0, held: [null, null], heldAt: [-1, -1], queue: [{}, {}], slack: [null, null], stamp: [-1, -1], lag: [0, 0] };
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
    const g = this.game;
    if (isRealtime(g)) return 'illegal-move'; // real-time games take inputs, not moves
    const r = play(g, d.state, seatOfPlayer(d.match, player), move);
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
    this.fresh();
    return true;
  }

  /**
   * A phone's real-time inputs: `list[k]` is for tick `tick - list.length + 1 + k`, so a lost message is covered by the next.
   * Untrusted; the game's `input` checks each one. Early inputs wait for their tick. Late ones count from now on,
   * so nobody moves in the past. The first copy of a tick's input wins: a phone never changes one it has sent.
   * `seen` is the newest frame tick the phone had, which measures its lag.
   */
  input(player: Seat, round: number, tick: number, list: unknown[], seen?: number) {
    const d = this.data;
    const rt = d.rt;
    const g = this.realtime;
    if (!rt || !g || round !== d.match.round || !d.players[player - 1] || tick > rt.tick + MAX_AHEAD) return;
    const p = player - 1;
    if (seen !== undefined && seen >= 0 && seen <= rt.tick) rt.lag[p] = Math.min(MAX_LAG, Math.max(rt.tick - seen, rt.lag[p] - 0.05));
    list.forEach((x, k) => {
      const t = tick - list.length + 1 + k;
      if (t in rt.queue[p] || t <= rt.heldAt[p]) return;
      const valid = g.input(x);
      const i = valid === null || !g.received ? valid : g.received(d.state, seatOfPlayer(d.match, player), valid, rt.lag[p]);
      if (i === null) return;
      if (t >= rt.tick) rt.queue[p][t] = i;
      else {
        rt.held[p] = i;
        rt.heldAt[p] = t;
      }
    });
    // Only the newest message counts: an older one arriving after it was reordered, and the newer one already carried its inputs.
    if (tick > rt.stamp[p]) {
      rt.stamp[p] = tick;
      rt.slack[p] = tick - rt.tick;
    }
  }

  /** Runs one tick of a real-time game. */
  step() {
    const d = this.data;
    const rt = d.rt!;
    for (const p of [0, 1]) {
      const i = rt.queue[p][rt.tick];
      if (i === undefined) continue;
      rt.held[p] = i;
      rt.heldAt[p] = rt.tick;
      delete rt.queue[p][rt.tick];
    }
    d.state = this.realtime!.step(d.state, this.bySeat(rt.held));
    rt.tick++;
  }

  /** Before ticking starts or resumes: inputs from before a pause were for fingers that have moved since. */
  resume() {
    const rt = this.data.rt!;
    rt.queue = [{}, {}];
    rt.slack = [null, null];
    rt.stamp = [-1, -1];
  }

  /** True while a real-time round should tick: both players here and nobody has won it yet. */
  running(): boolean {
    const d = this.data;
    return !!d.rt && d.players.every(Boolean) && !d.away[0] && !d.away[1] && this.game.outcome(d.state).status === 'playing';
  }

  /** `wait`: the referee is holding the clock (a round starting or resuming) and ignores inputs meanwhile. */
  frame(you: Seat, wait = false): RtFrame {
    const d = this.data;
    const rt = d.rt!;
    const seat = seatOfPlayer(d.match, you);
    const g = this.realtime!;
    return { round: d.match.round, tick: rt.tick, seat, state: g.view(d.state, seat), held: g.pos ? this.bySeat(rt.held) : null, slack: rt.slack[you - 1], stamp: rt.stamp[you - 1], wait };
  }

  /** A pair indexed by player, keyed by seat instead. */
  private bySeat<T>([p1, p2]: [T, T]): Record<Seat, T> {
    return seatOfPlayer(this.data.match, 1) === 1 ? { 1: p1, 2: p2 } : { 1: p2, 2: p1 };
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
