import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DotGround, Sunburst } from '../components/Backdrops';
import { Button, IconButton } from '../components/Button';
import { GameLogo, games } from '../components/GameLogo';
import { Avatar } from '../components/RivalryCard';
import { tick } from '../boards/shared';
import { faceToFaceOk, PlayableId, playableIds, teamGame } from '../engine/registry';
import { History, nightScore } from '../store/history';
import { colors, fonts, swatches } from '../theme/tokens';
import { Seating } from './GamePage';

/** A Game Night in progress: its start time (also its id in saved records), the games in play order, and which one is up. */
export type Night = { id: number; games: PlayableId[]; at: number };

/** Game Night is same device only; play face to face unless the game hides boards. */
export const nightSeating = (id: PlayableId): Seating => (faceToFaceOk(id) ? 'face' : 'pass');

export function GameNightSetup({ onBack, onStart }: { onBack: () => void; onStart: (games: PlayableId[]) => void }) {
  const insets = useSafeAreaInsets();
  const [picked, setPicked] = useState<PlayableId[]>([]);

  return (
    <View style={{ flex: 1 }}>
      <DotGround bg={colors.cream} dot="rgba(31,26,61,0.07)" />
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 12, paddingBottom: insets.bottom + 32, paddingHorizontal: 20, gap: 18, maxWidth: 520, width: '100%', alignSelf: 'center' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <IconButton icon="back" label="Back" onPress={onBack} />
          <Text accessibilityRole="header" style={{ fontFamily: fonts.display, fontSize: 30, color: colors.ink }}>
            Game Night
          </Text>
        </View>
        <Text style={{ fontFamily: fonts.bodyBold, fontSize: 16, lineHeight: 22, color: colors.ink }}>
          Tap games in the order you want to play them. Each match won is a point; most points wins the night.
        </Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 14 }}>
          {playableIds.filter((id) => !teamGame(id)).map((id) => {
            const n = picked.indexOf(id) + 1;
            return (
              <Pressable
                key={id}
                onPress={() => {
                  tick();
                  setPicked((p) => (n ? p.filter((g) => g !== id) : [...p, id]));
                }}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: n > 0 }}
                accessibilityLabel={n ? `${games[id].name}, game ${n}` : games[id].name}
                style={({ pressed }) => ({ width: '31%', alignItems: 'center', opacity: n ? 1 : 0.55, transform: [{ scale: pressed ? 0.96 : 1 }] })}
              >
                <GameLogo game={id} size={100} />
                {n > 0 && (
                  <View style={{ position: 'absolute', top: 0, right: 4, width: 32, height: 32, borderRadius: 16, borderWidth: 3, borderColor: colors.ink, backgroundColor: swatches.sunny.fill, alignItems: 'center', justifyContent: 'center' }}>
                    <Text maxFontSizeMultiplier={1.2} style={{ fontFamily: fonts.display, fontSize: 16, color: colors.ink }}>{n}</Text>
                  </View>
                )}
              </Pressable>
            );
          })}
        </View>
        <Button label={picked.length < 2 ? 'Pick at least 2 games' : `Start ${picked.length} game night!`} variant="sunny" disabled={picked.length < 2} onPress={() => onStart(picked)} />
      </ScrollView>
    </View>
  );
}

export function NightResult({ night, history, onHome }: { night: Night; history: History; onHome: () => void }) {
  const insets = useSafeAreaInsets();
  const records = history.matches.filter((m) => m.night?.id === night.id).sort((x, y) => x.at - y.at);
  const [p1, p2] = records[0] ? [records[0].p1, records[0].p2] : history.names;
  const { score, winner } = nightScore(records, p1);
  const title = winner ? `${winner === 1 ? p1 : p2} wins Game Night!` : 'Game Night is a tie!';

  return (
    <View style={{ flex: 1 }}>
      <Sunburst color={swatches.sunny.fill} rays="rgba(255,255,255,0.28)" cy={22} />
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'space-between', paddingTop: insets.top + 40, paddingBottom: insets.bottom + 24, paddingHorizontal: 20, gap: 24, maxWidth: 520, width: '100%', alignSelf: 'center' }}>
        <View style={{ alignItems: 'center', gap: 10 }}>
          {winner ? (
            <Avatar player={winner} name={winner === 1 ? p1 : p2} size={132} />
          ) : (
            <View style={{ flexDirection: 'row', gap: 16 }}>
              <Avatar player={1} name={p1} size={96} />
              <Avatar player={2} name={p2} size={96} />
            </View>
          )}
          <Text accessibilityRole="header" style={{ fontFamily: fonts.display, fontSize: 38, color: colors.ink, textAlign: 'center' }}>
            {title}
          </Text>
          <Text accessibilityLabel={`${p1} ${score[0]}, ${p2} ${score[1]}`} style={{ fontFamily: fonts.display, fontSize: 32, color: colors.ink }}>
            {score[0]} : {score[1]}
          </Text>
        </View>

        <View style={{ backgroundColor: colors.white, borderRadius: 22, borderWidth: 3, borderColor: colors.ink, padding: 14, gap: 10 }}>
          {records.map((m, i) => (
            <View key={m.at} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
              <Text style={{ flex: 1, fontFamily: fonts.bodyBold, fontSize: 15, color: colors.ink }}>
                {i + 1}. {games[m.game].name}
              </Text>
              <Text style={{ fontFamily: fonts.bodyHeavy, fontSize: 15, color: colors.ink }}>{m.winner === 1 ? m.p1 : m.p2}</Text>
            </View>
          ))}
        </View>

        <Button label="Back to games" onPress={onHome} />
      </ScrollView>
    </View>
  );
}
