import { ReactNode, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Seat } from '../engine/core';
import { battleship, BattleshipState, BattleshipView, CELLS, fleetCells, FLEET, ShipPlacement, shipCells, SIZE } from '../engine/games/battleship';
import { Button } from '../components/Button';
import { colors, fonts, Player, playerSwatch } from '../theme/tokens';
import { BoardFrame, BoardProps, Mark, tick } from './shared';

const SEA = '#DDF1FB';
const label = (i: number) => `${'ABCDEFGHIJ'[i % SIZE]}${Math.floor(i / SIZE) + 1}`;

/** A fleet laid out at random, for the Shuffle button. Math.random is fine here: the engine checks whatever is sent. */
function randomFleet(): ShipPlacement[] {
  for (;;) {
    const fleet = FLEET.map(() => ({ r: Math.floor(Math.random() * SIZE), c: Math.floor(Math.random() * SIZE), across: Math.random() < 0.5 }));
    if (fleetCells(fleet)) return fleet;
  }
}

function Grid({ size, cell, onPress, a11y }: { size: number; cell: (i: number) => ReactNode; onPress?: (i: number) => void; a11y?: (i: number) => string }) {
  const w = Math.floor((size - 4) / SIZE); // 4: the outline, which sits inside the box width
  return (
    <View style={{ width: w * SIZE + 4, flexDirection: 'row', flexWrap: 'wrap', borderRadius: 10, overflow: 'hidden', borderWidth: 2, borderColor: colors.ink, backgroundColor: SEA }}>
      {Array.from({ length: CELLS }, (_, i) => (
        <Pressable
          key={i}
          disabled={!onPress}
          onPress={() => onPress?.(i)}
          accessibilityRole={onPress ? 'button' : undefined}
          accessibilityLabel={a11y?.(i)}
          style={{ width: w, height: w, alignItems: 'center', justifyContent: 'center', borderColor: 'rgba(31,26,61,0.12)', borderRightWidth: 1, borderBottomWidth: 1 }}
        >
          {cell(i)}
        </Pressable>
      ))}
    </View>
  );
}

const shipBlock = (player: Player) => <View style={{ position: 'absolute', top: 1, left: 1, right: 1, bottom: 1, borderRadius: 4, backgroundColor: playerSwatch(player).fill, opacity: 0.85 }} />;
const miss = <View style={{ width: '28%', height: '28%', borderRadius: 99, backgroundColor: colors.ink, opacity: 0.4 }} />;
const hit = <Text allowFontScaling={false} style={{ fontFamily: fonts.display, fontSize: 14, color: colors.ink }}>✕</Text>;

/**
 * Hidden boards. On two phones `state` is already this player's view. On one shared phone a cover screen
 * comes before every placement and every turn, and the shooter sees the result before passing the phone.
 */
