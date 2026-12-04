import type { Chess, Move, Square } from 'chess.js';

export type ChessMoment = 'castle' | 'queen' | 'en-passant' | 'mate' | 'draw';

interface Moment {
  kind: ChessMoment;
  title: string;
  detail: string;
  squares: Square[];
}

export function castleRook(move: Move) {
  const rank = move.from[1];
  if (move.isKingsideCastle()) return { from: `h${rank}` as Square, to: `f${rank}` as Square };
  if (move.isQueensideCastle()) return { from: `a${rank}` as Square, to: `d${rank}` as Square };
  return null;
}

export function capturedSquare(move: Move) {
  return move.captured
    ? move.isEnPassant() ? `${move.to[0]}${move.from[1]}` as Square : move.to
    : undefined;
}

export function chessMoments(position: Chess, lastMove: Move | undefined): Moment[] {
  const moments: Moment[] = [];
  if (lastMove) {
    const rook = castleRook(lastMove);
    if (rook) moments.push({
      kind: 'castle', title: 'Rok', detail: lastMove.isKingsideCastle() ? 'Kısa rok' : 'Uzun rok',
      squares: [lastMove.to, rook.to],
    });
    if (lastMove.promotion === 'q') moments.push({
      kind: 'queen', title: 'Vezire terfi', detail: 'Piyon son sırada vezir oldu.',
      squares: [lastMove.to],
    });
    const taken = capturedSquare(lastMove);
    if (lastMove.isEnPassant() && taken) moments.push({
      kind: 'en-passant', title: 'Geçerek alma', detail: 'Piyon, rakibin atladığı kareye geçerek onu aldı.',
      squares: [lastMove.to, taken],
    });
  }
  const ownKing = position.findPiece({ color: position.turn(), type: 'k' });
  if (position.isCheckmate()) {
    moments.push({
      kind: 'mate', title: 'Şah mat!', detail: 'Şahın kurtulabileceği bir hamle kalmadı.',
      squares: ownKing,
    });
  } else if (position.isDraw()) {
    const opponent = position.turn() === 'w' ? 'b' : 'w';
    moments.push({
      kind: 'draw', title: 'Beraberlik',
      detail: position.isStalemate() ? 'Pat' :
        position.isThreefoldRepetition() ? 'Üç tekrar' :
        position.isInsufficientMaterial() ? 'Yetersiz taş' : 'Elli hamle kuralı',
      squares: [...ownKing, ...position.findPiece({ color: opponent, type: 'k' })],
    });
  }
  return moments;
}
