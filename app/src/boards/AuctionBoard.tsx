import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Seat } from '../engine/core';
import { auction, AuctionState, AuctionView } from '../engine/games/auction';
import { Button, IconButton } from '../components/Button';
import { colors, fonts, Player, playerSwatch } from '../theme/tokens';
import { BoardFrame, BoardProps, Mark, tick } from './shared';

/**
 * Secret bids, built like the Rock Paper Scissors pad: on a shared phone a cover screen sits between bids,
 * and face to face the pad turns to whoever is bidding. On two phones `state` is already this player's view.
 */
export function AuctionBoard({ state, outcome: o, me, playerOf, onMove, size, names, faceToFace }: BoardProps<AuctionState | AuctionView>) {
  const [uncovered, setUncovered] = useState(false);
  const [bid, setBid] = useState(0);
  const seats: Seat[] = [1, 2];
  const mySeat = me === null ? null : seats.find((s) => playerOf(s) === me)!;
  // Public parts are the same in every view, so read them from whichever we have.
  const pub: AuctionView = mySeat === null ? auction.view(state as AuctionState, 1) : (state as AuctionView);
  const nameOf = (seat: Seat) => names[playerOf(seat) - 1];

  const header = (
    <>
      <View accessible style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'center' }} accessibilityLabel={`Lots in order: ${pub.lots.join(', ')} points`}>
        {pub.lots.map((v, i) => (
          <View
            key={i}
            style={{
              width: 32,
              height: 32,
              borderRadius: 10,
              borderWidth: 3,
              borderColor: colors.ink,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: i === pub.lot ? colors.sunnyTint : colors.white,
              opacity: i < pub.lot ? 0.35 : 1,
              transform: i === pub.lot ? [{ scale: 1.15 }] : [],
            }}
          >
            <Text maxFontSizeMultiplier={1.3} style={{ fontFamily: fonts.display, fontSize: 16, color: colors.ink }}>{v}</Text>
          </View>
        ))}
      </View>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {seats.map((seat) => {
          const p = playerOf(seat);
          return (
            <View key={seat} accessible style={{ flex: 1, padding: 10, borderRadius: 18, backgroundColor: p === 1 ? colors.blueTint : colors.orangeTint }}>
              <Text numberOfLines={1} style={{ fontFamily: fonts.bodyHeavy, fontSize: 14, color: colors.ink }}>
                {nameOf(seat)}
              </Text>
              <Text style={{ fontFamily: fonts.bodyBold, fontSize: 14, color: colors.muted }}>
                {pub.points[seat]} pts · {pub.coins[seat]} coins
              </Text>
            </View>
          );
        })}
      </View>
      {pub.last && (
        <Text accessibilityLiveRegion="polite" style={{ fontFamily: fonts.bodyBold, fontSize: 14, color: colors.muted, textAlign: 'center' }}>
          {`Last lot: ${nameOf(1)} bid ${pub.last.bids[1]}, ${nameOf(2)} bid ${pub.last.bids[2]}. `}
          {pub.last.winner ? `${nameOf(pub.last.winner)} takes it.` : 'Tie, nobody pays.'}
        </Text>
      )}
    </>
  );

  if (o.status !== 'playing') {
    return <BoardFrame style={{ width: size, padding: 18, gap: 12 }}>{header}</BoardFrame>;
  }

  const lotText = `Lot ${pub.lot + 1} of ${pub.lots.length}: ${pub.lots[pub.lot]} points`;

  if (mySeat !== null && !o.toMove.includes(mySeat)) {
    const rival = names[(me === 1 ? 2 : 1) - 1];
    return (
      <BoardFrame style={{ width: size, padding: 18, gap: 12 }}>
        {header}
        <Text style={{ fontFamily: fonts.display, fontSize: 24, color: colors.ink, textAlign: 'center' }}>You bid {pub.mine}</Text>
        <Text style={{ fontFamily: fonts.bodyBold, fontSize: 15, color: colors.muted, textAlign: 'center' }}>Waiting for {rival} to bid…</Text>
      </BoardFrame>
    );
  }

  // Shared phone: Player 1 bids first, then Player 2, whichever seats they hold this round.
  const seat = mySeat ?? [...o.toMove].sort((a, b) => playerOf(a) - playerOf(b))[0];
  const player: Player = playerOf(seat);
  const name = names[player - 1];
  const coins = pub.coins[seat];
  const flip = faceToFace && player === 2 ? [{ rotate: '180deg' }] : [];
  const rivalIn = mySeat === null ? auction.view(state as AuctionState, seat).rivalIn : pub.rivalIn;
  const step = (d: number) => setBid((b) => Math.max(0, Math.min(coins, b + d)));

  if (!uncovered && mySeat === null) {
    return (
      <BoardFrame style={{ width: size, padding: 18, gap: 12, transform: flip }}>
        {header}
        <Pressable
          onPress={() => {
            tick();
            setBid(0);
            setUncovered(true);
          }}
          accessibilityRole="button"
          accessibilityLabel={`${name}, your bid. Tap when only you can see the screen.`}
          style={{ alignItems: 'center', gap: 10, paddingVertical: 12 }}
        >
          <Mark player={player} size={40} />
          <Text style={{ fontFamily: fonts.display, fontSize: 26, color: colors.ink, textAlign: 'center' }}>{name}, your bid</Text>
          <Text style={{ fontFamily: fonts.bodyBold, fontSize: 15, color: colors.muted, textAlign: 'center' }}>
            {rivalIn ? 'Your rival has bid. ' : ''}Tap when only you can see.
          </Text>
        </Pressable>
      </BoardFrame>
    );
  }

  return (
    <BoardFrame style={{ width: size, padding: 18, gap: 12, transform: flip }}>
      {header}
      <Text style={{ fontFamily: fonts.displaySemi, fontSize: 20, color: colors.ink, textAlign: 'center' }}>{lotText}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 18 }}>
        <IconButton icon="back" label="Bid one less" onPress={() => step(-1)} disabled={bid === 0} />
        <Text accessibilityLiveRegion="polite" accessibilityLabel={`Bid ${bid} of ${coins} coins`} style={{ fontFamily: fonts.display, fontSize: 44, color: playerSwatch(player).lip, minWidth: 70, textAlign: 'center' }}>
          {bid}
        </Text>
        <View style={{ transform: [{ scaleX: -1 }] }}>
          <IconButton icon="back" label="Bid one more" onPress={() => step(1)} disabled={bid === coins} />
        </View>
      </View>
      <Button
        label={`Bid ${bid} of ${coins}`}
        onPress={() => {
          setUncovered(false);
          onMove(seat, bid);
          setBid(0);
        }}
      />
    </BoardFrame>
  );
}