export function BattleshipBoard({ state, outcome, me, playerOf, onMove, size, names }: BoardProps<BattleshipState | BattleshipView>) {
  const [uncovered, setUncovered] = useState(false);
  // Shared phone: the shot just fired, shown until the shooter passes the phone.
  const [result, setResult] = useState<{ seat: Seat; cell: number } | null>(null);
  const [placed, setPlaced] = useState<ShipPlacement[]>([]);
  const [across, setAcross] = useState(true);
  const seats: Seat[] = [1, 2];
  const shared = me === null;
  const mySeat = shared ? null : seats.find((s) => playerOf(s) === me)!;
  const viewOf = (seat: Seat): BattleshipView => (shared ? battleship.view(state as BattleshipState, seat) : (state as BattleshipView));
  const over = outcome.status !== 'playing';

  // Whose screen this is: on two phones always mine; on a shared phone whoever must act (Player 1 places first).
  const toMove: Seat[] = outcome.status === 'playing' ? outcome.toMove : seats;
  const seat: Seat = result?.seat ?? mySeat ?? [...toMove].sort((a, b) => playerOf(a) - playerOf(b))[0];
  const player = playerOf(seat);
  const rivalName = names[(player === 1 ? 2 : 1) - 1];
  const v = viewOf(seat);
  const acting = !over && outcome.status === 'playing' && outcome.toMove.includes(seat);
  const text = (t: string, sizePx = 18) => <Text style={{ fontFamily: fonts.displaySemi, fontSize: sizePx, color: colors.ink, textAlign: 'center' }}>{t}</Text>;
  const small = Math.floor((size - 24) * 0.42);

  if (shared && !over && !uncovered && !result) {
    return (
      <BoardFrame style={{ width: size, padding: 20 }}>
        <Pressable
          onPress={() => {
            tick();
            setUncovered(true);
          }}
          accessibilityRole="button"
          accessibilityLabel={`${names[player - 1]}, your turn. Tap when only you can see the screen.`}
          style={{ alignItems: 'center', gap: 12, paddingVertical: 28 }}
        >
          <Mark player={player} size={44} />
          {text(`Pass to ${names[player - 1]}`, 28)}
          <Text style={{ fontFamily: fonts.bodyBold, fontSize: 15, color: colors.muted, textAlign: 'center' }}>{v.mine ? 'Your turn to fire. ' : 'Place your ships. '}Tap when only you can see.</Text>
        </Pressable>
      </BoardFrame>
    );
  }

  // My fleet is in but the rival is still placing theirs.
  if (v.mine && !v.rivalReady && !over) {
    return <BoardFrame style={{ width: size, padding: 24, alignItems: 'center' }}>{text(`Waiting for ${rivalName} to place their ships…`)}</BoardFrame>;
  }

  // Placing ships.
  if (!v.mine && !over) {
    const cells = placed.map((p, i) => shipCells(p, FLEET[i])!);
    const taken = new Set(cells.flat());
    const next = FLEET[placed.length];
    return (
      <BoardFrame style={{ width: size, padding: 12, gap: 10, alignItems: 'center' }}>
        {text(next ? `Place your ${next}-long ship` : 'Fleet ready!')}
        <Grid
          size={size - 24}
          cell={(i) => (taken.has(i) ? shipBlock(player) : null)}
          a11y={(i) => `${label(i)}${taken.has(i) ? ', ship' : ''}`}
          onPress={
            next
              ? (i) => {
                  const p = { r: Math.floor(i / SIZE), c: i % SIZE, across };
                  const ship = shipCells(p, next);
                  if (!ship || ship.some((x) => taken.has(x))) return;
                  tick();
                  setPlaced([...placed, p]);
                }
              : undefined
          }
        />
        <View style={{ flexDirection: 'row', gap: 8, alignSelf: 'stretch' }}>
          <View style={{ flex: 1 }}>
            <Button label={across ? 'Across' : 'Down'} variant="plain" onPress={() => setAcross(!across)} />
          </View>
          <View style={{ flex: 1 }}>
            <Button label="Shuffle" variant="plain" onPress={() => setPlaced(randomFleet())} />
          </View>
          <View style={{ flex: 1 }}>
            <Button label="Undo" variant="plain" disabled={placed.length === 0} onPress={() => setPlaced(placed.slice(0, -1))} />
          </View>
        </View>
        <View style={{ alignSelf: 'stretch' }}>
          <Button
            label="Ready"
            variant="sunny"
            disabled={placed.length < FLEET.length}
            onPress={() => {
              onMove(seat, { fleet: placed });
              setPlaced([]);
              setUncovered(false);
            }}
          />
        </View>
      </BoardFrame>
    );
  }

  // Firing. My shots on the big grid; my own fleet small underneath.
  const shots = new Map(v.myShots.map((s) => [s.cell, s.hit]));
  const sunk = new Set(v.sunk.flat());
  const rivalShips = new Set((v.rival ?? []).flat());
  const atMe = new Set(v.atMe);
  const mine = new Set((v.mine ?? []).flat());
  const canFire = acting && !result;
  const last = v.myShots[v.myShots.length - 1];
  const shotText = (cell: number) => `${label(cell)}: ${sunk.has(cell) ? 'Sunk!' : shots.get(cell) ? 'Hit!' : 'Miss'}`;
  const status = over
    ? outcome.status === 'win' && playerOf(outcome.winner) === player
      ? 'You sank the whole fleet!'
      : `${rivalName} wins. Their fleet:`
    : result
      ? shotText(result.cell)
      : canFire
        ? `Fire at ${rivalName}’s fleet`
        : `${rivalName} is aiming…`;

  return (
    <BoardFrame style={{ width: size, padding: 12, gap: 10, alignItems: 'center' }}>
      {text(status)}
      <Grid
        size={size - 24}
        cell={(i) => (
          <>
            {(sunk.has(i) || (rivalShips.has(i) && !shots.has(i))) && shipBlock(player === 1 ? 2 : 1)}
            {shots.has(i) ? (shots.get(i) ? hit : miss) : null}
          </>
        )}
        a11y={(i) => `${label(i)}: ${shots.has(i) ? (sunk.has(i) ? 'sunk' : shots.get(i) ? 'hit' : 'miss') : 'not fired at'}`}
        onPress={
          canFire
            ? (i) => {
                if (shots.has(i)) return;
                tick();
                onMove(seat, { shot: i });
                if (shared) setResult({ seat, cell: i });
              }
            : undefined
        }
      />
      <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center', alignSelf: 'stretch' }}>
        <Grid size={small} a11y={(i) => `Your ${label(i)}${mine.has(i) ? ', ship' : ''}${atMe.has(i) ? (mine.has(i) ? ', hit' : ', miss') : ''}`} cell={(i) => (
          <>
            {mine.has(i) && shipBlock(player)}
            {atMe.has(i) ? (mine.has(i) ? hit : miss) : null}
          </>
        )} />
        <View style={{ flex: 1, gap: 8 }}>
          <Text style={{ fontFamily: fonts.bodyBold, fontSize: 13, color: colors.muted }}>Your fleet</Text>
          {!shared && last && !over && <Text style={{ fontFamily: fonts.display, fontSize: 20, color: colors.ink }}>{shotText(last.cell)}</Text>}
          {result && !over && (
            <Button
              label={`Pass to ${rivalName}`}
              variant="sunny"
              onPress={() => {
                setResult(null);
                setUncovered(false);
              }}
            />
          )}
        </View>
      </View>
    </BoardFrame>
  );
}
