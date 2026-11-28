import { useEffect, useEffectEvent, useReducer, useRef, useState } from 'react';
import { ScrollView, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import QRCode from 'react-native-qrcode-svg';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { Button, IconButton } from '../components/Button';
import { ConnectionPill } from '../components/ConnectionPill';
import { PlayerToken } from '../components/PlayerBadge';
import { PlayableId } from '../engine/registry';
import { CODE_LENGTH, cleanCode } from '../net/code';
import type { Net } from '../net/local';
import { colors, fonts, swatches } from '../theme/tokens';

// Loaded only when a lobby opens: the TCP module needs native code that Expo Go and the web don't have.
const local = () => import('../net/local');

/** How long the joiner looks for a room before saying it can't find it. */
const FIND_MS = 10000;

const messages: Record<string, string> = {
  'no-network': 'Join a WiFi network or turn on a hotspot first. You don’t need internet.',
  'port-busy': 'Couldn’t open the room. Try again.',
  'bad-code': 'That isn’t a room code. Check it and try again.',
  full: 'That room already has two players.',
  'wrong-room': 'That code doesn’t match the room. Check it and try again.',
  'slow-down': 'Too many wrong codes. Wait a minute, then try again.',
  'typed-off': 'Someone nearby kept guessing codes, so typing is off for this room. Scan the QR code instead.',
  'not-found': 'Couldn’t find that room. Check you’re on the same WiFi as the host.',
};
const say = (e: unknown) => messages[e instanceof Error ? e.message : String(e)] ?? 'Something went wrong. Try again.';

/** Local room: the host shows a QR code and room code (moodboard "Local room waiting for player 2"); the joiner scans or types it. */
export function Lobby({ id, role, name, onBack, onReady }: { id: PlayableId; role: 'host' | 'join'; name: string; onBack: () => void; onReady: (net: Net) => void }) {
  const insets = useSafeAreaInsets();
  const [net, setNet] = useState<(Net & { code?: string; qr?: string }) | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [, bump] = useReducer((n: number) => n + 1, 0);
  const handedOff = useRef(false);
  const ready = useEffectEvent(onReady);

  // Host: open the room as soon as the screen shows.
  useEffect(() => {
    if (role !== 'host') return;
    let live = true;
    let opened: Net | null = null;
    local().then((m) => m.hostLocal(id, name)).then(
      (n) => {
        opened = n;
        if (live) setNet(n);
        else n.stop();
      },
      (e) => live && setError(say(e)),
    );
    return () => {
      live = false;
      if (!handedOff.current) opened?.stop();
    };
  }, [role, id, name, attempt]);

  // Joiner: stop the attempt if the screen closes.
  useEffect(() => () => void (role === 'join' && !handedOff.current && net?.stop()), [role, net]);

  // Watch the connection; start the match once both players are in.
  useEffect(() => {
    if (!net) return;
    const c = net.client;
    const check = () => {
      if (c.status === 'rejected') {
        setError(say(c.error));
        net.stop();
        setNet(null);
      } else if (c.snap && (role === 'join' || !c.snap.away[1])) {
        handedOff.current = true;
        ready(net);
      } else bump();
    };
    const unlisten = c.listen(check);
    check();
    if (role !== 'join') return unlisten;
    const t = setTimeout(() => {
      if (c.snap) return;
      setError(messages['not-found']);
      net.stop();
      setNet(null);
    }, FIND_MS);
    return () => {
      clearTimeout(t);
      unlisten();
    };
  }, [net, role]);

  const join = (input: string) => {
    setError(null);
    local()
      .then((m) => m.joinLocal(input, name))
      .then(setNet, (e) => setError(say(e)));
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.cream }}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, paddingTop: insets.top + 12, paddingBottom: insets.bottom + 24, paddingHorizontal: 20, gap: 20, maxWidth: 520, width: '100%', alignSelf: 'center' }} keyboardShouldPersistTaps="handled">
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <IconButton icon="back" label={role === 'host' ? 'Cancel room' : 'Back'} onPress={onBack} />
          <ConnectionPill state="local" />
        </View>
        {role === 'host' ? <HostView net={net} name={name} error={error} onRetry={() => {
              setError(null);
              setAttempt((a) => a + 1);
            }} onCancel={onBack} /> : <JoinView busy={net !== null} error={error} onJoin={join} />}
      </ScrollView>
    </View>
  );
}

function Title({ title, hint }: { title: string; hint: string }) {
  return (
    <View style={{ gap: 6, alignItems: 'center' }}>
      <Text accessibilityRole="header" style={{ fontFamily: fonts.display, fontSize: 32, color: colors.ink, textAlign: 'center' }}>
        {title}
      </Text>
      <Text style={{ fontFamily: fonts.body, fontSize: 16, lineHeight: 23, color: colors.ink, textAlign: 'center' }}>{hint}</Text>
    </View>
  );
}

function ErrorText({ error }: { error: string | null }) {
  if (!error) return null;
  return (
    <Text accessibilityLiveRegion="assertive" style={{ fontFamily: fonts.bodyHeavy, fontSize: 16, lineHeight: 22, color: colors.ink, textAlign: 'center' }}>
      {error}
    </Text>
  );
}

