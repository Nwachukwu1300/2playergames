import { useEffect, useState } from 'react';
import { BackHandler, Linking, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Fredoka_600SemiBold, Fredoka_700Bold } from '@expo-google-fonts/fredoka';
import { Nunito_400Regular, Nunito_600SemiBold, Nunito_700Bold, Nunito_800ExtraBold } from '@expo-google-fonts/nunito';
import { PlayableId, playableIds } from './src/engine/registry';
import { inviteCode } from './src/net/code';
import { InstallHint, showInstallHint } from './src/components/InstallHint';
import { GameNightSetup, Night, nightSeating, NightResult } from './src/screens/GameNight';
import { GamePage, Seating } from './src/screens/GamePage';
import { Home } from './src/screens/Home';
import { Lobby, LobbyMode } from './src/screens/Lobby';
import { Match } from './src/screens/Match';
import type { Net } from './src/net/local';
import { Result } from './src/screens/Result';
import { Stats } from './src/screens/Stats';
import { History, loadHistory, MatchRecord, saveHistory } from './src/store/history';
import { colors } from './src/theme/tokens';

type Route =
  | { name: 'home' }
  | { name: 'game'; id: PlayableId }
  | { name: 'lobby'; id: PlayableId; mode: LobbyMode; role: 'host' | 'join'; code?: string }
  | { name: 'match'; id: PlayableId; seating: Seating; key: number; net?: Net; night?: Night }
  | { name: 'result'; record: MatchRecord; seating: Seating; twoPhones: boolean; night?: Night }
  | { name: 'night' }
  | { name: 'nightResult'; night: Night }
  | { name: 'stats' };

export default function App() {
  const [loaded] = useFonts({ Fredoka_600SemiBold, Fredoka_700Bold, Nunito_400Regular, Nunito_600SemiBold, Nunito_700Bold, Nunito_800ExtraBold });
  const [history, setHistory] = useState<History | null>(null);
  const [stack, setStack] = useState<Route[]>([{ name: 'home' }]);
  const route = stack[stack.length - 1];
  const [installHint, setInstallHint] = useState(showInstallHint);

  useEffect(() => {
    loadHistory().then(setHistory);
  }, []);

  // An invite link opens the online join screen and joins straight away. The joiner plays the host's game, so `id` is unused.
  useEffect(() => {
    const open = (url?: string | null) => {
      const code = url && inviteCode(url);
      if (code) setStack((s) => [...s, { name: 'lobby', id: playableIds[0], mode: 'online', role: 'join', code }]);
    };
    Linking.getInitialURL().then(open);
    const sub = Linking.addEventListener('url', (e) => open(e.url));
    return () => sub.remove();
  }, []);

  const update = (h: History) => {
    setHistory(h);
    // Keep playing even if the disk write fails; the match is still in memory.
    saveHistory(h).catch((e) => console.warn('Could not save match history', e));
  };

  const push = (r: Route) => setStack((s) => [...s, r]);
  const back = () => setStack((s) => (s.length > 1 ? s.slice(0, -1) : s));
  const home = () => setStack([{ name: 'home' }]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (stack.length === 1) return false; // let Android close the app
      if (route.name === 'match') route.net?.stop();
      if (route.name === 'result' || route.name === 'nightResult') home();
      else back();
      return true;
    });
    return () => sub.remove();
  }, [stack, route]);

  if (!loaded || !history) return <View style={{ flex: 1, backgroundColor: colors.cream }} />;

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      {installHint && <InstallHint onClose={() => setInstallHint(false)} />}
      {route.name === 'home' && (
        <Home
          history={history}
          onOpen={(id) => push({ name: 'game', id })}
          onRename={(names) => update({ ...history, names })}
          onNight={() => push({ name: 'night' })}
          onStats={() => push({ name: 'stats' })}
        />
      )}
      {route.name === 'stats' && <Stats history={history} onBack={back} />}
      {route.name === 'night' && (
        <GameNightSetup
          onBack={back}
          onStart={(games) => push({ name: 'match', id: games[0], seating: nightSeating(games[0]), key: Date.now(), night: { id: Date.now(), games, at: 0 } })}
        />
      )}
      {route.name === 'nightResult' && <NightResult night={route.night} history={history} onHome={home} />}
      {route.name === 'game' && (
        <GamePage
          id={route.id}
          history={history}
          onBack={back}
          onStart={(seating) => push({ name: 'match', id: route.id, seating, key: Date.now() })}
          onLobby={(role, mode) => push({ name: 'lobby', id: route.id, mode, role })}
        />
      )}
      {route.name === 'lobby' && (
        <Lobby
          id={route.id}
          mode={route.mode}
          role={route.role}
          code={route.code}
          name={history.names[0]}
          onBack={back}
          // Replace the lobby, so leaving the match goes back to the game page. The joiner plays the host's game.
          onReady={(net) => setStack((s) => [...s.slice(0, -1), { name: 'match', id: net.client.snap!.game, seating: 'pass', key: Date.now(), net }])}
        />
      )}
      {route.name === 'match' && (
        <Match
          key={route.key}
          id={route.id}
          seating={route.seating}
          names={history.names}
          net={route.net}
          onQuit={() => {
            route.net?.stop();
            back();
          }}
          onFinish={(finished) => {
            route.net?.stop();
            const { night } = route;
            const record = night ? { ...finished, night: { id: night.id, of: night.games.length } } : finished;
            update({ ...history, matches: [...history.matches, record] });
            // Replace the match with its result, so back from the result never re-enters a finished match.
            setStack((s) => [...s.slice(0, -1), { name: 'result', record, seating: route.seating, twoPhones: !!route.net, night }]);
          }}
        />
      )}
      {route.name === 'result' && (
        <Result
          record={route.record}
          history={history}
          night={route.night}
          onHome={home}
          // shortcut: a two phone rematch goes back to the game page to host or join again; keep the room open for a one tap rematch later.
          onRematch={() => {
            const { night } = route;
            if (night) {
              const next = night.games[night.at + 1];
              const to: Route = next
                ? { name: 'match', id: next, seating: nightSeating(next), key: Date.now(), night: { ...night, at: night.at + 1 } }
                : { name: 'nightResult', night };
              setStack((s) => [...s.slice(0, -1), to]);
              return;
            }
            if (route.twoPhones) setStack([{ name: 'home' }, { name: 'game', id: route.record.game }]);
            else setStack((s) => [...s.slice(0, -1), { name: 'match', id: route.record.game, seating: route.seating, key: Date.now() }]);
          }}
        />
      )}
    </SafeAreaProvider>
  );
}
