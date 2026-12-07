import { View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { BASE, OVERLAY, SCENES } from './gameLogoArt';
import { fonts } from '../theme/tokens';

export const games = {
  ttt: { name: 'Tic Tac Toe', base: '#A48BFF', lip: '#7F63E6', ribbon: '#2563EB', fs: 26 },
  c4: { name: 'Connect 4', base: '#2563EB', lip: '#1A47B0', ribbon: '#FF9F1C', fs: 28 },
  chess: { name: 'Chess', base: '#FFD23F', lip: '#E0A800', ribbon: '#A48BFF', fs: 30 },
  ship: { name: 'Battleship', base: '#4FC3F7', lip: '#2A9AD0', ribbon: '#2563EB', fs: 26 },
  pong: { name: 'Pong', base: '#FF6FA8', lip: '#E04E8A', ribbon: '#A48BFF', fs: 30 },
  hockey: { name: 'Air Hockey', base: '#34C98B', lip: '#23A06C', ribbon: '#FF6FA8', fs: 26 },
  bomb: { name: 'Bomb Defusal', base: '#FF9F1C', lip: '#D97A00', ribbon: '#34C98B', fs: 23 },
  light: { name: 'Light vs Shadow', base: '#2E2A6B', lip: '#1A1745', ribbon: '#FF6FA8', fs: 19 },
  react: { name: 'Reaction Duel', base: '#FF5A5F', lip: '#D9383D', ribbon: '#FFD23F', fs: 22 },
  auction: { name: 'The Auction', base: '#2EC4B6', lip: '#1E9A8F', ribbon: '#FF9F1C', fs: 24 },
  monster: { name: "Don't Wake the Monster", base: '#47418F', lip: '#2E2A6B', ribbon: '#7ED957', fs: 15 },
  // Not on the moodboard; drawn in the same style for Stage 3.
  dots: { name: 'Dots and Boxes', base: '#7ED957', lip: '#56B030', ribbon: '#A48BFF', fs: 20 },
  rps: { name: 'Rock Paper Scissors', base: '#FF8A5B', lip: '#DB6635', ribbon: '#2563EB', fs: 16 },
  checkers: { name: 'Checkers', base: '#D64550', lip: '#A52F3A', ribbon: '#FFD23F', fs: 28 },
  territory: { name: 'Territory Wars', base: '#6C63FF', lip: '#4B42D6', ribbon: '#FF9F1C', fs: 20 },
} as const;

export type GameId = keyof typeof games;

export function logoXml(game: GameId): string {
  const g = games[game];
  const vals: Record<string, string> = { ...g, fs: String(g.fs), font: fonts.display };
  const body = (BASE + SCENES[game] + OVERLAY).replace(/\{\{(\w+)\}\}/g, (_, k) => vals[k]);
  return `<svg viewBox="0 0 200 220" xmlns="http://www.w3.org/2000/svg">${body}</svg>`;
}

/** Badge art for a game. Height is 1.1 × size, like the moodboard. */
export function GameLogo({ game, size = 200 }: { game: GameId; size?: number }) {
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={`${games[game].name} logo`} style={{ width: size, height: Math.round(size * 1.1) }}>
      <SvgXml xml={logoXml(game)} width="100%" height="100%" />
    </View>
  );
}
