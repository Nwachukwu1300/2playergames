// Values copied from "Two Player Games UI Moodboard.html" (Candy Pop direction).

export const colors = {
  cream: '#FFF6E9',
  ink: '#1F1A3D',
  inkLip: '#0E0B22',
  muted: '#5B5675',
  line: '#EADBC4',
  white: '#FFFFFF',
  blueTint: '#E3ECFF',
  orangeTint: '#FFEBD1',
  mintTint: '#DDF7EC',
  sunnyTint: '#FFF0CC',
} as const;

/** A solid fill, its darker lip of the same hue, and the text colour that sits on it. */
export type Swatch = { fill: string; lip: string; text: string };

export const swatches = {
  p1: { fill: '#2563EB', lip: '#1A47B0', text: '#FFFFFF' },
  p2: { fill: '#FF9F1C', lip: '#D97A00', text: colors.ink },
  sunny: { fill: '#FFD23F', lip: '#E0A800', text: colors.ink },
  mint: { fill: '#34C98B', lip: '#23A06C', text: colors.ink },
  bubblegum: { fill: '#FF6FA8', lip: '#E04E8A', text: colors.ink },
  lilac: { fill: '#A48BFF', lip: '#7F63E6', text: colors.ink },
  white: { fill: '#FFFFFF', lip: colors.line, text: colors.ink },
} satisfies Record<string, Swatch>;

export type Player = 1 | 2;
export const playerSwatch = (p: Player): Swatch => (p === 1 ? swatches.p1 : swatches.p2);

export const fonts = {
  display: 'Fredoka_700Bold',
  displaySemi: 'Fredoka_600SemiBold',
  body: 'Nunito_400Regular',
  bodySemi: 'Nunito_600SemiBold',
  bodyBold: 'Nunito_700Bold',
  bodyHeavy: 'Nunito_800ExtraBold',
} as const;

export const type = {
  hero: 56,
  title: 28,
  button: 22,
  label: 16,
  body: 16,
  small: 13,
} as const;

export const shape = {
  outline: 3,
  lip: 6,
  lipSmall: 4,
  gloss: 6,
  glossOpacity: 0.3,
} as const;

export const radii = {
  tile: 16,
  button: 20,
  picker: 22,
  card: 28,
  pill: 999,
} as const;

export const motion = {
  pressSink: 4,
  pressSquash: 0.96,
  spring: { damping: 15, stiffness: 300, mass: 0.6 },
} as const;
