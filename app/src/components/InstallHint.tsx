import type { ReactNode } from 'react';
import { Modal, Platform, Pressable, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Button } from './Button';
import { colors, fonts, radii, swatches } from '../theme/tokens';

type Nav = { userAgent: string; maxTouchPoints: number; standalone?: boolean };

/** An iPhone or iPad browser tab, not the home screen app. iPadOS Safari says it is a Mac, so touch gives it away. */
export const inIosBrowser = (nav: Nav, standaloneDisplay: boolean) =>
  (/iPhone|iPad|iPod/.test(nav.userAgent) || (/Macintosh/.test(nav.userAgent) && nav.maxTouchPoints > 1)) &&
  !nav.standalone &&
  !standaloneDisplay;

/** Shown on every visit from an iPhone browser, never once Tussle runs from the home screen. */
export const showInstallHint = () =>
  Platform.OS === 'web' && inIosBrowser(navigator as Nav, window.matchMedia('(display-mode: standalone)').matches);

function ShareIcon() {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      <Path d="M12 3v12M8 7l4-4 4 4M8 10H6v11h12V10h-2" stroke={colors.white} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function InstallHint({ onClose }: { onClose: () => void }) {
  const step = (n: number, body: ReactNode) => (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <View style={{ width: 36, height: 36, borderRadius: radii.pill, backgroundColor: swatches.p1.fill, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ fontFamily: fonts.display, fontSize: 18, color: colors.white }}>{n}</Text>
      </View>
      <Text style={{ flex: 1, fontFamily: fonts.bodyBold, fontSize: 16, color: colors.ink }}>{body}</Text>
    </View>
  );
  return (
    <Modal transparent animationType="fade" onRequestClose={onClose}>
      <View accessibilityViewIsModal style={{ flex: 1, justifyContent: 'flex-end', padding: 20 }}>
        <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(31,26,61,0.45)' }} />
        <View style={{ backgroundColor: colors.white, borderRadius: radii.card, borderWidth: 3, borderBottomWidth: 9, borderColor: colors.ink, padding: 22, gap: 16, maxWidth: 480, width: '100%', alignSelf: 'center' }}>
          <Text style={{ fontFamily: fonts.display, fontSize: 26, color: colors.ink }}>Put Tussle on your home screen</Text>
          <Text style={{ fontFamily: fonts.body, fontSize: 16, color: colors.muted }}>It opens full screen, like a real app.</Text>
          {step(
            1,
            <>
              Tap Share{' '}
              <View style={{ backgroundColor: swatches.p1.fill, borderRadius: 8, padding: 3, transform: [{ translateY: 6 }] }}>
                <ShareIcon />
              </View>{' '}
              in the browser bar. In Safari it can sit under •••.
            </>,
          )}
          {step(2, 'Choose “Add to Home Screen”.')}
          {step(3, 'Open Tussle from your home screen.')}
          <Button label="Maybe later" variant="plain" onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
}
