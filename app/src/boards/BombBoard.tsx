import { ReactNode, useRef, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { BombAction, BombState, bomb, LIMIT_S, MAX_STRIKES, pressOrder, ReaderView, SYMBOL_VALUES, SYMBOLS, wireToCut, WORD_DIGITS, WORDS } from '../engine/games/bomb';
import { Button, IconButton } from '../components/Button';
import { colors, fonts } from '../theme/tokens';
import { BoardFrame, BoardProps, tick, useFrames } from './shared';

const WIRE_FILL = { red: '#FF5A5F', blue: '#2563EB', yellow: '#FFD23F', white: '#FFFFFF', black: colors.ink };
const clock = (t: number) => {
  const s = Math.max(0, LIMIT_S - Math.floor(t / bomb.hz));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

const h = { fontFamily: fonts.displaySemi, fontSize: 18, color: colors.ink } as const;
const body = { fontFamily: fonts.bodyBold, fontSize: 14, color: colors.ink, lineHeight: 20 } as const;

/** The same for every bomb, so it can be read from the other phone or a printout. */
export function Manual() {
  return (
    <View style={{ gap: 10 }}>
      <Text style={body}>Ask for the serial number first. Three wrong moves and it blows.</Text>
      <Text accessibilityRole="header" style={h}>Wires (four of them)</Text>
      <Text style={body}>
        {'Use the first rule that fits.\n1. No red wire: cut the second wire.\n2. The last wire is white: cut the last wire.\n3. More than one blue wire: cut the last blue one.\n4. The serial ends in an even digit: cut the third wire.\n5. Otherwise cut the first wire.'}
      </Text>
      <Text accessibilityRole="header" style={h}>Symbols</Text>
      <Text style={body}>Press the four symbols from lowest number to highest. A wrong press starts them over.</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {SYMBOLS.map((g, i) => (
          <Text key={g} accessibilityLabel={`${g} is ${SYMBOL_VALUES[i]}`} style={{ ...body, width: 64, fontSize: 18 }}>
            {g} = {SYMBOL_VALUES[i]}
          </Text>
        ))}
      </View>
      <Text accessibilityRole="header" style={h}>Code dial</Text>
      <Text style={body}>Find the word on the screen. If the serial ends in an odd digit, add 1 (9 becomes 0). Set the dial and press Enter.</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {WORDS.map((w, i) => (
          <Text key={w} style={{ ...body, width: 92 }}>
            {w} = {WORD_DIGITS[i]}
          </Text>
        ))}
      </View>
    </View>
  );
}

/**
 * Seat 1 holds the bomb, seat 2 reads the manual. On two phones each sees only their half. On one phone the bomb
 * shows, and the Manual button swaps in the manual for the reader (the clock keeps running).
 */
export function BombBoard({ state: fromSnap, outcome, me, playerOf, size, names, rt }: BoardProps<BombState | ReaderView>) {
  const s = useFrames<BombState | ReaderView>(rt) ?? fromSnap;
  const [manual, setManual] = useState(false);
  const [digit, setDigit] = useState(0);
  const sent = useRef(0);
  const holder = playerOf(1);
  const holderName = names[holder - 1];
  const playing = outcome.status === 'playing';
  const isBomb = 'wires' in s;

  const strikes = (
    <Text accessibilityLabel={`${s.strikes} of ${MAX_STRIKES} strikes`} style={{ fontFamily: fonts.display, fontSize: 22, color: '#FF5A5F' }}>
      {'✕'.repeat(s.strikes)}
      <Text style={{ color: colors.line }}>{'✕'.repeat(Math.max(0, MAX_STRIKES - s.strikes))}</Text>
    </Text>
  );
  const top = (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
      <View accessible accessibilityLabel={`Time left ${clock(s.tick)}`} style={{ backgroundColor: colors.ink, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 4 }}>
        <Text style={{ fontFamily: fonts.display, fontSize: 26, color: '#FF5A5F' }}>{clock(s.tick)}</Text>
      </View>
      {strikes}
    </View>
  );
  const end = !playing && outcome.status === 'team' && (
    <Text accessibilityLiveRegion="polite" style={{ ...h, fontSize: 22, textAlign: 'center' }}>
      {outcome.won ? 'Defused!' : 'Boom!'}
    </Text>
  );

  // The reader on their own phone.
  if (!isBomb) {
    const labels = ['Wires', 'Symbols', 'Code dial'];
    return (
      <BoardFrame style={{ width: size, padding: 16, gap: 10 }}>
        {top}
        <Text style={{ ...body, color: colors.muted, textAlign: 'center' }}>
          {s.started ? labels.map((l, i) => `${l} ${s.done[i] ? '✓' : '…'}`).join(' · ') : `Waiting for ${holderName} to start the clock`}
        </Text>
        <ScrollView style={{ maxHeight: size * 1.2 }}>
          <Manual />
        </ScrollView>
      </BoardFrame>
    );
  }

  // Each action carries a number so the referee, which sees the latest input every tick, does it once.
  // The next one waits until the last is done, so a quick second tap is not lost.
  const send = (a: BombAction) => {
    if (!rt || !playing || s.seen < sent.current) return;
    if (me !== null && holder !== me) return;
    tick();
    sent.current += 1;
    rt.input(holder, { n: sent.current, a });
  };

  if (manual && me === null) {
    return (
      <BoardFrame style={{ width: size, padding: 16, gap: 10 }}>
        {top}
        <Button label="Back to the bomb" variant="plain" onPress={() => setManual(false)} />
        <ScrollView style={{ maxHeight: size * 1.2 }}>
          <Manual />
        </ScrollView>
      </BoardFrame>
    );
  }

  const order = pressOrder(s);
  const wiresDone = s.cuts.includes(wireToCut(s));
  const module = (title: string, done: boolean, children: ReactNode) => (
    <View style={{ borderWidth: 3, borderColor: colors.ink, borderRadius: 16, padding: 10, gap: 8, backgroundColor: done ? colors.mintTint : colors.white }}>
      <Text accessibilityRole="header" style={h}>
        {title}
        {done ? ' ✓' : ''}
      </Text>
      {children}
    </View>
  );

  return (
    <BoardFrame style={{ width: size, padding: 16, gap: 10 }}>
      {top}
      <Text style={{ ...body, textAlign: 'center' }}>Serial {s.serial}</Text>
      {end}
      {!s.started && playing ? (
        <View style={{ gap: 10 }}>
          <Text style={{ ...body, color: colors.muted, textAlign: 'center' }}>
            {holderName}, describe what you see. Your partner has the manual{me === null ? ' (tap Manual and hand them the phone, or print it from the rules)' : ''}.
          </Text>
          <Button label="Start the clock" variant="sunny" onPress={() => send('start')} disabled={me !== null && holder !== me} />
        </View>
      ) : (
        <>
          {module(
            'Wires',
            wiresDone,
            s.wires.map((c, i) => {
              const cut = s.cuts.includes(i);
              return (
                <Pressable key={i} disabled={cut || !playing} onPress={() => send({ cut: i })} accessibilityRole="button" accessibilityLabel={`Wire ${i + 1}, ${c}${cut ? ', cut' : ''}`} style={{ minHeight: 22, justifyContent: 'center' }}>
                  <View style={{ flexDirection: 'row', gap: cut ? 18 : 0, alignItems: 'center' }}>
                    <Text maxFontSizeMultiplier={1.3} style={{ ...body, width: 52 }}>{c}</Text>
                    <View style={{ flex: 1, height: 10, borderRadius: 5, borderWidth: 2, borderColor: colors.ink, backgroundColor: WIRE_FILL[c] }} />
                    {cut && <View style={{ flex: 1, height: 10, borderRadius: 5, borderWidth: 2, borderColor: colors.ink, backgroundColor: WIRE_FILL[c] }} />}
                  </View>
                </Pressable>
              );
            }),
          )}
          {module(
            'Symbols',
            s.pressed === s.symbols.length,
            <View style={{ flexDirection: 'row', gap: 8, justifyContent: 'center' }}>
              {s.symbols.map((k, i) => {
                const lit = order.slice(0, s.pressed).includes(i);
                return (
                  <Pressable key={i} disabled={lit || !playing} onPress={() => send({ press: i })} accessibilityRole="button" accessibilityLabel={`Symbol ${SYMBOLS[k]}${lit ? ', pressed' : ''}`} style={{ width: 52, height: 52, borderRadius: 12, borderWidth: 3, borderColor: colors.ink, alignItems: 'center', justifyContent: 'center', backgroundColor: lit ? colors.sunnyTint : colors.cream }}>
                    <Text allowFontScaling={false} style={{ fontSize: 26, color: colors.ink }}>{SYMBOLS[k]}</Text>
                  </Pressable>
                );
              })}
            </View>,
          )}
          {module(
            'Code dial',
            s.dialed,
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <View style={{ backgroundColor: colors.ink, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 4 }}>
                <Text style={{ fontFamily: fonts.display, fontSize: 20, color: '#7ED957' }}>{WORDS[s.word]}</Text>
              </View>
              <IconButton icon="back" label="Dial down" onPress={() => setDigit((d) => (d + 9) % 10)} disabled={s.dialed || !playing} />
              <Text accessibilityLiveRegion="polite" accessibilityLabel={`Dial ${digit}`} style={{ fontFamily: fonts.display, fontSize: 30, color: colors.ink, minWidth: 24, textAlign: 'center' }}>
                {digit}
              </Text>
              <View style={{ transform: [{ scaleX: -1 }] }}>
                <IconButton icon="back" label="Dial up" onPress={() => setDigit((d) => (d + 1) % 10)} disabled={s.dialed || !playing} />
              </View>
              <Button label="Enter" onPress={() => send({ dial: digit })} disabled={s.dialed || !playing} />
            </View>,
          )}
        </>
      )}
      {me === null && playing && <Button label="Manual" variant="plain" onPress={() => setManual(true)} />}
    </BoardFrame>
  );
}
