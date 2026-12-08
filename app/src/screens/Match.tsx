import { ComponentType, useEffect, useState } from 'react';
import { Sfx, sfx } from '../sound';
import { AccessibilityInfo, Text, useWindowDimensions, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { rise } from '../theme/motion';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DotGround } from '../components/Backdrops';
import { Button, IconButton } from '../components/Button';
import { Avatar } from '../components/RivalryCard';
import { ConnectionPill } from '../components/ConnectionPill';
import { BoardProps } from '../boards/shared';
import { AuctionBoard } from '../boards/AuctionBoard';
import { BombBoard } from '../boards/BombBoard';
import { LightBoard } from '../boards/LightBoard';
import { MonsterBoard } from '../boards/MonsterBoard';
import { BattleshipBoard } from '../boards/BattleshipBoard';
import { C4Board } from '../boards/C4Board';
import { CheckersBoard } from '../boards/CheckersBoard';
import { ChessBoard } from '../boards/ChessBoard';
import { DotsBoard } from '../boards/DotsBoard';
import { PongBoard } from '../boards/PongBoard';
import { HockeyBoard } from '../boards/HockeyBoard';
import { ReactionBoard } from '../boards/ReactionBoard';
import { TerritoryBoard } from '../boards/TerritoryBoard';
import { RpsPad } from '../boards/RpsPad';
import { TttBoard } from '../boards/TttBoard';
import { Seat } from '../engine/core';
import { matchWinner, playerInSeat, recordRound, seatOfPlayer } from '../engine/match';
import { firstToOf, PlayableId } from '../engine/registry';
import { MatchRecord } from '../store/history';
import type { Net } from '../net/local';
import { useSession } from '../net/session';
import { colors, fonts, Player, playerSwatch } from '../theme/tokens';
import { Seating } from './GamePage';

const boards: Record<PlayableId, ComponentType<BoardProps<any>>> = {
  ttt: TttBoard,
  c4: C4Board,
  dots: DotsBoard,
  territory: TerritoryBoard,
  checkers: CheckersBoard,
  chess: ChessBoard,
  ship: BattleshipBoard,
  rps: RpsPad,
  pong: PongBoard,
  hockey: HockeyBoard,
  react: ReactionBoard,
  auction: AuctionBoard,
  light: LightBoard,
  monster: MonsterBoard,
  bomb: BombBoard,
};

/** How long a dropped rival gets before we call the connection lost (matches the joiner's own give-up time). */
const RIVAL_GRACE_MS = 30000;

