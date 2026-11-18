import { ReactNode, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { Button, IconButton } from '../components/Button';
import { ConnectionPill } from '../components/ConnectionPill';
import { GameLogo, GameId, games } from '../components/GameLogo';
import { ModePicker, PlayMode } from '../components/ModePicker';
import { PlayerBadge } from '../components/PlayerBadge';
import { RivalryCard } from '../components/RivalryCard';
import { TurnBanner } from '../components/TurnBanner';
import { colors, fonts, radii, type } from '../theme/tokens';

const states = ['Normal', 'Pressed', 'Disabled'] as const;
type State = (typeof states)[number];

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View
      style={{
        backgroundColor: colors.white,
        borderRadius: radii.card,
        padding: 20,
        gap: 16,
        // Flat cream drop, same as the moodboard cards.
        borderBottomWidth: 6,
        borderBottomColor: colors.line,
      }}
    >
      <Text style={{ fontFamily: fonts.bodyHeavy, fontSize: 14, letterSpacing: 1.5, textTransform: 'uppercase', color: colors.muted }}>
        {title}
      </Text>
      {children}
    </View>
  );
}

/** One row per state, so every component shows Normal, Pressed and Disabled. */
function States({ render }: { render: (s: State) => ReactNode }) {
  return (
    <View style={{ gap: 14 }}>
      {states.map((s) => (
        <View key={s} style={{ gap: 6 }}>
          <Text style={{ fontFamily: fonts.bodyBold, fontSize: type.small, color: colors.muted }}>{s}</Text>
          {render(s)}
        </View>
      ))}
    </View>
  );
}

const flags = (s: State) => ({ forcePressed: s === 'Pressed', disabled: s === 'Disabled' });

export function ComponentShowcase() {
  const [mode, setMode] = useState<PlayMode>('same');
  const [taps, setTaps] = useState(0);
  const tap = () => setTaps((n) => n + 1);

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.cream }} contentContainerStyle={{ padding: 16, paddingTop: 64, gap: 20, maxWidth: 520, width: '100%', alignSelf: 'center' }}>
      <View style={{ gap: 4 }}>
        <Text style={{ fontFamily: fonts.display, fontSize: 40, color: colors.ink }}>Components</Text>
        <Text style={{ fontFamily: fonts.body, fontSize: type.body, color: colors.muted }}>
          Every piece in its normal, pressed and disabled state. Tap the live ones. Taps: {taps}
        </Text>
      </View>

      <Card title="Buttons">
        {(['primary', 'sunny', 'plain'] as const).map((v) => (
          <States
            key={v}
            render={(s) => (
              <Button
                variant={v}
                label={v === 'primary' ? 'Start match!' : v === 'sunny' ? 'Rematch!' : 'Pick another game'}
                onPress={tap}
                {...flags(s)}
              />
            )}
          />
        ))}
        <States
          render={(s) => (
            <View style={{ flexDirection: 'row', gap: 12 }}>
              {(['pause', 'help', 'close'] as const).map((i) => (
                <IconButton key={i} icon={i} label={i} onPress={tap} {...flags(s)} />
              ))}
            </View>
          )}
        />
      </Card>

      <Card title="Player badges">
        <Text style={{ fontFamily: fonts.body, fontSize: type.small, color: colors.muted }}>
          Circle for Player 1, square for Player 2. Shape backs up colour. Badges are not pressable, so there is no pressed state.
        </Text>
        {(['Normal', 'Disabled'] as const).map((s) => (
          <View key={s} style={{ gap: 6 }}>
            <Text style={{ fontFamily: fonts.bodyBold, fontSize: type.small, color: colors.muted }}>{s}</Text>
            <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}>
              <PlayerBadge player={1} name="Ada" disabled={s === 'Disabled'} />
              <PlayerBadge player={2} name="Kofi" disabled={s === 'Disabled'} />
            </View>
          </View>
        ))}
      </Card>

      <Card title="Turn banner">
        <States render={(s) => <TurnBanner player={1} name="Ada" onPress={tap} {...flags(s)} />} />
        <TurnBanner player={2} name="Kofi" />
      </Card>

      <Card title="How to play (live)">
        <ModePicker value={mode} onChange={setMode} />
      </Card>
      <Card title="How to play states">
        <States
          render={(s) => <ModePicker value="local" forcePressed={s === 'Pressed' ? 'online' : undefined} disabled={s === 'Disabled'} />}
        />
      </Card>

      <Card title="Rivalry card">
        <States render={(s) => <RivalryCard p1="Ada" p2="Kofi" score={[7, 4]} streak={{ player: 1, count: 3 }} onPress={tap} {...flags(s)} />} />
      </Card>

      <Card title="Connection status">
        {(['Normal', 'Disabled'] as const).map((s) => (
          <View key={s} style={{ gap: 8 }}>
            <Text style={{ fontFamily: fonts.bodyBold, fontSize: type.small, color: colors.muted }}>{s}</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              <ConnectionPill state="local" disabled={s === 'Disabled'} />
              <ConnectionPill state="online" disabled={s === 'Disabled'} />
              <ConnectionPill state="reconnecting" disabled={s === 'Disabled'} />
            </View>
          </View>
        ))}
      </Card>

      <Card title="Game logos">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, justifyContent: 'center' }}>
          {(Object.keys(games) as GameId[]).map((g) => (
            <GameLogo key={g} game={g} size={130} />
          ))}
        </View>
      </Card>
    </ScrollView>
  );
}