const card = { alignSelf: 'center', backgroundColor: colors.white, borderWidth: 4, borderBottomWidth: 11, borderColor: colors.ink, borderRadius: 32, padding: 22 } as const;

function HostView({ net, name, error, onRetry, onCancel }: { net: { code?: string; qr?: string } | null; name: string; error: string | null; onRetry: () => void; onCancel: () => void }) {
  return (
    <>
      <Title title={net ? 'Room ready!' : error ? 'No room yet' : 'Opening room…'} hint="Your friend scans this with the app, or types the code." />
      {net?.qr && net.code ? (
        <>
          <View style={card} accessible accessibilityLabel={`QR code for room ${net.code.split('').join(' ')}`}>
            <QRCode value={net.qr} size={196} color={colors.ink} backgroundColor={colors.white} />
          </View>
          <View style={{ flexDirection: 'row', gap: 8, justifyContent: 'center' }} accessible accessibilityLabel={`Room code ${net.code.split('').join(' ')}`}>
            {net.code.split('').map((ch, i) => (
              <View key={i} style={{ width: 54, height: 66, borderRadius: 18, backgroundColor: colors.white, borderWidth: 3, borderBottomWidth: 8, borderColor: colors.ink, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ fontFamily: fonts.display, fontSize: 34, color: colors.ink }}>{ch}</Text>
              </View>
            ))}
          </View>
        </>
      ) : (
        <ErrorText error={error} />
      )}
      {error && !net && <Button label="Try again" onPress={onRetry} />}

      <View style={{ gap: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, height: 60, paddingHorizontal: 16, borderWidth: 3, borderBottomWidth: 8, borderColor: colors.ink, borderRadius: 20, backgroundColor: swatches.p1.fill }}>
          <PlayerToken player={1} size={30} color={colors.white} />
          <Text numberOfLines={1} style={{ flex: 1, fontFamily: fonts.displaySemi, fontSize: 19, color: colors.white }}>
            {name}
          </Text>
          <Text style={{ fontFamily: fonts.bodyHeavy, fontSize: 14, color: colors.white }}>You · host</Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, height: 60, paddingHorizontal: 16, borderWidth: 3, borderColor: colors.line, borderRadius: 20 }}>
          <View style={{ width: 30, height: 30, borderRadius: 9, borderWidth: 3, borderColor: colors.line }} />
          <Text style={{ flex: 1, fontFamily: fonts.displaySemi, fontSize: 19, color: colors.muted }}>Waiting for player 2…</Text>
        </View>
      </View>
      <View style={{ flex: 1 }} />
      <Button label="Cancel room" variant="plain" onPress={onCancel} />
    </>
  );
}

function JoinView({ busy, error, onJoin }: { busy: boolean; error: string | null; onJoin: (input: string) => void }) {
  const [code, setCode] = useState('');
  const [scanning, setScanning] = useState(false);
  const [camera, askCamera] = useCameraPermissions();
  const [cameraOff, setCameraOff] = useState(false);
  const scanned = useRef(false);

  const scan = async () => {
    const p = camera?.granted ? camera : await askCamera();
    setCameraOff(!p.granted);
    scanned.current = false;
    setScanning(p.granted);
  };

  return (
    <>
      <Title title="Join a room" hint={`Scan your friend’s QR code, or type their ${CODE_LENGTH} letter code.`} />
      {scanning ? (
        <View style={[card, { padding: 0, overflow: 'hidden' }]}>
          <CameraView
            style={{ width: 240, height: 240 }}
            facing="back"
            barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
            onBarcodeScanned={({ data }) => {
              if (scanned.current) return; // the scanner fires many times a second
              scanned.current = true;
              setScanning(false);
              onJoin(data);
            }}
          />
        </View>
      ) : (
        <Button label="Scan QR code" onPress={scan} disabled={busy} />
      )}
      {cameraOff && <ErrorText error="Camera access is off. Type the code instead." />}

      <TextInput
        value={code}
        onChangeText={(t) => setCode(cleanCode(t).slice(0, CODE_LENGTH))}
        placeholder="CODE"
        placeholderTextColor={colors.line}
        autoCapitalize="characters"
        autoCorrect={false}
        maxLength={CODE_LENGTH + 2}
        editable={!busy}
        returnKeyType="go"
        onSubmitEditing={() => code.length === CODE_LENGTH && onJoin(code)}
        accessibilityLabel="Room code"
        style={{ alignSelf: 'center', width: 260, height: 72, borderRadius: 20, borderWidth: 3, borderBottomWidth: 8, borderColor: colors.ink, backgroundColor: colors.white, textAlign: 'center', fontFamily: fonts.display, fontSize: 34, letterSpacing: 14, color: colors.ink }}
      />
      <Button label={busy ? 'Looking for the room…' : 'Join'} variant="sunny" disabled={busy || code.length !== CODE_LENGTH} onPress={() => onJoin(code)} />
      <ErrorText error={error} />
    </>
  );
}
