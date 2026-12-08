import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Chess } from 'chess.js';
import { chess, ChessMove, ChessState, Promotion } from '../engine/games/chess';
import { colors, fonts, Player, playerSwatch } from '../theme/tokens';
import { BoardFrame, BoardProps, tick } from './shared';

// Solid glyphs take the player's colour; the outline glyph on top draws the ink edge. U+FE0E keeps iOS from showing emoji.
const solid: Record<string, string> = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' };
const outline: Record<string, string> = { k: '♔', q: '♕', r: '♖', b: '♗', n: '♘', p: '♙' };
const names: Record<string, string> = { k: 'king', q: 'queen', r: 'rook', b: 'bishop', n: 'knight', p: 'pawn' };
const PROMOTIONS: Promotion[] = ['q', 'r', 'b', 'n'];
const FILES = 'abcdefgh';

function Piece({ type, player, size, upsideDown }: { type: string; player: Player; size: number; upsideDown: boolean }) {
  const text = { position: 'absolute', fontSize: size, lineHeight: size * 1.15, textAlign: 'center', width: '100%' } as const;
  return (
    <View style={{ width: size * 1.1, height: size * 1.15, transform: upsideDown ? [{ rotate: '180deg' }] : [] }}>
      <Text allowFontScaling={false} style={[text, { color: playerSwatch(player).fill }]}>{solid[type]}{'︎'}</Text>
      <Text allowFontScaling={false} style={[text, { color: colors.ink }]}>{outline[type]}{'︎'}</Text>
    </View>
  );
}

export function ChessBoard({ state, outcome, me, playerOf, onMove, size, names: players, faceToFace }: BoardProps<ChessState>) {
  const [picked, setPicked] = useState<string | null>(null);
  const [promoting, setPromoting] = useState<string | null>(null);
  const c = new Chess(state.fen);
  const seat = c.turn() === 'w' ? 1 : 2;
  const myTurn = outcome.status === 'playing' && (me === null || playerOf(seat) === me);
  const moves = myTurn ? chess.moves(state, seat) : [];
  const targets = new Set(moves.filter((m) => m.from === picked).map((m) => m.to));
  const movable = new Set(moves.map((m) => m.from));
  // Your pieces at the bottom on two phones; Player 1's on a shared phone.
  const bottom: Player = me ?? 1;
  const flip = playerOf(1) !== bottom;
  const checked = c.inCheck() ? c.board().flat().find((p) => p?.type === 'k' && p.color === c.turn())?.square : undefined;
  const pad = 10;
  const cell = Math.floor((size - pad * 2 - 6) / 8);
  const send = (m: ChessMove | undefined) => {
    if (!m) return;
    setPicked(null);
    setPromoting(null);
    onMove(seat, m);
  };

  const rows = c.board(); // rank 8 first
  const squares = [];
  for (let vr = 0; vr < 8; vr++)
    for (let vc = 0; vc < 8; vc++) {
      const r = flip ? 7 - vr : vr;
      const f = flip ? 7 - vc : vc;
      const sq = `${FILES[f]}${8 - r}`;
      const piece = rows[r][f];
      const who = piece ? playerOf(piece.color === 'w' ? 1 : 2) : null;
      const target = targets.has(sq);
      const dark = (r + f) % 2 === 1;
      const bg =
        sq === checked ? '#FFD6E5' : sq === picked ? colors.sunnyTint : state.last && (sq === state.last.from || sq === state.last.to) ? colors.mintTint : dark ? colors.line : colors.cream;
      squares.push(
        <Pressable
          key={sq}
          disabled={!target && !movable.has(sq)}
          onPress={() => {
            tick();
            if (!target || !picked) return setPicked(sq);
            const options = moves.filter((m) => m.from === picked && m.to === sq);
            if (options.length > 1) setPromoting(sq);
            else send(options[0]);
          }}
          accessibilityRole="button"
          accessibilityState={{ selected: sq === picked }}
          accessibilityLabel={`${sq}: ${piece && who ? `${players[who - 1]} ${names[piece.type]}` : target ? 'move here' : 'empty'}`}
          style={{ width: cell, height: cell, alignItems: 'center', justifyContent: 'center', backgroundColor: bg, borderWidth: sq === picked ? 3 : 0, borderColor: colors.ink }}
        >
          {piece && who && <Piece type={piece.type} player={who} size={cell * 0.95} upsideDown={faceToFace && who !== bottom} />}
          {target && <View style={{ position: 'absolute', width: cell * 0.28, height: cell * 0.28, borderRadius: cell, backgroundColor: colors.ink, opacity: 0.35 }} />}
        </Pressable>,
      );
    }

  const mover = playerOf(seat);
  return (
    <BoardFrame style={{ width: size, padding: pad, alignItems: 'center' }}>
      <View style={{ width: cell * 8, flexDirection: 'row', flexWrap: 'wrap', borderRadius: 12, overflow: 'hidden' }}>{squares}</View>
      {promoting && (
        <View style={{ position: 'absolute', left: pad, right: pad, top: '35%', padding: 12, gap: 8, borderRadius: 22, borderWidth: 3, borderColor: colors.ink, backgroundColor: colors.white, alignItems: 'center' }}>
          <Text style={{ fontFamily: fonts.displaySemi, fontSize: 18, color: colors.ink }}>Promote to</Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {PROMOTIONS.map((p) => (
              <Pressable
                key={p}
                onPress={() => send(moves.find((m) => m.from === picked && m.to === promoting && m.promotion === p))}
                accessibilityRole="button"
                accessibilityLabel={names[p]}
                style={{ borderRadius: 16, borderWidth: 3, borderColor: colors.ink, padding: 4 }}
              >
                <Piece type={p} player={mover} size={cell * 0.8} upsideDown={false} />
              </Pressable>
            ))}
          </View>
        </View>
      )}
    </BoardFrame>
  );
}
