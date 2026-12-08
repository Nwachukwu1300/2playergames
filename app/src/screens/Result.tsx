import { useEffect } from 'react';
import { AccessibilityInfo, ScrollView, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { rise } from '../theme/motion';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Sunburst } from '../components/Backdrops';
import { Button } from '../components/Button';
import { games } from '../components/GameLogo';
import { Avatar } from '../components/RivalryCard';
import { History, MatchRecord, nightScore, rivalry, teamRecord } from '../store/history';
import type { Night } from './GameNight';
import { colors, fonts, swatches } from '../theme/tokens';

/** Confetti shapes copied from the result board: positions in % of the hero, size, colour, turn. */
const confetti = [
  { l: 12, t: 10, w: 16, h: 16, r: 8, c: swatches.bubblegum.fill, rot: 0 },
  { l: 80, t: 8, w: 20, h: 20, r: 5, c: swatches.p1.fill, rot: 20 },
  { l: 22, t: 34, w: 12, h: 28, r: 6, c: colors.white, rot: -30 },
  { l: 84, t: 36, w: 12, h: 28, r: 6, c: swatches.mint.fill, rot: 35 },
  { l: 6, t: 58, w: 14, h: 14, r: 3, c: swatches.p2.fill, rot: 45 },
];

const clock = (ms: number) => {
  const s = Math.round(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

export function Result({
  record,
  history,
  night,
  onRematch,
  onHome,
}: {
  record: MatchRecord;
  history: History;
  /** Set during a Game Night: Rematch becomes the next game, or the night's results after the last one. */
  night?: Night;
  onRematch: () => void;
  onHome: () => void;
}) {
  const insets = useSafeAreaInsets();
  useEffect(() => {
    AccessibilityInfo.announceForAccessibility(
      record.team !== undefined ? (record.team ? 'You did it together!' : 'Boom! You both lose.') : `${record.winner === 1 ? record.p1 : record.p2} takes it!`,
    );
  }, [record]);
  const stat = (value: string, label: string, dark = false) => (
    <View accessible accessibilityLabel={`${label}: ${value}`} style={{ flex: 1, backgroundColor: dark ? colors.ink : colors.white, borderRadius: 20, borderWidth: 3, borderColor: colors.ink, paddingVertical: 12, alignItems: 'center' }}>
      <Text style={{ fontFamily: fonts.display, fontSize: 26, color: dark ? '#FFD23F' : colors.ink }}>{value}</Text>
      <Text style={{ fontFamily: fonts.bodyHeavy, fontSize: 12, letterSpacing: 1, color: dark ? colors.white : colors.muted }}>{label}</Text>
    </View>
  );
  if (record.team !== undefined) {
    const [won, played] = teamRecord(history, record.p1, record.p2, record.game);
    return (
      <Animated.View entering={rise} style={{ flex: 1 }}>
        <Sunburst color={record.team ? swatches.sunny.fill : colors.ink} rays="rgba(255,255,255,0.28)" cy={26} />
        <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'space-between', paddingTop: insets.top + 40, paddingBottom: insets.bottom + 24, paddingHorizontal: 20, gap: 24, maxWidth: 520, width: '100%', alignSelf: 'center' }}>
          <View style={{ alignItems: 'center', gap: 10 }}>
            <Text accessibilityRole="header" style={{ fontFamily: fonts.display, fontSize: 42, color: record.team ? colors.ink : colors.white, textAlign: 'center' }}>
              {record.team ? 'You did it!' : 'Boom!'}
            </Text>
            <Text style={{ fontFamily: fonts.bodyBold, fontSize: 16, color: record.team ? colors.ink : colors.white, textAlign: 'center' }}>
              {games[record.game].name} · {record.p1} and {record.p2} {record.team ? 'win together' : 'lose together'}
            </Text>
          </View>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {stat(clock(record.ms), 'TIME')}
            {stat(`${won} of ${played}`, 'WON TOGETHER', true)}
          </View>
          <View style={{ gap: 14 }}>
            <Button label="Try again!" onPress={onRematch} />
            <Button label="Pick another game" variant="plain" onPress={onHome} />
          </View>
        </ScrollView>
      </Animated.View>
    );
  }
  const winnerName = record.winner === 1 ? record.p1 : record.p2;
  const r = rivalry(history, record.p1, record.p2);
  const streak = r.streak?.player === record.winner ? r.streak.count : 1;
  const total = r.score[0] + r.score[1];
  const share = total ? r.score[0] / total : 0.5;
  const [hi, lo] = [Math.max(...record.wins), Math.min(...record.wins)];
  const tally = night && nightScore(history.matches.filter((m) => m.night?.id === night.id), record.p1).score;
  const nextGame = night?.games[night.at + 1];


  return (
    <Animated.View entering={rise} style={{ flex: 1 }}>
      <Sunburst color={swatches.sunny.fill} rays="rgba(255,255,255,0.28)" cy={26} />
      {confetti.map((c, i) => (
        <View key={i} pointerEvents="none" style={{ position: 'absolute', left: `${c.l}%`, top: `${c.t}%`, width: c.w, height: c.h, borderRadius: c.r, backgroundColor: c.c, borderWidth: 2.5, borderColor: colors.ink, transform: [{ rotate: `${c.rot}deg` }] }} />
      ))}
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'space-between', paddingTop: insets.top + 40, paddingBottom: insets.bottom + 24, paddingHorizontal: 20, gap: 24, maxWidth: 520, width: '100%', alignSelf: 'center' }}>
        <View style={{ alignItems: 'center', gap: 10 }}>
          <Avatar player={record.winner} name={winnerName} size={132} />
          <Text accessibilityRole="header" style={{ fontFamily: fonts.display, fontSize: 42, color: colors.ink, textAlign: 'center' }}>
            {winnerName} takes it!
          </Text>
          <Text style={{ fontFamily: fonts.bodyBold, fontSize: 16, color: colors.ink }}>
            {games[record.game].name} · won {hi} rounds to {lo}
          </Text>
        </View>

        <View style={{ gap: 14 }}>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {record.moves > 0 && stat(String(record.moves), 'MOVES')}
            {stat(clock(record.ms), 'TIME')}
            {stat(String(streak), 'WIN STREAK', true)}
          </View>
          {night && tally && (
            <Text style={{ fontFamily: fonts.bodyHeavy, fontSize: 15, color: colors.ink, textAlign: 'center' }}>
              Game Night · game {night.at + 1} of {night.games.length} · {record.p1} {tally[0]} : {tally[1]} {record.p2}
            </Text>
          )}
          <View style={{ backgroundColor: colors.white, borderRadius: 22, borderWidth: 3, borderColor: colors.ink, padding: 14, gap: 10 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text style={{ fontFamily: fonts.bodyHeavy, fontSize: 14, color: colors.ink }}>
                {record.p1} {r.score[0]}
              </Text>
              <Text style={{ fontFamily: fonts.bodyBold, fontSize: 14, color: colors.muted }}>All time</Text>
              <Text style={{ fontFamily: fonts.bodyHeavy, fontSize: 14, color: colors.ink }}>
                {record.p2} {r.score[1]}
              </Text>
            </View>
            <View accessible accessibilityLabel={`All time: ${record.p1} ${r.score[0]}, ${record.p2} ${r.score[1]}`} style={{ height: 16, borderRadius: 8, borderWidth: 2.5, borderColor: colors.ink, flexDirection: 'row', overflow: 'hidden', backgroundColor: swatches.p2.fill }}>
              <View style={{ width: `${share * 100}%`, backgroundColor: swatches.p1.fill }} />
            </View>
          </View>
        </View>

        <View style={{ gap: 14 }}>
          <Button label={!night ? 'Rematch!' : nextGame ? `Next: ${games[nextGame].name}` : 'Night results'} onPress={onRematch} />
          <Button label={night ? 'End Game Night' : 'Pick another game'} variant="plain" onPress={onHome} />
        </View>
      </ScrollView>
    </Animated.View>
  );
}
