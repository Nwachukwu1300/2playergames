import { ComponentType, useRef, useState } from 'react';
import { Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DotGround } from '../components/Backdrops';
import { Button, IconButton } from '../components/Button';
import { Avatar } from '../components/RivalryCard';
import { BoardProps } from '../boards/shared';
import { C4Board } from '../boards/C4Board';
import { DotsBoard } from '../boards/DotsBoard';
import { RpsPad } from '../boards/RpsPad';
import { TttBoard } from '../boards/TttBoard';
import { Game, Outcome, play, Seat } from '../engine/core';
import { FIRST_TO, matchWinner, MatchScore, newMatch, playerInSeat, recordRound, seatOfPlayer } from '../engine/match';
import { playable, PlayableId } from '../engine/registry';
import { MatchRecord } from '../store/history';
import { colors, fonts, Player, playerSwatch } from '../theme/tokens';
import { Seating } from './GamePage';

const boards: Record<PlayableId, ComponentType<BoardProps<any>>> = {
  ttt: TttBoard,
  c4: C4Board,
  dots: DotsBoard,
  rps: RpsPad,
};

export function Match({
  id,
  seating,
  names,
  onFinish,
  onQuit,
}: {
  id: PlayableId;
  seating: Seating;
  names: [string, string];
  onFinish: (record: MatchRecord) => void;
  onQuit: () => void;
}) {
  // The registry pairs each game with its own state type; the screen only passes state back to that same game.
  const game = playable[id].game as Game<any, any, any>;
  const Board = boards[id];
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const faceToFace = seating === 'face';

  const [match, setMatch] = useState<MatchScore>(newMatch);
  const [state, setState] = useState<unknown>(() => game.setup());
  const moves = useRef(0);
  const started = useRef(Date.now());

  const outcome: Outcome = game.outcome(state);
  const roundOver = outcome.status !== 'playing';
  const after = roundOver ? recordRound(match, outcome) : match;
  const champ = matchWinner(after);
  const playerOf = (seat: Seat): Player => playerInSeat(match, seat);

  const onMove = (seat: Seat, move: unknown) => {
    const r = play(game, state, seat, move);
    if (!r.ok) return; // the board only offers legal moves; a stale double tap just does nothing
    moves.current++;
    setState(r.state);
  };

  const next = () => {
    if (champ) {
      onFinish({ game: id, p1: names[0], p2: names[1], winner: champ, wins: after.wins, moves: moves.current, ms: Date.now() - started.current, at: Date.now() });
      return;
    }
    setMatch(after);
    setState(game.setup());
  };

  const status = (p: Player): string => {
    if (outcome.status === 'draw') return 'Draw!';
    if (outcome.status === 'win') return playerInSeat(match, outcome.winner) === p ? 'Round won!' : 'Round lost';
    return outcome.toMove.includes(seatOfPlayer(match, p)) ? 'Your turn!' : 'Waiting…';
  };

  const roundText =
    outcome.status === 'win'
      ? `${names[playerInSeat(match, outcome.winner) - 1]} takes round ${match.round}!`
      : outcome.status === 'draw'
        ? 'Draw. Replay the round!'
        : `Round ${match.round} · first to ${FIRST_TO}`;

  const boardSize = Math.min(width - 40, 360);

  return (
    <View style={{ flex: 1 }}>
      <View style={{ flex: 1 }}>
        <DotGround bg={colors.orangeTint} dot="rgba(217,122,0,0.14)" />
      </View>
      <View style={{ flex: 1 }}>
        <DotGround bg={colors.blueTint} dot="rgba(26,71,176,0.12)" />
      </View>

      <View style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, paddingTop: insets.top + 10, paddingBottom: insets.bottom + 10, paddingHorizontal: 16, justifyContent: 'space-between' }}>
        <Strip player={2} name={names[1]} wins={after.wins[1]} status={status(2)} flipped={faceToFace} />

        <View style={{ alignItems: 'center', gap: 14 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, alignSelf: 'stretch', justifyContent: 'center' }}>
            <View style={{ position: 'absolute', left: 0 }}>
              <IconButton icon="close" label="Quit match" onPress={onQuit} />
            </View>
            <View accessibilityLiveRegion="polite" style={{ backgroundColor: colors.ink, borderRadius: 999, paddingVertical: 7, paddingHorizontal: 14, maxWidth: boardSize - 130 }}>
              <Text numberOfLines={1} style={{ fontFamily: fonts.bodyHeavy, fontSize: 13, letterSpacing: 0.6, color: colors.white }}>
                {roundText.toUpperCase()}
              </Text>
            </View>
          </View>

          <Board key={`${match.round}`} state={state} playerOf={playerOf} onMove={onMove} size={boardSize} names={names} faceToFace={faceToFace} />

          <View style={{ height: 62, width: boardSize, justifyContent: 'center' }}>
            {roundOver && <Button label={champ ? 'See who won!' : 'Next round'} variant={champ ? 'sunny' : 'plain'} onPress={next} />}
          </View>
        </View>

        <Strip player={1} name={names[0]} wins={after.wins[0]} status={status(1)} flipped={false} />
      </View>
    </View>
  );
}

/** A player's name, round-win pips and turn status. Face to face, Player 2's strip is upside down. */
function Strip({ player, name, wins, status, flipped }: { player: Player; name: string; wins: number; status: string; flipped: boolean }) {
  const active = status === 'Your turn!';
  return (
    <View
      accessible
      accessibilityLabel={`${name}, ${wins} of ${FIRST_TO} rounds. ${status}`}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 12, transform: flipped ? [{ rotate: '180deg' }] : [] }}
    >
      <Avatar player={player} name={name} size={46} />
      <View style={{ flex: 1, gap: 4 }}>
        <Text numberOfLines={1} style={{ fontFamily: fonts.displaySemi, fontSize: 20, color: colors.ink }}>
          {name}
        </Text>
        <View style={{ flexDirection: 'row', gap: 6 }}>
          {Array.from({ length: FIRST_TO }, (_, i) => (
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
