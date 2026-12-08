import { useState } from 'react';
import { Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DotGround } from '../components/Backdrops';
import { Button } from '../components/Button';
import { GameLogo, games } from '../components/GameLogo';
import { RivalryCard } from '../components/RivalryCard';
import { tick } from '../boards/shared';
import { PlayableId, playableIds } from '../engine/registry';
import { History, rivalry } from '../store/history';
import { colors, fonts, radii } from '../theme/tokens';

export function Home({
  history,
  onOpen,
  onRename,
  onNight,
  onStats,
}: {
  history: History;
  onOpen: (id: PlayableId) => void;
  onRename: (names: [string, string]) => void;
  onNight: () => void;
  onStats: () => void;
}) {
  const insets = useSafeAreaInsets();
  const [p1, p2] = history.names;
  const r = rivalry(history, p1, p2);
  const [editing, setEditing] = useState(false);

  return (
    <View style={{ flex: 1 }}>
      <DotGround bg={colors.cream} dot="rgba(31,26,61,0.07)" />
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 20, paddingBottom: insets.bottom + 32, paddingHorizontal: 20, gap: 22, maxWidth: 520, width: '100%', alignSelf: 'center' }}>
        <Text accessibilityRole="header" style={{ fontFamily: fonts.display, fontSize: 30, color: colors.ink }}>
          Game on!
        </Text>
        <RivalryCard p1={p1} p2={p2} score={r.score} streak={r.streak ?? undefined} onPress={() => setEditing(true)} />
        <Text style={{ fontFamily: fonts.bodyBold, fontSize: 13, color: colors.muted, marginTop: -14, textAlign: 'center' }}>Tap the card to change names</Text>
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Button label="Game Night" variant="sunny" onPress={onNight} />
          </View>
          <View style={{ flex: 1 }}>
            <Button label="Stats" variant="plain" onPress={onStats} />
          </View>
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 18 }}>
          {playableIds.map((id) => (
            <Pressable
              key={id}
              onPress={() => {
                tick();
                onOpen(id);
              }}
              accessibilityRole="button"
              accessibilityLabel={games[id].name}
              style={({ pressed }) => ({ width: '48%', alignItems: 'center', transform: [{ scale: pressed ? 0.96 : 1 }] })}
            >
              <GameLogo game={id} size={160} />
            </Pressable>
          ))}
        </View>
      </ScrollView>
      {editing && <NamesSheet names={history.names} onClose={() => setEditing(false)} onSave={(n) => { onRename(n); setEditing(false); }} />}
    </View>
  );
}

const MAX_NAME = 12;

function NamesSheet({ names, onSave, onClose }: { names: [string, string]; onSave: (n: [string, string]) => void; onClose: () => void }) {
  const [a, setA] = useState(names[0]);
  const [b, setB] = useState(names[1]);
  const clean: [string, string] = [a.trim(), b.trim()];
  // Rivalries are tracked by name, so the two players need different, non-empty names.
  const error = !clean[0] || !clean[1] ? 'Both players need a name.' : clean[0].toLowerCase() === clean[1].toLowerCase() ? 'Pick two different names.' : null;
  const field = (value: string, set: (v: string) => void, label: string, tint: string) => (
    <View style={{ gap: 6 }}>
      <Text style={{ fontFamily: fonts.bodyHeavy, fontSize: 13, letterSpacing: 1.2, color: colors.muted }}>{label.toUpperCase()}</Text>
      <TextInput
        value={value}
        onChangeText={set}
        maxLength={MAX_NAME}
        autoCorrect={false}
        accessibilityLabel={label}
        style={{ height: 54, borderRadius: 16, borderWidth: 3, borderColor: colors.ink, backgroundColor: tint, paddingHorizontal: 16, fontFamily: fonts.bodyHeavy, fontSize: 18, color: colors.ink }}
      />
    </View>
  );
  return (
    <Modal transparent animationType="fade" onRequestClose={onClose}>
      <View accessibilityViewIsModal style={{ flex: 1, justifyContent: 'center', padding: 20 }}>
        <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(31,26,61,0.45)' }} />
        <View style={{ backgroundColor: colors.white, borderRadius: radii.card, borderWidth: 3, borderBottomWidth: 9, borderColor: colors.ink, padding: 22, gap: 16, maxWidth: 480, width: '100%', alignSelf: 'center' }}>
          <Text style={{ fontFamily: fonts.display, fontSize: 26, color: colors.ink }}>Who’s playing?</Text>
          {field(a, setA, 'Player 1', colors.blueTint)}
          {field(b, setB, 'Player 2', colors.orangeTint)}
          {error && <Text style={{ fontFamily: fonts.bodyBold, fontSize: 14, color: '#C2410C' }}>{error}</Text>}
          <Button label="Save" disabled={!!error} onPress={() => onSave(clean)} />
        </View>
      </View>
    </Modal>
  );
}