export function Match({
  id,
  seating,
  names: localNames,
  net,
  onFinish,
  onQuit,
}: {
  id: PlayableId;
  /** Same device only; two phones each show their own side. */
  seating: Seating;
  names: [string, string];
  /** Present for a two phone match. */
  net?: Net;
  onFinish: (record: MatchRecord) => void;
  onQuit: () => void;
}) {
  const session = useSession(id, localNames, net);
  const { snap, me } = session;
  const { match, state, outcome, names } = snap;
  const Board = boards[snap.game];
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const faceToFace = me === null && seating === 'face';
  const [started] = useState(Date.now);

  const roundOver = outcome.status !== 'playing';
  const after = roundOver ? recordRound(match, outcome) : match;
  const firstTo = firstToOf(snap.game);
  const champ = matchWinner(after, firstTo);
  const playerOf = (seat: Seat): Player => playerInSeat(match, seat);
  // On two phones you are always at the bottom.
  const bottom: Player = me ?? 1;
  const top: Player = bottom === 1 ? 2 : 1;

  const rivalAway = me !== null && snap.away[top - 1];
  const [rivalGone, setRivalGone] = useState(false);
  useEffect(() => {
    if (!rivalAway) return;
    const t = setTimeout(() => setRivalGone(true), RIVAL_GRACE_MS);
    return () => {
      clearTimeout(t);
      setRivalGone(false);
    };
  }, [rivalAway]);

  useEffect(() => {
    if (snap.moves > 0) sfx('place');
  }, [snap.moves]);
  // Same phone: every round end is someone's win, so it cheers. Two phones: yours cheers, theirs groans.
  const endSound: Sfx | null =
    outcome.status === 'team' ? (outcome.won ? 'win' : 'boom')
    : outcome.status === 'draw' ? 'place'
    : outcome.status === 'win' ? (me === null || playerInSeat(match, outcome.winner) === me ? 'win' : 'lose')
    : null;
  useEffect(() => {
    if (endSound) sfx(endSound);
  }, [endSound, match.round]);

  const onMove = (seat: Seat, move: unknown) => {
    if (me !== null && playerOf(seat) !== me) return; // not your piece to move
    session.move(seat, move);
  };

  const next = () => {
    if (champ) {
      onFinish({ game: snap.game, p1: names[0], p2: names[1], winner: champ, wins: after.wins, draws: after.draws, moves: snap.moves, ms: Date.now() - started, at: Date.now() });
      return;
    }
    if (outcome.status === 'team') {
      onFinish({ game: snap.game, p1: names[0], p2: names[1], team: outcome.won, wins: [0, 0], moves: snap.moves, ms: Date.now() - started, at: Date.now() });
      return;
    }
    session.next();
  };

  const status = (p: Player): string => {
    if (outcome.status === 'draw') return 'Draw!';
    if (outcome.status === 'team') return outcome.won ? 'Defused!' : 'Boom!';
    if (outcome.status === 'win') return playerInSeat(match, outcome.winner) === p ? 'Round won!' : 'Round lost';
    if (session.rt) return 'Playing';
    const toMove = outcome.toMove.includes(seatOfPlayer(match, p));
    if (me !== null && p !== me) return toMove ? 'Thinking…' : 'Waiting…';
    return toMove ? 'Your turn!' : 'Waiting…';
  };

  // The one line that tells you something is wrong with the connection, most serious first.
  const problem =
    session.status === 'lost'
      ? 'Connection lost. Check you are both on the same WiFi.'
      : session.status === 'reconnecting'
        ? 'Reconnecting…'
        : rivalGone
          ? `${names[top - 1]} has not come back.`
          : rivalAway
            ? `${names[top - 1]} dropped. Waiting for them…`
            : null;
  const pill = session.status === 'connected' ? (net?.mode === 'online' ? 'online' : 'local') : 'reconnecting';

  const roundText =
    outcome.status === 'win'
      ? `${names[playerInSeat(match, outcome.winner) - 1]} takes round ${match.round}!`
      : outcome.status === 'draw'
        ? 'Draw. Replay the round!'
        : outcome.status === 'team'
          ? outcome.won ? 'You did it together!' : 'You both lose.'
        : firstTo === 1
          ? 'One game decides it'
          : `Round ${match.round} · first to ${firstTo}`;

  // iOS ignores live regions, so say the round result out loud.
  useEffect(() => {
    if (roundOver) AccessibilityInfo.announceForAccessibility(roundText);
  }, [roundOver, roundText]);

  // A real-time field is about 1.45 times taller than wide; leave room for the strips, banner and button on short phones.
  const boardSize = Math.min(width - 40, 360, session.rt ? (height - insets.top - insets.bottom - 330) / 1.45 : Infinity);

  return (
    <View style={{ flex: 1 }}>
      <View style={{ flex: 1 }}>
        <DotGround bg={colors.orangeTint} dot="rgba(217,122,0,0.14)" />
      </View>
      <View style={{ flex: 1 }}>
        <DotGround bg={colors.blueTint} dot="rgba(26,71,176,0.12)" />
      </View>

      <View style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, paddingTop: insets.top + 10, paddingBottom: insets.bottom + 10, paddingHorizontal: 16, justifyContent: 'space-between' }}>
        <Strip player={top} name={names[top - 1]} wins={after.wins[top - 1]} firstTo={firstTo} status={status(top)} flipped={faceToFace} />

        <View style={{ alignItems: 'center', gap: 14 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, alignSelf: 'stretch', justifyContent: 'center' }}>
            <View style={{ position: 'absolute', left: 0 }}>
              <IconButton icon="close" label="Quit match" onPress={onQuit} />
            </View>
            <View accessibilityLiveRegion="polite" style={{ backgroundColor: colors.ink, borderRadius: 999, paddingVertical: 7, paddingHorizontal: 14, maxWidth: boardSize - 130 }}>
              <Text numberOfLines={2} style={{ fontFamily: fonts.bodyHeavy, fontSize: 13, letterSpacing: 0.6, color: colors.white }}>
                {roundText.toUpperCase()}
              </Text>
            </View>
          </View>

          {me !== null && (
            <View style={{ alignItems: 'center', gap: 8 }}>
              <ConnectionPill state={pill} />
              {problem && (
                <Text accessibilityLiveRegion="assertive" style={{ fontFamily: fonts.bodyHeavy, fontSize: 15, color: colors.ink, textAlign: 'center', maxWidth: boardSize }}>
                  {problem}
                </Text>
              )}
            </View>
          )}

          <Board key={`${match.round}`} state={state} outcome={outcome} me={me} playerOf={playerOf} onMove={onMove} size={boardSize} names={names} faceToFace={faceToFace} rt={session.rt} />

          <View style={{ height: 62, width: boardSize, justifyContent: 'center' }}>
            {roundOver && (
              <Animated.View entering={rise}>
                <Button label={champ ? 'See who won!' : 'Next round'} variant={champ ? 'sunny' : 'plain'} onPress={next} />
              </Animated.View>
            )}
          </View>
        </View>

        <Strip player={bottom} name={names[bottom - 1]} wins={after.wins[bottom - 1]} firstTo={firstTo} status={status(bottom)} flipped={false} />
      </View>
    </View>
  );
}

/** A player's name, round-win pips and turn status. Face to face, Player 2's strip is upside down. */
function Strip({ player, name, wins, firstTo, status, flipped }: { player: Player; name: string; wins: number; firstTo: number; status: string; flipped: boolean }) {
  const active = status === 'Your turn!' || status === 'Playing';
  return (
    <View
      accessible
      accessibilityLabel={`${name}, ${wins} of ${firstTo} rounds. ${status}`}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 12, transform: flipped ? [{ rotate: '180deg' }] : [] }}
    >
      <Avatar player={player} name={name} size={46} />
      <View style={{ flex: 1, gap: 4 }}>
        <Text numberOfLines={1} style={{ fontFamily: fonts.displaySemi, fontSize: 20, color: colors.ink }}>
          {name}
        </Text>
        <View style={{ flexDirection: 'row', gap: 6 }}>
          {Array.from({ length: firstTo }, (_, i) => (
            <View key={i} style={{ width: 14, height: 14, borderRadius: player === 1 ? 7 : 4, borderWidth: 2.5, borderColor: colors.ink, backgroundColor: i < wins ? playerSwatch(player).fill : colors.white }} />
          ))}
        </View>
      </View>
      <View style={{ borderRadius: 999, paddingVertical: 8, paddingHorizontal: 14, borderWidth: 3, borderColor: colors.ink, backgroundColor: active ? playerSwatch(player).fill : colors.white }}>
        <Text style={{ fontFamily: fonts.bodyHeavy, fontSize: 14, color: active ? playerSwatch(player).text : colors.ink }}>{status}</Text>
      </View>
    </View>
  );
}
