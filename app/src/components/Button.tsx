import { Text } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Chunky } from './Chunky';
import { colors, fonts, radii, shape, swatches, type } from '../theme/tokens';

const variants = {
  primary: { swatch: swatches.p1, gloss: true, font: fonts.display, lip: shape.lip },
  sunny: { swatch: swatches.sunny, gloss: true, font: fonts.display, lip: shape.lip },
  plain: { swatch: swatches.white, gloss: false, font: fonts.displaySemi, lip: 5 },
} as const;

type Common = { onPress?: () => void; disabled?: boolean; forcePressed?: boolean };

export function Button({
  label,
  variant = 'primary',
  ...rest
}: Common & { label: string; variant?: keyof typeof variants }) {
  const v = variants[variant];
  const onDark = v.swatch.text === '#FFFFFF';
  return (
    <Chunky
      fill={v.swatch.fill}
      radius={radii.button}
      lip={v.lip}
      gloss={v.gloss}
      accessibilityLabel={label}
      contentStyle={{ minHeight: 54, alignItems: 'center', justifyContent: 'center' }}
      {...rest}
    >
      <Text
        style={{
          fontFamily: v.font,
          fontSize: type.button,
          color: v.swatch.text,
          // Ink drop under white text keeps it readable on bright fills.
          ...(onDark && { textShadowColor: colors.ink, textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 0 }),
        }}
      >
        {label}
      </Text>
    </Chunky>
  );
}

const icons = {
  pause: 'M9 6v12M15 6v12',
  help: 'M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14M12 18h.01',
  close: 'M6 6l12 12M18 6L6 18',
  back: 'M15 5l-7 7 7 7',
} as const;

export function IconButton({
  icon,
  label,
  ...rest
}: Common & { icon: keyof typeof icons; label: string }) {
  return (
    <Chunky
      fill={colors.white}
      radius={28}
      lip={shape.lipSmall}
      gloss={false}
      accessibilityLabel={label}
      contentStyle={{ width: 50, height: 50, alignItems: 'center', justifyContent: 'center' }}
      {...rest}
    >
      <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
        <Path d={icons[icon]} stroke={colors.ink} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    </Chunky>
  );
}
