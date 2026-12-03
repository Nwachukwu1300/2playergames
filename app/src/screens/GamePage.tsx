import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Sunburst } from '../components/Backdrops';
import { Button, IconButton } from '../components/Button';
import { GameLogo, games } from '../components/GameLogo';
import { ModePicker, PlayMode } from '../components/ModePicker';
import { tick } from '../boards/shared';
import { faceToFaceOk, passOk, playable, PlayableId } from '../engine/registry';
import { History, rivalry } from '../store/history';
import { colors, fonts } from '../theme/tokens';

export type Seating = 'face' | 'pass';

const seatings: { id: Seating; label: string; hint: string }[] = [
  { id: 'face', label: 'Face to face', hint: 'Phone flat between you' },
  { id: 'pass', label: 'Pass and play', hint: 'Hand it back and forth' },
];

export function GamePage({
  id,
  history,
  onBack,
  onStart,
  onLobby,
}: {
  id: PlayableId;
  history: History;
  onBack: () => void;
  onStart: (seating: Seating) => void;
  onLobby: (role: 'host' | 'join', mode: 'local' | 'online') => void;
}) {
  const insets = useSafeAreaInsets();
  const [mode, setMode] = useState<PlayMode>('same');
  const [seating, setSeating] = useState<Seating>(faceToFaceOk(id) ? 'face' : 'pass');
  const [p1, p2] = history.names;
  const h2h = rivalry(history, p1, p2, id).score;
  const logo = games[id];

  return (
    <View style={{ flex: 1, backgroundColor: colors.cream }}>
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 28 }}>
        <View style={{ height: 300 + insets.top, borderBottomLeftRadius: 36, borderBottomRightRadius: 36, overflow: 'hidden', borderBottomWidth: 3, borderColor: colors.ink }}>
          <Sunburst color={logo.base} cy={60} />
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 18 }}>
            <GameLogo game={id} size={190} />
          </View>
          {/* After the logo, so it sits on top: the logo's full-width box would otherwise swallow the tap. */}
          <View style={{ position: 'absolute', top: insets.top + 12, left: 16 }}>
            <IconButton icon="back" label="Back to games" onPress={onBack} />
          </View>
        </View>

        <View style={{ paddingHorizontal: 20, paddingTop: 20, gap: 18, maxWidth: 520, width: '100%', alignSelf: 'center' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            <Text style={{ flex: 1, fontFamily: fonts.bodyBold, fontSize: 16, lineHeight: 22, color: colors.ink }}>{playable[id].rules}</Text>
            <View accessible accessibilityLabel={`${p1} ${h2h[0]}, ${p2} ${h2h[1]} at ${logo.name}`} style={{ backgroundColor: colors.white, borderRadius: 16, borderWidth: 3, borderColor: colors.ink, paddingVertical: 6, paddingHorizontal: 12, alignItems: 'center' }}>
              <Text style={{ fontFamily: fonts.display, fontSize: 20, color: colors.ink }}>
                {h2h[0]} : {h2h[1]}
              </Text>
              <Text numberOfLines={1} style={{ fontFamily: fonts.bodyHeavy, fontSize: 11, letterSpacing: 0.8, color: colors.muted, maxWidth: 120 }}>
                {`${p1} VS ${p2}`.toUpperCase()}
              </Text>
            </View>
          </View>

          <Text style={{ fontFamily: fonts.bodyHeavy, fontSize: 14, letterSpacing: 1.5, color: colors.muted }}>HOW TO PLAY</Text>
          <ModePicker value={mode} onChange={setMode} available={['same', 'local', 'online']} />

          {mode !== 'same' && (
            <View style={{ gap: 12 }}>
              <Button label={mode === 'online' ? 'Host online room' : 'Host a room'} variant="sunny" onPress={() => onLobby('host', mode)} />
              <Button label={mode === 'online' ? 'Join online room' : 'Join a room'} variant="plain" onPress={() => onLobby('join', mode)} />
            </View>
          )}

          {mode === 'same' && (
          <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', gap: 10 }}>
            {seatings.filter((s) => (s.id === 'pass' ? passOk(id) : faceToFaceOk(id))).map((s) => {
              const on = s.id === seating;
              return (
                <Pressable
                  key={s.id}
                  onPress={() => {
                    tick();
                    setSeating(s.id);
                  }}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on, selected: on }}
                  accessibilityLabel={`${s.label}. ${s.hint}`}
                  style={{ flex: 1, borderRadius: 18, borderWidth: 3, borderColor: colors.ink, backgroundColor: on ? colors.ink : colors.white, paddingVertical: 10, paddingHorizontal: 12 }}
                >
                  <Text style={{ fontFamily: fonts.displaySemi, fontSize: 17, color: on ? colors.white : colors.ink }}>{s.label}</Text>
                  <Text style={{ fontFamily: fonts.bodySemi, fontSize: 12, color: on ? 'rgba(255,255,255,0.8)' : colors.muted }}>{s.hint}</Text>
                </Pressable>
              );
            })}
          </View>
          )}

          {mode === 'same' && <Button label="Start match!" variant="sunny" onPress={() => onStart(seating)} />}
        </View>
      </ScrollView>
    </View>
  );
}
