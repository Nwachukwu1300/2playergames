import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DotGround } from '../components/Backdrops';
import { IconButton } from '../components/Button';
import { games } from '../components/GameLogo';
import { RivalryCard } from '../components/RivalryCard';
import { tick } from '../boards/shared';
import { playableIds } from '../engine/registry';
import { History, pairs, stats } from '../store/history';
import { colors, fonts, radii } from '../theme/tokens';

const key = (p: [string, string]) => p.map((n) => n.trim().toLowerCase()).join('\n');
const same = (x: [string, string], y: [string, string]) => key(x) === key(y);

export function Stats({ history, onBack }: { history: History; onBack: () => void }) {
  const insets = useSafeAreaInsets();
  // The current names first, then everyone else who has played.
  const options = [history.names, ...pairs(history).filter((p) => !same(p, history.names) && !same([p[1], p[0]], history.names))];
  const [pair, setPair] = useState(history.names);
  const [p1, p2] = pair;
  const s = stats(history, p1, p2);

  const stat = (value: string, label: string, dark = false) => (
    <View accessible accessibilityLabel={`${label}: ${value}`} style={{ flex: 1, backgroundColor: dark ? colors.ink : colors.white, borderRadius: 20, borderWidth: 3, borderColor: colors.ink, paddingVertical: 12, alignItems: 'center' }}>
      <Text style={{ fontFamily: fonts.display, fontSize: 24, color: dark ? '#FFD23F' : colors.ink }}>{value}</Text>
      <Text style={{ fontFamily: fonts.bodyHeavy, fontSize: 11, letterSpacing: 1, color: dark ? colors.white : colors.muted }}>{label}</Text>
    </View>
  );
  const heading = (t: string) => <Text style={{ fontFamily: fonts.bodyHeavy, fontSize: 14, letterSpacing: 1.5, color: colors.muted }}>{t}</Text>;
  const card = { backgroundColor: colors.white, borderRadius: 22, borderWidth: 3, borderColor: colors.ink, padding: 14, gap: 10 } as const;

  return (
    <View style={{ flex: 1 }}>
      <DotGround bg={colors.cream} dot="rgba(31,26,61,0.07)" />
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 12, paddingBottom: insets.bottom + 32, paddingHorizontal: 20, gap: 18, maxWidth: 520, width: '100%', alignSelf: 'center' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <IconButton icon="back" label="Back" onPress={onBack} />
          <Text accessibilityRole="header" style={{ fontFamily: fonts.display, fontSize: 30, color: colors.ink }}>
            Head to head
          </Text>
        </View>

        {options.length > 1 && (
          <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {options.map((p) => {
              const on = same(p, pair);
              return (
                <Pressable
                  key={p.join('\n')}
                  onPress={() => {
                    tick();
                    setPair(p);
                  }}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on, selected: on }}
                  style={{ borderRadius: radii.pill, borderWidth: 3, borderColor: colors.ink, backgroundColor: on ? colors.ink : colors.white, paddingVertical: 6, paddingHorizontal: 12 }}
                >
                  <Text style={{ fontFamily: fonts.bodyHeavy, fontSize: 14, color: on ? colors.white : colors.ink }}>{`${p[0]} vs ${p[1]}`}</Text>
                </Pressable>
              );
            })}
          </View>
        )}

        <RivalryCard p1={p1} p2={p2} score={s.overall.wins} streak={s.overall.streak ?? undefined} />

        {s.overall.played === 0 ? (
          <Text style={{ fontFamily: fonts.bodyBold, fontSize: 16, color: colors.muted, textAlign: 'center' }}>No matches yet. Play one and the stats show up here.</Text>
        ) : (
          <>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              {stat(String(s.overall.played), 'MATCHES')}
              {stat(String(s.overall.draws), 'ROUNDS DRAWN')}
              {stat(`${s.overall.best[0]} : ${s.overall.best[1]}`, 'BEST STREAK', true)}
            </View>

            {heading('GAME NIGHTS')}
            <View style={card}>
              <Text style={{ fontFamily: fonts.bodyHeavy, fontSize: 15, color: colors.ink }}>
                {s.nights.played === 0
                  ? 'No Game Nights finished yet.'
                  : `${p1} ${s.nights.wins[0]} : ${s.nights.wins[1]} ${p2}${s.nights.draws ? ` · ${s.nights.draws} tied` : ''}`}
              </Text>
            </View>

            {heading('BY GAME')}
            <View style={card}>
              {playableIds.flatMap((id) => {
                const l = s.games[id];
                if (!l) return [];
                return [
                  <View key={id} accessible accessibilityLabel={`${games[id].name}: ${p1} ${l.wins[0]}, ${p2} ${l.wins[1]}, best streaks ${l.best[0]} and ${l.best[1]}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontFamily: fonts.bodyHeavy, fontSize: 15, color: colors.ink }}>{games[id].name}</Text>
                      <Text style={{ fontFamily: fonts.bodySemi, fontSize: 12, color: colors.muted }}>
                        Best streak {l.best[0]} : {l.best[1]}{l.draws ? ` · ${l.draws} rounds drawn` : ''}
                      </Text>
                    </View>
                    <Text style={{ fontFamily: fonts.display, fontSize: 22, color: colors.ink }}>
                      {l.wins[0]} : {l.wins[1]}
                    </Text>
                  </View>,
                ];
              })}
            </View>
          </>
        )}
      </ScrollView>
    </View>
  );
}
